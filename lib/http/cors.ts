/**
 * Origins of Sentinel's own native apps (Capacitor WebViews). Browsers on the web never send these
 * origins, so allowing them lets the Android / iOS app call the API without opening it to other
 * websites. Override with APP_ORIGINS (comma-separated) if the app scheme changes.
 * Isomorphic and dependency-free: used by middleware (edge) and route handlers (node).
 */
const DEFAULT_APP_ORIGINS = ['https://localhost', 'capacitor://localhost'];

export function appOrigins(): string[] {
  const raw = process.env.APP_ORIGINS?.trim();
  if (!raw) return DEFAULT_APP_ORIGINS;
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^[a-z][a-z0-9+.-]*:\/\/[^/\s]+$/i.test(s));
}

export function isAppOrigin(origin: string | null): origin is string {
  return origin !== null && appOrigins().includes(origin);
}

export function corsHeaders(origin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type, x-device-id',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}
