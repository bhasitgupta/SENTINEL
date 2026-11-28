import { beforeEach, describe, expect, it } from 'vitest';
import { DELETE as deleteFamily } from '@/app/api/family/route';
import { ctx, DEVICE, setupEnv } from './helpers';

/** The native app calls the API cross-origin from its own WebView origin. */
function req(origin: string): Request {
  return new Request('http://localhost/api/family', {
    method: 'DELETE',
    headers: {
      'x-forwarded-for': '10.0.0.9',
      'x-device-id': DEVICE,
      origin,
      'sec-fetch-site': 'cross-site',
    },
  });
}

describe('API origin checks (state-changing requests)', () => {
  beforeEach(() => {
    setupEnv();
  });

  it('allows the Android app origin even though the request is cross-site', async () => {
    expect((await deleteFamily(req('https://localhost'), ctx)).status).toBe(200);
  });

  it('allows the iOS app origin', async () => {
    expect((await deleteFamily(req('capacitor://localhost'), ctx)).status).toBe(200);
  });

  it('still rejects other websites', async () => {
    const res = await deleteFamily(req('https://evil.example'), ctx);
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe('FORBIDDEN');
  });
});
