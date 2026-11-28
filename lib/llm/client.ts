import 'server-only';
import { z } from 'zod';
import { getEnv } from '@/lib/env';
import { ApiError } from '@/lib/http/errors';
import { log } from '@/lib/log';
import { JSON_ONLY_NUDGE } from './prompts';

interface Message {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatArgs<T> {
  system: string;
  user: string;
  schema: z.ZodType<T>;
  /** Overall deadline for the whole call, including retries. */
  signal?: AbortSignal;
  timeoutMs?: number;
  temperature?: number;
}

const CompletionSchema = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().nullable().optional() }) })).min(1),
});

let responseFormatUnsupported = false;

/** For tests. */
export function resetLlmClientState(): void {
  responseFormatUnsupported = false;
}

class HttpFailure extends Error {
  constructor(
    readonly status: number,
    readonly bodySnippet: string,
  ) {
    super(`LLM HTTP ${status}`);
  }
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Pull the first {...} block out of a reply that may be wrapped in prose or markdown fences. */
export function extractJson(content: string): unknown {
  const start = content.indexOf('{');
  const end = content.lastIndexOf('}');
  if (start === -1 || end <= start) throw new SyntaxError('No JSON object found');
  return JSON.parse(content.slice(start, end + 1));
}

async function post(messages: Message[], args: ChatArgs<unknown>, useFormat: boolean): Promise<string> {
  const env = getEnv();
  const timeout = AbortSignal.timeout(args.timeoutMs ?? 12_000);
  const signal = args.signal ? AbortSignal.any([args.signal, timeout]) : timeout;
  const res = await fetch(`${env.LLM_BASE_URL.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { authorization: `Bearer ${env.LLM_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: env.LLM_MODEL,
      messages,
      temperature: args.temperature ?? 0.2,
      // Reasoning models (e.g. gpt-oss) count hidden reasoning tokens against this budget.
      max_tokens: env.LLM_REASONING_EFFORT ? 800 : 500,
      ...(env.LLM_REASONING_EFFORT ? { reasoning_effort: env.LLM_REASONING_EFFORT } : {}),
      ...(useFormat ? { response_format: { type: 'json_object' } } : {}),
    }),
    signal,
    redirect: 'error',
    cache: 'no-store',
  });
  if (!res.ok) {
    const snippet = (await res.text().catch(() => '')).slice(0, 300);
    throw new HttpFailure(res.status, snippet);
  }
  const parsed = CompletionSchema.safeParse(await res.json());
  const content = parsed.success ? parsed.data.choices[0]?.message.content : null;
  if (!content) throw new HttpFailure(502, 'empty completion');
  return content;
}

/** One HTTP round trip with: response_format downgrade on 400, and one retry on 5xx/429/network. */
async function callOnce(messages: Message[], args: ChatArgs<unknown>): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await post(messages, args, !responseFormatUnsupported);
    } catch (e) {
      if (args.signal?.aborted) throw e;
      if (
        e instanceof HttpFailure &&
        e.status === 400 &&
        !responseFormatUnsupported &&
        /response_format|json_object/i.test(e.bodySnippet)
      ) {
        responseFormatUnsupported = true;
        log.warn('llm_response_format_unsupported');
        continue;
      }
      const retryable = !(e instanceof HttpFailure) || e.status >= 500 || e.status === 429;
      if (e instanceof HttpFailure && (e.status === 401 || e.status === 403)) {
        log.error('llm_auth_error', { status: e.status });
      }
      if (!retryable || attempt >= 1) throw e;
      await sleep(300);
    }
  }
}

/**
 * Chat completion that must return JSON matching `schema` (BACKEND_STRUCTURE: lib/llm/client.ts).
 * Throws ApiError('LLM_FAILED') on any failure; callers fall back to the rule engine.
 */
export async function chatJSON<T>(args: ChatArgs<T>): Promise<T> {
  const messages: Message[] = [
    { role: 'system', content: args.system },
    { role: 'user', content: args.user },
  ];
  try {
    for (let parseAttempt = 0; parseAttempt < 2; parseAttempt++) {
      const content = await callOnce(messages, args as ChatArgs<unknown>);
      let candidate: unknown;
      try {
        candidate = extractJson(content);
      } catch {
        candidate = undefined;
      }
      const parsed = args.schema.safeParse(candidate);
      if (parsed.success) return parsed.data;
      log.warn('llm_invalid_json', { attempt: parseAttempt });
      messages.push(
        { role: 'assistant', content: content.slice(0, 2000) },
        { role: 'user', content: JSON_ONLY_NUDGE },
      );
    }
    throw new Error('LLM returned invalid JSON twice');
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError('LLM_FAILED', { cause: e });
  }
}
