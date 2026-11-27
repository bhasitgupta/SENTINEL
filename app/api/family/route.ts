import { withApi, jsonResponse } from '@/lib/http/handler';
import { FamilyInput } from '@/lib/schemas/family';
import { requireRepo } from '@/lib/db/repo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = withApi({ route: 'family.get' }, async ({ deviceId }) => {
  return jsonResponse(await requireRepo().getFamily(deviceId));
});

/** Replaces the profile and the full contact list (max 3, phones normalised to E.164). */
export const PUT = withApi({ route: 'family.put', schema: FamilyInput }, async ({ body, deviceId }) => {
  return jsonResponse(await requireRepo().replaceFamily(deviceId, body));
});

/** "Mera data mitayein": deletes profile, contacts and check history for this device. */
export const DELETE = withApi({ route: 'family.delete' }, async ({ deviceId }) => {
  await requireRepo().deleteAll(deviceId);
  return jsonResponse({ ok: true });
});
