import { expect, test, type Page } from '@playwright/test';

/** Deterministic E2E (TEST_PLAN §5): every /api call is intercepted with fixtures. */

const verdict = (risk: 'high' | 'low', alreadyPaid = false): Record<string, unknown> => ({
  step: 'verdict',
  say:
    risk === 'high'
      ? 'Yeh dhokha hai. Shak ho toh 1930 par call karein.'
      : 'Yeh theek lagta hai. Shak ho toh 1930 par call karein.',
  ttsText: 'x',
  verdict: {
    pattern: risk === 'high' ? 'digital_arrest' : 'likely_genuine',
    patternLabel: {
      hi: 'x',
      hinglish: risk === 'high' ? 'Digital arrest dhokha' : 'Theek lagta hai',
      en: 'x',
    },
    risk,
    verdictText:
      risk === 'high' ? 'Police kabhi video call par arrest nahi karti.' : 'Kuch nahi maanga gaya.',
    oneAction: risk === 'high' ? 'Phone kaat dijiye' : 'Phir bhi shak ho toh ruk jaiye',
    alreadyPaid,
    amount: alreadyPaid ? 20000 : null,
    paymentMethod: null,
    callerClaim: null,
    callerContact: null,
    summary: 'Summary.',
    confidence: 0.9,
  },
  complaint: alreadyPaid
    ? { text: 'Shikayat ka saar / Complaint summary\nAmount lost: ₹20,000', fields: {} }
    : null,
  ruleHits: [],
  source: 'llm',
});

async function mockApis(
  page: Page,
  analyzeImpl: (n: number, body: Record<string, unknown>) => { status: number; body: unknown },
): Promise<void> {
  let n = 0;
  await page.route('**/api/speak', (r) =>
    r.fulfill({ status: 502, json: { error: { code: 'TTS_FAILED', message: 'x', retryable: false } } }),
  );
  await page.route('**/api/checks**', (r) =>
    r.fulfill({ status: 503, json: { error: { code: 'DB_UNAVAILABLE', message: 'x', retryable: false } } }),
  );
  await page.route('**/api/family', (r) =>
    r.fulfill({ status: 503, json: { error: { code: 'DB_UNAVAILABLE', message: 'x', retryable: false } } }),
  );
  await page.route('**/api/analyze', async (r) => {
    n += 1;
    const res = analyzeImpl(n, r.request().postDataJSON() as Record<string, unknown>);
    await r.fulfill({ status: res.status, json: res.body });
  });
  // Browsers in CI have no TTS voices; make speech end immediately.
  await page.addInitScript(() => {
    const synth = window.speechSynthesis;
    if (synth) {
      synth.speak = (u: SpeechSynthesisUtterance) =>
        setTimeout(() => u.onend?.(new Event('end') as SpeechSynthesisEvent), 10);
    }
  });
}

async function acceptConsent(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: /Theek hai, shuru karein/ }).click();
}

test('E1: first visit → consent → mic visible, device id stored', async ({ page }) => {
  await mockApis(page, () => ({ status: 200, body: verdict('high') }));
  await acceptConsent(page);
  await expect(page.getByRole('button', { name: 'Bataiye, kya hua?' })).toBeVisible();
  const id = await page.evaluate(() => localStorage.getItem('af_device'));
  expect(id).toMatch(/^[0-9a-f-]{36}$/);
});

test('E2: demo digital arrest → follow-up → confirm → red verdict with 1930', async ({ page }) => {
  await mockApis(page, (n, body) => {
    if (n === 1)
      return {
        status: 200,
        body: {
          step: 'follow_up',
          say: 'Kya unhone paise maange?',
          ttsText: 'x',
          followUpsAsked: 1,
          source: 'llm',
        },
      };
    if (!body.readbackConfirmed)
      return {
        status: 200,
        body: { step: 'confirm', say: 'CBI ne paise maange. Sahi hai?', ttsText: 'x', source: 'llm' },
      };
    return { status: 200, body: verdict('high') };
  });
  await acceptConsent(page);
  await page.getByRole('button', { name: 'Sample sunein' }).click();
  await page.getByRole('button', { name: /Nakli CBI officer/ }).click();
  await expect(page.getByRole('list').getByText('Kya unhone paise maange?')).toBeVisible();
  await expect(page.getByRole('heading', { name: /KHATRA/ })).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('article').getByText('1930')).toBeVisible();
});

test('E3: demo genuine bank with analyze down → green fallback verdict', async ({ page }) => {
  await mockApis(page, () => ({
    status: 502,
    body: { error: { code: 'LLM_FAILED', message: 'x', retryable: true } },
  }));
  await acceptConsent(page);
  await page.getByRole('button', { name: 'Sample sunein' }).click();
  await page.getByRole('button', { name: /Asli bank visit/ }).click();
  await expect(page.getByRole('heading', { name: /THEEK LAGTA HAI/ })).toBeVisible({ timeout: 15_000 });
});

test('E6: already paid → paid screen with tel:1930 and complaint', async ({ page }) => {
  await mockApis(page, () => ({ status: 200, body: verdict('high', true) }));
  await acceptConsent(page);
  await page.getByRole('button', { name: 'Likhkar batayein' }).click();
  await page.getByRole('textbox').fill('Maine 20000 bhej diye');
  await page.getByRole('button', { name: 'Bhejiye' }).click();
  await expect(page.getByRole('heading', { name: /Ghabraiye mat/ })).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('a[href="tel:1930"]:visible').first()).toBeVisible();
  await expect(page.locator('#complaint-text')).toHaveValue(/₹20,000/);
});

test('E8: analyze 502 → error panel → retry succeeds', async ({ page }) => {
  await mockApis(page, (n) =>
    n === 1
      ? { status: 502, body: { error: { code: 'LLM_FAILED', message: 'x', retryable: true } } }
      : { status: 200, body: verdict('high') },
  );
  await acceptConsent(page);
  await page.getByRole('button', { name: 'Likhkar batayein' }).click();
  await page.getByRole('textbox').fill('CBI wale ne video call kiya');
  await page.getByRole('button', { name: 'Bhejiye' }).click();
  await page.getByRole('button', { name: 'Dobara koshish karein' }).click();
  await expect(page.getByRole('heading', { name: /KHATRA/ })).toBeVisible({ timeout: 15_000 });
});

test('E10: keyboard fallback → verdict; no family → family links', async ({ page }) => {
  await mockApis(page, () => ({ status: 200, body: verdict('high') }));
  await acceptConsent(page);
  await page.getByRole('button', { name: 'Likhkar batayein' }).click();
  await page.getByRole('textbox').fill('Bank wale ne OTP maanga');
  await page.getByRole('button', { name: 'Bhejiye' }).click();
  await expect(page.getByRole('heading', { name: /KHATRA/ })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('link', { name: /Parivaar ko WhatsApp karein/ })).toHaveAttribute(
    'href',
    '/family',
  );
});

test('security headers are present', async ({ request }) => {
  const res = await request.get('/');
  expect(res.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(res.headers()['x-frame-options']).toBe('DENY');
  expect(res.headers()['x-powered-by']).toBeUndefined();
});
