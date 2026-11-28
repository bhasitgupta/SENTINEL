import type { AppLanguage } from '@/lib/schemas/common';

/** Device id, language and consent persistence (FR-02, FR-03). Non-sensitive values only. */

const DEVICE_KEY = 'af_device';
const LANG_KEY = 'af_lang';
const CONSENT_KEY = 'af_consent';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ONE_YEAR = 60 * 60 * 24 * 365;

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* private mode or storage blocked: cookie still works */
  }
}

export function setCookie(name: string, value: string, maxAge = ONE_YEAR): void {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

function readCookie(name: string): string | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m?.[1] ? decodeURIComponent(m[1]) : null;
}

let memo: string | null = null;

export function getDeviceId(): string {
  if (memo) return memo;
  let id = safeGet(DEVICE_KEY) ?? readCookie(DEVICE_KEY);
  if (!id || !UUID_RE.test(id)) id = crypto.randomUUID();
  safeSet(DEVICE_KEY, id);
  setCookie(DEVICE_KEY, id);
  memo = id;
  return id;
}

/** Language and consent saved on this device (used by the native app, which has no server cookies). */
export function readStoredPrefs(): { lang: AppLanguage | null; consent: boolean } {
  const raw = safeGet(LANG_KEY) ?? readCookie(LANG_KEY);
  const lang = raw === 'hi' || raw === 'hinglish' || raw === 'en' ? raw : null;
  return { lang, consent: (safeGet(CONSENT_KEY) ?? readCookie(CONSENT_KEY)) === '1' };
}

export function saveLanguage(lang: AppLanguage): void {
  safeSet(LANG_KEY, lang);
  setCookie(LANG_KEY, lang);
}

export function saveConsent(): void {
  safeSet(CONSENT_KEY, '1');
  setCookie(CONSENT_KEY, '1');
}

/** "Delete my data": forget everything stored on this device. */
export function clearLocalData(): void {
  try {
    window.localStorage.removeItem(DEVICE_KEY);
    window.localStorage.removeItem(LANG_KEY);
    window.localStorage.removeItem(CONSENT_KEY);
    window.localStorage.removeItem('af_family');
  } catch {
    /* ignore */
  }
  for (const k of [DEVICE_KEY, LANG_KEY, CONSENT_KEY]) setCookie(k, '', 0);
  memo = null;
}
