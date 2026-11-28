import path from 'node:path';
import type { NextConfig } from 'next';

const isProd = process.env.NODE_ENV === 'production';
/**
 * NEXT_PUBLIC_TARGET=mobile builds the static bundle that ships inside the Android / iOS app:
 * only .tsx files count as routes, so API handlers, middleware, the manifest and robots (.ts) are
 * left out; the app calls the live API at NEXT_PUBLIC_API_BASE instead.
 */
const isMobile = process.env.NEXT_PUBLIC_TARGET === 'mobile';

// Static security headers for every response. The Content-Security-Policy (with a per-request
// nonce) is set in middleware.ts so inline Next.js bootstrap scripts can run without 'unsafe-inline'.
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'microphone=(self), camera=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
  ...(isProd
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' }]
    : []),
];

const webConfig: NextConfig = {
  output: 'standalone',
  // Pin the workspace root: a stray lockfile in a parent folder must not change file tracing.
  outputFileTracingRoot: path.join(__dirname),
  poweredByHeader: false,
  reactStrictMode: true,
  productionBrowserSourceMaps: false,
  async headers() {
    return [
      { source: '/(.*)', headers: securityHeaders },
      { source: '/api/(.*)', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
    ];
  },
};

const mobileConfig: NextConfig = {
  output: 'export',
  distDir: 'mobile/dist',
  pageExtensions: ['tsx', 'jsx'],
  trailingSlash: true,
  images: { unoptimized: true },
  outputFileTracingRoot: path.join(__dirname),
  poweredByHeader: false,
  reactStrictMode: true,
  productionBrowserSourceMaps: false,
};

export default isMobile ? mobileConfig : webConfig;
