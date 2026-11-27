import { withApi, jsonResponse } from '@/lib/http/handler';
import { ApiError } from '@/lib/http/errors';
import { AppLanguage } from '@/lib/schemas/common';
import { MAX_AUDIO_BYTES, type TranscribeResponse } from '@/lib/schemas/io';
import { assertWavDuration, parseWav } from '@/lib/voice/wavInfo';
import { transcribe } from '@/lib/voice/stt';

export const runtime = 'nodejs';
export const maxDuration = 30;
export const dynamic = 'force-dynamic';

// Multipart overhead allowance on top of the 2 MB audio cap.
const MAX_BODY = MAX_AUDIO_BYTES + 16 * 1024;

export const POST = withApi(
  { route: 'transcribe', body: 'multipart', maxBytes: MAX_BODY, rateLimit: 'ai' },
  async ({ form }) => {
    const audio = form?.get('audio');
    const lang = AppLanguage.safeParse(form?.get('language'));
    if (!(audio instanceof Blob) || !lang.success) {
      throw new ApiError('VALIDATION_ERROR', { message: 'audio file and language are required' });
    }
    if (audio.size > MAX_AUDIO_BYTES) throw new ApiError('AUDIO_TOO_LARGE');

    // Audio lives only in this request's memory; it is never written anywhere (NFR-07).
    const bytes = new Uint8Array(await audio.arrayBuffer());
    const info = parseWav(bytes);
    assertWavDuration(info);

    const result = await transcribe(bytes, lang.data);
    const body: TranscribeResponse = { ...result, durationMs: info.durationMs };
    return jsonResponse(body);
  },
);
