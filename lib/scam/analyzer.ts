import 'server-only';
import { LLMOutput, type AnalyzeRequest, type AnalyzeResponse } from '@/lib/schemas/analyze';
import { chatJSON } from '@/lib/llm/client';
import { SYSTEM_PROMPT, VERDICT_NOW_NUDGE, buildUserMessage } from '@/lib/llm/prompts';
import { getScenarioFallback } from '@/lib/demo/scenarios';
import { log } from '@/lib/log';
import { evaluateRules } from './rules';
import { applyPolicy, MAX_CORRECTIONS } from './policy';
import { buildFallbackVerdict } from './fallback';

export type LlmFn = (system: string, user: string, signal: AbortSignal) => Promise<LLMOutput>;

export interface AnalyzerDeps {
  llm: LlmFn;
  now: () => Date;
  /** Total LLM budget before falling back to rules (FR-36: > 12 s). */
  llmBudgetMs: number;
}

const defaultDeps: AnalyzerDeps = {
  llm: (system, user, signal) => chatJSON({ system, user, schema: LLMOutput, signal, timeoutMs: 12_000 }),
  now: () => new Date(),
  llmBudgetMs: 12_000,
};

/**
 * Orchestrates one analyze turn (BACKEND_STRUCTURE: lib/scam/analyzer.ts):
 * rules → LLM → policy, with rule-only and demo fallbacks so a verdict is always produced.
 */
export async function analyze(
  req: AnalyzeRequest,
  deps: Partial<AnalyzerDeps> = {},
): Promise<AnalyzeResponse> {
  const d: AnalyzerDeps = { ...defaultDeps, ...deps };
  const userText = req.turns
    .filter((t) => t.role === 'user')
    .map((t) => t.text)
    .join(' ');
  const rules = evaluateRules(userText);
  const now = d.now();
  const policyCtx = {
    language: req.language,
    turns: req.turns,
    followUpsAsked: req.followUpsAsked,
    correctionsAsked: req.correctionsAsked,
    readbackConfirmed: req.readbackConfirmed,
    now,
    source: 'llm' as const,
  };

  const deadline = AbortSignal.timeout(d.llmBudgetMs);
  try {
    const user = buildUserMessage(req, rules);
    let out = await d.llm(SYSTEM_PROMPT, user, deadline);
    const mustGiveVerdict = req.readbackConfirmed || req.correctionsAsked >= MAX_CORRECTIONS;
    if (mustGiveVerdict && !out.verdict) {
      out = await d.llm(SYSTEM_PROMPT, user + VERDICT_NOW_NUDGE, deadline);
    }
    return applyPolicy(out, rules, policyCtx);
  } catch (e) {
    log.warn('analyze_llm_fallback', {
      reason: e instanceof Error ? e.name : 'unknown',
      demo: Boolean(req.demoScenarioId),
      ruleRisk: rules.risk ?? 'none',
    });
    if (req.demoScenarioId) return getScenarioFallback(req.demoScenarioId, req.language, req.turns, now);
    return buildFallbackVerdict(rules, { language: req.language, turns: req.turns, now });
  }
}
