/**
 * Live evaluation against the real LLM (TEST_PLAN §6). Costs money: run deliberately.
 *   npm run eval          (reads .env.local)
 * Fails if: any scam is rated low, scam recall < 90%, > 2 genuine cases rated high, p95 latency > 6 s.
 */
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { analyze } from '@/lib/scam/analyzer';
import { AppLanguage, type Turn } from '@/lib/schemas/common';

const Case = z.object({
  id: z.string(),
  language: AppLanguage,
  scam: z.boolean(),
  pattern: z.string().optional(),
  text: z.string(),
  answers: z.array(z.string()).default([]),
});
const cases = z.array(Case).parse(JSON.parse(readFileSync('eval/cases.json', 'utf8')));
const YES = { hi: 'हाँ, सही है', hinglish: 'Haan, sahi hai', en: "Yes, that's right" } as const;

interface Row {
  id: string;
  scam: boolean;
  risk: string;
  pattern: string;
  source: string;
  calls: number;
  ok: boolean;
}

// Free-tier LLMs have tight tokens-per-minute limits: EVAL_DELAY_MS paces calls, EVAL_LIMIT runs a subset.
const delayMs = Math.max(0, Number(process.env.EVAL_DELAY_MS) || 0);
const limit = Math.max(0, Number(process.env.EVAL_LIMIT) || 0);
const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const latencies: number[] = [];
const rows: Row[] = [];

for (const c of limit ? cases.slice(0, limit) : cases) {
  const turns: Turn[] = [{ role: 'user', text: c.text }];
  let followUps = 0;
  let confirmed = false;
  let answerIdx = 0;
  let row: Row | null = null;
  for (let call = 1; call <= 6 && !row; call++) {
    if (delayMs && (rows.length > 0 || call > 1)) await pause(delayMs);
    const t0 = Date.now();
    const res = await analyze({
      checkId: crypto.randomUUID(),
      language: c.language,
      turns,
      followUpsAsked: followUps,
      correctionsAsked: 0,
      readbackConfirmed: confirmed,
      demoScenarioId: null,
    });
    latencies.push(Date.now() - t0);
    turns.push({ role: 'assistant', text: res.say.slice(0, 1000), step: res.step });
    if (res.step === 'verdict') {
      const risk = res.verdict.risk;
      row = {
        id: c.id,
        scam: c.scam,
        risk,
        pattern: res.verdict.pattern,
        source: res.source,
        calls: call,
        ok: c.scam ? risk !== 'low' : risk !== 'high',
      };
    } else if (res.step === 'follow_up') {
      followUps = res.followUpsAsked;
      turns.push({
        role: 'user',
        text: c.answers[answerIdx++] ?? (c.language === 'en' ? "I don't know" : 'Pata nahi'),
      });
    } else {
      confirmed = true;
      turns.push({ role: 'user', text: YES[c.language] });
    }
  }
  rows.push(row ?? { id: c.id, scam: c.scam, risk: 'none', pattern: '-', source: '-', calls: 6, ok: false });
}

console.table(rows);
const scams = rows.filter((r) => r.scam);
const genuine = rows.filter((r) => !r.scam);
const scamLow = scams.filter((r) => r.risk === 'low').length;
const recall =
  scams.filter((r) => r.risk === 'high' || r.risk === 'medium').length / Math.max(1, scams.length);
const genuineHigh = genuine.filter((r) => r.risk === 'high').length;
const sorted = [...latencies].sort((a, b) => a - b);
const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
const p50 = sorted[Math.floor(sorted.length / 2)] ?? 0;
const llmShare = rows.filter((r) => r.source === 'llm').length / Math.max(1, rows.length);

console.log(
  JSON.stringify(
    {
      scamLow,
      recall: Number(recall.toFixed(3)),
      genuineHigh,
      p50,
      p95,
      llmShare: Number(llmShare.toFixed(2)),
    },
    null,
    2,
  ),
);

const failures: string[] = [];
if (scamLow > 0) failures.push(`${scamLow} scam case(s) rated low`);
if (recall < 0.9) failures.push(`scam recall ${recall.toFixed(2)} < 0.90`);
if (genuineHigh > 2) failures.push(`${genuineHigh} genuine case(s) rated high`);
if (p95 > 6000) failures.push(`p95 latency ${p95} ms > 6000 ms`);
if (llmShare < 0.9)
  failures.push(`only ${Math.round(llmShare * 100)}% verdicts came from the LLM (check keys/model)`);

if (failures.length) {
  console.error(`EVAL FAILED:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log('EVAL PASSED');
