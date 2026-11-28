# Workflow Automation

Everything that runs without you: CI on every push, preview deploys per PR, production on `main`, an uptime watchdog until judging ends, and secret scanning.

## 1. Branching and flow

```
main (protected, auto-deploys to production = the live link)
 └── feat/<short-name>   → PR → CI green + Vercel preview → squash merge
```
- Conventional commits: `feat:`, `fix:`, `test:`, `docs:`, `chore:`.
- Branch protection on `main`: require the `ci` check to pass.
- Hackathon speed: one PR per IMPLEMENTATION_PLAN phase is fine.

## 2. CI: `.github/workflows/ci.yml`

```yaml
name: ci
on:
  push:
    branches: [main]
  pull_request:

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

env:
  # dummy values so env validation passes during build/tests; real keys live in Vercel
  SARVAM_API_KEY: test_dummy_key_123
  LLM_BASE_URL: https://example.invalid/v1
  LLM_API_KEY: test_dummy_key_123
  LLM_MODEL: test-model
  NEXT_TELEMETRY_DISABLED: 1

jobs:
  quality:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm run test:cov
      - run: npm run build
      - name: Secret scan
        uses: gitleaks/gitleaks-action@v2
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}

  e2e:
    needs: quality
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npm run build
      - run: npm run test:e2e
      - uses: actions/upload-artifact@v4
        if: failure()
        with:
          name: playwright-report
          path: playwright-report
          retention-days: 7

  docker:
    needs: quality
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v4
      - name: Build Docker image (proves the Docker template works)
        run: docker build -t sentinel:ci .
```

## 3. Uptime watchdog: `.github/workflows/uptime.yml`

The live link must work until **2 Dec 2026**. This pings `/api/health` every 3 hours and fails loudly (GitHub emails you on failure).

```yaml
name: uptime
on:
  schedule:
    - cron: "17 */3 * * *"   # every 3 hours at :17 (UTC)
  workflow_dispatch:

jobs:
  ping:
    runs-on: ubuntu-latest
    steps:
      - name: Health check
        run: |
          set -e
          code=$(curl -s -o body.json -w "%{http_code}" "${{ vars.APP_URL }}/api/health")
          cat body.json
          test "$code" = "200"
          grep -q '"status":"ok"' body.json
      - name: Smoke test analyze (rules path, no secrets needed)
        run: |
          curl -sf -X POST "${{ vars.APP_URL }}/api/analyze" \
            -H "content-type: application/json" \
            -H "x-device-id: 00000000-0000-4000-8000-000000000001" \
            -d '{"checkId":"00000000-0000-4000-8000-0000000000aa","language":"hinglish","turns":[{"role":"user","text":"bank wale ne OTP maanga"}],"followUpsAsked":2,"correctionsAsked":2,"readbackConfirmed":true}' \
            | grep -q '"risk":"high"'
```
Set the repo variable `APP_URL` (Settings → Variables). Disable this workflow after 2 Dec.

## 4. Optional: nightly eval `.github/workflows/eval.yml`
Runs `npm run eval` against the real LLM using repo secrets `LLM_API_KEY` etc. Only enable if you have credits; it costs money.

```yaml
name: eval
on:
  workflow_dispatch:
jobs:
  eval:
    runs-on: ubuntu-latest
    env:
      SARVAM_API_KEY: ${{ secrets.SARVAM_API_KEY }}
      LLM_BASE_URL: ${{ secrets.LLM_BASE_URL }}
      LLM_API_KEY: ${{ secrets.LLM_API_KEY }}
      LLM_MODEL: ${{ secrets.LLM_MODEL }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - run: npm ci
      - run: npm run eval
```

## 5. Vercel automation
- Connect the GitHub repo in Vercel → every PR gets a **preview URL** (Vercel comments on the PR), and `main` deploys to production.
- Env vars set in Vercel for Production and Preview (see DEPLOYMENT.md).
- Turn on "Ignored Build Step" only for docs-only commits (optional): `git diff --quiet HEAD^ HEAD -- . ':!docs' ':!*.md'`.

## 6. Local automation
- Husky + lint-staged pre-commit: `eslint --fix`, `prettier --write` on staged files, and `vitest related --run`.
- `npm run dev` with `.env.local`.
- `npm run check` = `lint && typecheck && test` (run before every PR).

## 7. Claude Code automation tips
- Keep `CLAUDE.md` at the repo root; Claude Code loads it automatically.
- Optional: add the Sarvam docs MCP server so Claude Code can look up exact API shapes: `claude mcp add --transport http sarvam-docs https://docs.sarvam.ai/_mcp/server`.
- Ask Claude Code to run `npm run check` after each task and fix failures before moving on.
- **Hackathon rule:** the build must be "created by voice", so dictate your instructions to Claude Code through Wispr Flow, and screen-record a few minutes of it for the video.
