import { withApi, jsonResponse } from '@/lib/http/handler';
import { ApiError } from '@/lib/http/errors';
import { CheckPatch } from '@/lib/schemas/io';
import { Uuid } from '@/lib/schemas/common';
import { requireRepo } from '@/lib/db/repo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Only the device that created a check can update it; anything else is a 404. */
export const PATCH = withApi<CheckPatch, { id: string }>(
  { route: 'checks.update', schema: CheckPatch },
  async ({ body, deviceId, params }) => {
    const id = Uuid.safeParse(params.id);
    if (!id.success) throw new ApiError('NOT_FOUND');
    await requireRepo().updateCheck(deviceId, id.data, body);
    return jsonResponse({ ok: true });
  },
);
