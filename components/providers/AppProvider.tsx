'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AppLanguage } from '@/lib/schemas/common';
import { getDeviceId, saveConsent, saveLanguage, readStoredPrefs } from '@/lib/client/device';
import { t, type UiStrings } from '@/lib/i18n/strings';

interface AppCtx {
  lang: AppLanguage;
  s: UiStrings;
  setLang: (l: AppLanguage) => void;
  consented: boolean;
  acceptConsent: () => void;
}

const Ctx = createContext<AppCtx | null>(null);

/** Language + consent, seeded from cookies on the server so there is no flash on load. */
export function AppProvider({
  initialLang,
  initialConsent,
  children,
}: {
  initialLang: AppLanguage;
  initialConsent: boolean;
  children: ReactNode;
}): ReactNode {
  const [lang, setLangState] = useState<AppLanguage>(initialLang);
  const [consented, setConsented] = useState(initialConsent);

  useEffect(() => {
    getDeviceId(); // FR-02: create the device id on first visit
    // Static native bundle: restore choices saved on the device (the website gets them from cookies).
    if (process.env.NEXT_PUBLIC_TARGET === 'mobile') {
      const saved = readStoredPrefs();
      if (saved.lang) setLangState(saved.lang);
      if (saved.consent) setConsented(true);
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === 'en' ? 'en' : 'hi';
  }, [lang]);

  const setLang = useCallback((l: AppLanguage) => {
    setLangState(l);
    saveLanguage(l);
  }, []);

  const acceptConsent = useCallback(() => {
    saveConsent();
    saveLanguage(lang);
    setConsented(true);
  }, [lang]);

  const value = useMemo(
    () => ({ lang, s: t(lang), setLang, consented, acceptConsent }),
    [lang, setLang, consented, acceptConsent],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside <AppProvider>');
  return v;
}
