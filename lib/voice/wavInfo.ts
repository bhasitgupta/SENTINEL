import { ApiError } from '@/lib/http/errors';
import { MAX_AUDIO_MS, MIN_AUDIO_MS } from '@/lib/schemas/io';

export interface WavInfo {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  dataBytes: number;
  durationMs: number;
}

function ascii(buf: Uint8Array, offset: number): string {
  return String.fromCharCode(
    buf[offset] ?? 0,
    buf[offset + 1] ?? 0,
    buf[offset + 2] ?? 0,
    buf[offset + 3] ?? 0,
  );
}

/**
 * Parses a RIFF/WAVE PCM header by walking its chunks (never trusting a single fixed offset).
 * Throws VALIDATION_ERROR for anything that isn't 16-bit PCM WAV. The data size is clamped to the
 * real buffer length so a forged header can't claim a different duration.
 */
export function parseWav(buf: Uint8Array): WavInfo {
  if (buf.byteLength < 44 || ascii(buf, 0) !== 'RIFF' || ascii(buf, 8) !== 'WAVE') {
    throw new ApiError('VALIDATION_ERROR', { message: 'Audio must be a WAV file' });
  }
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let offset = 12;
  let fmt: { format: number; channels: number; sampleRate: number; bits: number } | null = null;
  let dataBytes = -1;

  while (offset + 8 <= buf.byteLength) {
    const id = ascii(buf, offset);
    const size = view.getUint32(offset + 4, true);
    const body = offset + 8;
    if (id === 'fmt ' && body + 16 <= buf.byteLength) {
      fmt = {
        format: view.getUint16(body, true),
        channels: view.getUint16(body + 2, true),
        sampleRate: view.getUint32(body + 4, true),
        bits: view.getUint16(body + 14, true),
      };
    } else if (id === 'data') {
      dataBytes = Math.min(size, buf.byteLength - body);
      break;
    }
    offset = body + size + (size % 2);
  }

  if (
    !fmt ||
    dataBytes < 0 ||
    fmt.format !== 1 ||
    fmt.bits !== 16 ||
    fmt.channels < 1 ||
    fmt.sampleRate < 8000
  ) {
    throw new ApiError('VALIDATION_ERROR', { message: 'Audio must be 16-bit PCM WAV' });
  }
  const bytesPerSec = fmt.sampleRate * fmt.channels * (fmt.bits / 8);
  return {
    sampleRate: fmt.sampleRate,
    channels: fmt.channels,
    bitsPerSample: fmt.bits,
    dataBytes,
    durationMs: Math.round((dataBytes / bytesPerSec) * 1000),
  };
}

/** Enforces the 1.5–29 s window (Sarvam REST accepts < 30 s). */
export function assertWavDuration(info: WavInfo): void {
  if (info.durationMs < MIN_AUDIO_MS) throw new ApiError('AUDIO_TOO_SHORT');
  if (info.durationMs > MAX_AUDIO_MS) throw new ApiError('AUDIO_TOO_LONG');
}
