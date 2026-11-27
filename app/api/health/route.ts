import { withApi, jsonResponse } from '@/lib/http/handler';
import { envPresence } from '@/lib/env';
import { getRepo } from '@/lib/db/repo';
import type { HealthResponse } from '@/lib/schemas/io';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const VERSION = '1.0.0';

/** Service status for the uptime workflow. Reports presence booleans only, never secrets. */
export const GET = withApi({ route: 'health', requireDevice: false, rateLimit: 'health' }, async () => {
  const env = envPresence();
  const repo = getRepo();
  let db: HealthResponse['checks']['db'] = 'unconfigured';
  if (repo) db = await repo.ping().catch(() => 'down' as const);
  const body: HealthResponse = {
    status: 'ok',
    version: VERSION,
    time: new Date().toISOString(),
    checks: { sarvamKey: env.sarvamKey, llmKey: env.llmKey, db },
  };
  return jsonResponse(body);
});
