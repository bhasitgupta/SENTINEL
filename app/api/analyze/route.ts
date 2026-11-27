import { withApi, jsonResponse } from '@/lib/http/handler';
import { AnalyzeRequest } from '@/lib/schemas/analyze';
import { analyze } from '@/lib/scam/analyzer';

export const runtime = 'nodejs';
export const maxDuration = 30;
export const dynamic = 'force-dynamic';

export const POST = withApi(
  { route: 'analyze', schema: AnalyzeRequest, rateLimit: 'ai' },
  async ({ body, log }) => {
    const res = await analyze(body);
    log.info('analyze_result', {
      step: res.step,
      source: res.source,
      risk: res.step === 'verdict' ? res.verdict.risk : undefined,
      pattern: res.step === 'verdict' ? res.verdict.pattern : undefined,
      turns: body.turns.length,
    });
    return jsonResponse(res);
  },
);
