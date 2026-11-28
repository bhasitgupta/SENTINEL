// Writes the app URL the native shell should load, then runs `cap sync`.
// Usage: SENTINEL_APP_URL=https://your-app.vercel.app node scripts/mobile-sync.mjs [android|ios]
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const url = (process.env.SENTINEL_APP_URL || 'https://sentinel-bhasitguptas-projects.vercel.app').trim();
const parsed = new URL(url);
if (parsed.protocol !== 'https:') throw new Error('SENTINEL_APP_URL must be https');

writeFileSync('mobile/www/app-url.js', `window.SENTINEL_APP_URL = ${JSON.stringify(parsed.origin)};\n`);
const platform = process.argv[2] ?? '';
execSync(`npx cap sync ${platform}`.trim(), {
  stdio: 'inherit',
  env: { ...process.env, SENTINEL_APP_URL: parsed.origin },
});
