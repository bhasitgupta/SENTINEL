import { z } from 'zod';
import { withApi, jsonResponse } from '@/lib/http/handler';
import { ApiError } from '@/lib/http/errors';
import { NewCheck, type ListChecksResponse } from '@/lib/schemas/io';
import { requireRepo } from '@/lib/db/repo';
import { sanitizeSummary } from '@/lib/scam/verdict';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const Limit = z.coerce.number().int().min(1).max(50).catch(50);

export const GET = withApi({ route: 'checks.list' }, async ({ req, deviceId }) => {
  const limit = Limit.parse(new URL(req.url).searchParams.get('limit') ?? 50);
  const items = await requireRepo().listChecks(deviceId, limit);
  const body: ListChecksResponse = { items };
  return jsonResponse(body);
});

/** Saves a completed check: no audio, no transcript, a short masked summary only (FR-73). */
export const POST = withApi({ route: 'checks.create', schema: NewCheck }, async ({ body, deviceId }) => {
  if (!body) throw new ApiError('VALIDATION_ERROR');
  const res = await requireRepo().saveCheck(deviceId, { ...body, summary: sanitizeSummary(body.summary) });
  return jsonResponse(res, 201);
});
