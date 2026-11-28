// Builds the web UI as a static bundle for the native apps, then copies it into android/ and ios/.
// The bundle calls the live Sentinel API (keys stay on the server).
// Usage: SENTINEL_API_URL=https://your-app.vercel.app node scripts/mobile-sync.mjs [android|ios]
import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';

const url = (process.env.SENTINEL_API_URL || 'https://sentinel-bhasitguptas-projects.vercel.app').trim();
const parsed = new URL(url);
if (parsed.protocol !== 'https:') throw new Error('SENTINEL_API_URL must be https');

rmSync('mobile/dist', { recursive: true, force: true });
const env = { ...process.env, NEXT_PUBLIC_TARGET: 'mobile', NEXT_PUBLIC_API_BASE: parsed.origin };
execSync('npx next build', { stdio: 'inherit', env });
const platform = process.argv[2] ?? '';
execSync(`npx cap sync ${platform}`.trim(), { stdio: 'inherit', env });
