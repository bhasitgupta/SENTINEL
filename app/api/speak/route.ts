import { withApi, jsonResponse } from '@/lib/http/handler';
import { SpeakRequest, type SpeakResponse } from '@/lib/schemas/io';
import { synthesize } from '@/lib/voice/tts';

export const runtime = 'nodejs';
export const maxDuration = 30;
export const dynamic = 'force-dynamic';

export const POST = withApi(
  { route: 'speak', schema: SpeakRequest, rateLimit: 'ai', maxBytes: 8 * 1024 },
  async ({ body, log }) => {
    const res: SpeakResponse = await synthesize(body.text, body.language);
    log.info('speak_result', { cached: res.cached, chars: body.text.length });
    return jsonResponse(res);
  },
);
