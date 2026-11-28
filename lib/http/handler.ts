import 'server-only';
import { z } from 'zod';
import { createLogger, type Logger } from '@/lib/log';
import { softConfig } from '@/lib/env';
import { ApiError, isApiError } from './errors';
import { isAppOrigin } from './cors';
import { createRateLimiter, type RateLimiter } from './rateLimit';

type BodyKind = 'json' | 'multipart' | 'none';
type LimitKind = 'ai' | 'standard' | 'health';

export interface ApiContext<T, P> {
  req: Request;
  body: T;
  form: FormData | null;
  deviceId: string;
  requestId: string;
  ip: string;
  log: Logger;
  params: P;
}

export interface ApiOptions<T> {
  route: string;
  schema?: z.ZodType<T>;
  body?: BodyKind;
  maxBytes?: number;
  rateLimit?: LimitKind;
  requireDevice?: boolean;
}

const DEFAULT_JSON_MAX = 32 * 1024;
const DeviceId = z.uuid();

let limiters: (Record<LimitKind, RateLimiter> & { ip: RateLimiter }) | null = null;
function getLimiters(): Record<LimitKind, RateLimiter> & { ip: RateLimiter } {
  if (!limiters) {
    const perMin = softConfig().rateLimitPerMin;
    limiters = {
      ai: createRateLimiter({ limit: perMin }),
      standard: createRateLimiter({ limit: 60 }),
      health: createRateLimiter({ limit: 30 }),
      // Per-IP ceiling so rotating device ids doesn't bypass the AI limit.
      ip: createRateLimiter({ limit: perMin * 4 }),
    };
  }
  return limiters;
}

/** For tests. */
export function resetRateLimits(): void {
  limiters = null;
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  const first = fwd?.split(',')[0]?.trim();
  return (first || req.headers.get('x-real-ip') || 'unknown').slice(0, 64);
}

/** Blocks cross-site browser requests to state-changing endpoints (CSRF defence in depth). */
function assertSameOrigin(req: Request): void {
  // Sentinel's native apps call cross-origin from their own WebView origin (see lib/http/cors.ts).
  if (isAppOrigin(req.headers.get('origin'))) return;
  if (req.method === 'GET' || req.method === 'HEAD') return;
  if (req.headers.get('sec-fetch-site') === 'cross-site') throw new ApiError('FORBIDDEN');
  const origin = req.headers.get('origin');
  if (!origin) return; // non-browser clients (curl, uptime checks)
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new ApiError('FORBIDDEN');
  }
  if (!host || originHost !== host) throw new ApiError('FORBIDDEN');
}

/** Reads the request body without ever buffering more than `max` bytes. */
async function readCapped(req: Request, max: number, tooLarge: ApiError): Promise<Uint8Array> {
  const declared = Number(req.headers.get('content-length') ?? '0');
  if (Number.isFinite(declared) && declared > max) throw tooLarge;
  if (!req.body) return new Uint8Array(0);
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel().catch(() => undefined);
      throw tooLarge;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

function toIssues(err: z.ZodError): { path: string; message: string }[] {
  return err.issues.slice(0, 10).map((i) => ({ path: i.path.join('.'), message: i.message }));
}

export function jsonResponse(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

export function withApi<T = undefined, P = Record<string, never>>(
  opts: ApiOptions<T>,
  fn: (ctx: ApiContext<T, P>) => Promise<Response>,
): (req: Request, context: { params: Promise<P> }) => Promise<Response> {
  const bodyKind: BodyKind = opts.body ?? (opts.schema ? 'json' : 'none');
  const requireDevice = opts.requireDevice ?? true;
  const limitKind: LimitKind = opts.rateLimit ?? 'standard';

  return async (req, context) => {
    const requestId = crypto.randomUUID();
    const started = Date.now();
    const log = createLogger({ requestId, route: opts.route, method: req.method });
    let status = 500;

    try {
      assertSameOrigin(req);

      let deviceId = '';
      if (requireDevice) {
        const raw = req.headers.get('x-device-id') ?? '';
        if (!DeviceId.safeParse(raw).success) throw new ApiError('DEVICE_ID_REQUIRED');
        deviceId = raw.toLowerCase();
      }

      const ip = clientIp(req);
      const lim = getLimiters();
      const key = `${deviceId || '-'}|${ip}`;
      if (!lim[limitKind].hit(key) || (limitKind === 'ai' && !lim.ip.hit(ip))) {
        throw new ApiError('RATE_LIMITED');
      }

      let body = undefined as T;
      let form: FormData | null = null;
      const ctype = (req.headers.get('content-type') ?? '').toLowerCase();

      if (bodyKind === 'json') {
        if (!ctype.startsWith('application/json')) throw new ApiError('UNSUPPORTED_MEDIA_TYPE');
        const max = opts.maxBytes ?? DEFAULT_JSON_MAX;
        const bytes = await readCapped(req, max, new ApiError('PAYLOAD_TOO_LARGE'));
        let parsedJson: unknown;
        try {
          parsedJson = JSON.parse(new TextDecoder().decode(bytes));
        } catch {
          throw new ApiError('VALIDATION_ERROR', { message: 'Body must be valid JSON' });
        }
        if (opts.schema) {
          const parsed = opts.schema.safeParse(parsedJson);
          if (!parsed.success) throw new ApiError('VALIDATION_ERROR', { issues: toIssues(parsed.error) });
          body = parsed.data;
        }
      } else if (bodyKind === 'multipart') {
        if (!ctype.startsWith('multipart/form-data')) throw new ApiError('UNSUPPORTED_MEDIA_TYPE');
        const max = opts.maxBytes ?? DEFAULT_JSON_MAX;
        const bytes = await readCapped(req, max, new ApiError('AUDIO_TOO_LARGE'));
        try {
          form = await new Response(bytes as BodyInit, { headers: { 'content-type': ctype } }).formData();
        } catch {
          throw new ApiError('VALIDATION_ERROR', { message: 'Malformed form data' });
        }
      }

      const params = (await context?.params) ?? ({} as P);
      const res = await fn({ req, body, form, deviceId, requestId, ip, log, params });
      status = res.status;
      res.headers.set('x-request-id', requestId);
      return res;
    } catch (e) {
      const err = isApiError(e) ? e : new ApiError('INTERNAL');
      status = err.status;
      if (!isApiError(e)) {
        log.error('unhandled_error', {
          errName: e instanceof Error ? e.name : 'unknown',
          errMessage: e instanceof Error ? e.message.slice(0, 300) : undefined,
        });
      }
      const headers: Record<string, string> = { 'x-request-id': requestId };
      if (err.code === 'RATE_LIMITED') headers['retry-after'] = '60';
      return jsonResponse(err.toBody(), err.status, headers);
    } finally {
      log.info('request', { status, ms: Date.now() - started });
    }
  };
}
