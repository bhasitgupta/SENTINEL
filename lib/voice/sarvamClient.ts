import 'server-only';
import { getEnv } from '@/lib/env';
import { ApiError, type ErrorCode } from '@/lib/http/errors';
import { log } from '@/lib/log';

const BASE = 'https://api.sarvam.ai';

/** getEnv() for voice routes: a missing config is a provider failure (502), never a 500. */
export function voiceEnv(
  errorCode: Extract<ErrorCode, 'STT_FAILED' | 'TTS_FAILED'>,
): ReturnType<typeof getEnv> {
  try {
    return getEnv();
  } catch {
    log.error('sarvam_not_configured');
    throw new ApiError(errorCode, { retryable: false });
  }
}

type SarvamPath = '/speech-to-text' | '/text-to-speech';

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/**
 * fetch wrapper for Sarvam AI: auth header, timeout, one retry after 300 ms on network/5xx/429.
 * 401/403 are configuration errors (logged loudly, not retryable).
 */
export async function sarvamFetch(
  path: SarvamPath,
  init: {
    body: () => BodyInit;
    json?: boolean;
    timeoutMs: number;
    errorCode: Extract<ErrorCode, 'STT_FAILED' | 'TTS_FAILED'>;
  },
): Promise<unknown> {
  let apiKey: string | undefined;
  try {
    apiKey = getEnv().SARVAM_API_KEY;
  } catch {
    apiKey = undefined;
  }
  if (!apiKey) {
    log.error('sarvam_not_configured');
    throw new ApiError(init.errorCode, { retryable: false });
  }

  for (let attempt = 0; ; attempt++) {
    const started = Date.now();
    try {
      const res = await fetch(`${BASE}${path}`, {
        method: 'POST',
        headers: {
          'api-subscription-key': apiKey,
          ...(init.json ? { 'content-type': 'application/json' } : {}),
        },
        body: init.body(),
        signal: AbortSignal.timeout(init.timeoutMs),
        redirect: 'error',
        cache: 'no-store',
      });
      log.info('provider_call', {
        provider: 'sarvam',
        path,
        status: res.status,
        ms: Date.now() - started,
        attempt,
      });
      if (res.ok) return (await res.json()) as unknown;
      if (res.status === 401 || res.status === 403) {
        log.error('sarvam_auth_error', { status: res.status });
        throw new ApiError(init.errorCode, { retryable: false });
      }
      if (res.status >= 400 && res.status < 500 && res.status !== 429) {
        // Body may echo input; log only a short slice at debug level.
        log.debug('sarvam_client_error', {
          status: res.status,
          body: (await res.text().catch(() => '')).slice(0, 200),
        });
        throw new ApiError(init.errorCode, { retryable: false });
      }
      if (attempt >= 1) throw new ApiError(init.errorCode);
    } catch (e) {
      if (e instanceof ApiError) throw e;
      log.warn('provider_network_error', {
        provider: 'sarvam',
        path,
        attempt,
        err: e instanceof Error ? e.name : 'unknown',
      });
      if (attempt >= 1) throw new ApiError(init.errorCode, { cause: e });
    }
    await sleep(300);
  }
}
