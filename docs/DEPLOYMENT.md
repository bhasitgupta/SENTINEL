# Deployment

Two targets:
1. **Vercel**: the live link judges open (must work until 2 Dec 2026).
2. **Docker**: the codebase submission ("on the Docker template"). If the organisers give you a specific template repo/Dockerfile, **use theirs** and adapt the steps below to it; keep the app code the same.

## 1. Environment variables

`.env.example` (commit this; never commit `.env.local`):
```bash
# Sarvam AI (https://dashboard.sarvam.ai)
SARVAM_API_KEY=
SARVAM_STT_MODEL=saaras:v3
SARVAM_TTS_MODEL=bulbul:v3
SARVAM_TTS_SPEAKER=
SARVAM_TTS_PACE=0.9

# Any OpenAI-compatible LLM endpoint
LLM_BASE_URL=
LLM_API_KEY=
LLM_MODEL=

# Supabase (optional: family + history)
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=

RATE_LIMIT_PER_MIN=30
LOG_LEVEL=info
APP_URL=http://localhost:3000
```

## 2. Vercel (live link)
1. Push the repo to GitHub.
2. vercel.com → Add New Project → import the repo → Framework: Next.js (auto).
3. Settings → Environment Variables → add all vars for **Production** and **Preview**.
4. Settings → Functions → region **Mumbai (bom1)** (closest to Sarvam and users).
5. Deploy. Rename the project so the URL is clean, e.g. `askfirst.vercel.app` (or `askfirst-<team>.vercel.app`).
6. Verify: `https://<url>/api/health` → `{"status":"ok"}`; run the demo on a phone.
7. Set repo variable `APP_URL` for the uptime workflow.

`vercel.json` (optional, pins the region):
```json
{ "regions": ["bom1"] }
```

Route handler config on AI routes:
```ts
export const runtime = 'nodejs';
export const maxDuration = 30;
export const dynamic = 'force-dynamic';
```

**Vercel limits to remember:** request body ≤ 4.5 MB (our WAV ≤ 1 MB). Hobby function duration is configurable via `maxDuration`. Don't freeze the main branch on demo day: no deploys after you submit unless something is broken.

## 3. Docker

`next.config.ts`:
```ts
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  async headers() { return [{ source: '/(.*)', headers: securityHeaders }]; },
};
export default nextConfig;
```

`Dockerfile`:
```dockerfile
# ---- deps ----
FROM node:20-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json ./
RUN npm ci

# ---- build ----
FROM node:20-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# dummy values only for the build step; real values injected at runtime
ENV SARVAM_API_KEY=build_dummy_key LLM_BASE_URL=https://example.invalid/v1 LLM_API_KEY=build_dummy_key LLM_MODEL=build
RUN npm run build

# ---- run ----
FROM node:20-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S app && adduser -S app -G app
COPY --from=build /app/public ./public
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://localhost:3000/api/health || exit 1
CMD ["node", "server.js"]
```

> Important: env validation must run at **request time** (lazy `getEnv()`), or the dummy build values must pass validation. Prefer a lazy `getEnv()` so the real runtime values are used.

`.dockerignore`:
```
node_modules
.next
.git
.env*
!.env.example
playwright-report
coverage
```

`docker-compose.yml`:
```yaml
services:
  app:
    build: .
    ports: ["3000:3000"]
    env_file: .env.local
    restart: unless-stopped
```

Run locally:
```bash
docker compose up --build
open http://localhost:3000
```

## 4. Supabase
1. Create a project in region `ap-south-1` (Mumbai).
2. Run `supabase/migrations/0001_init.sql` in the SQL editor.
3. Copy the URL + service role key to Vercel env and `.env.local`.
4. Free-tier projects pause after a week of inactivity, which is fine for the judging window; open the dashboard on 1 Dec to be safe.

## 5. Release checklist (30 Nov)
- [ ] `main` green in CI (lint, typecheck, unit, e2e, docker build).
- [ ] Production health OK; all 3 demo scenarios pass on a real phone.
- [ ] Voice flow tested on 4G.
- [ ] README has the live link, setup steps and a screenshot.
- [ ] Tag `v1.0.0`; no more deploys to `main` unless it's a hotfix.
