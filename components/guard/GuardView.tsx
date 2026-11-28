'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useApp } from '@/components/providers/AppProvider';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { guardCopy } from '@/lib/i18n/guard';
import { fmt } from '@/lib/i18n/strings';
import {
  CHECK_KEY,
  guard,
  guardAvailable,
  type FlaggedMessage,
  type GuardAlert,
  type GuardStatus,
} from '@/lib/native/guard';
import { GuardList } from './GuardList';
import { PermissionRow } from './PermissionRow';

/** Protection screen: SMS and call guard on Android, an explanation everywhere else. */
export function GuardView(): ReactNode {
  const { lang } = useApp();
  const g = guardCopy(lang);
  const router = useRouter();
  const [native, setNative] = useState<boolean | null>(null);
  const [status, setStatus] = useState<GuardStatus | null>(null);
  const [alerts, setAlerts] = useState<GuardAlert[]>([]);
  const [scan, setScan] = useState<{ scanned: number; flagged: FlaggedMessage[] } | null>(null);
  const [scanning, setScanning] = useState(false);

  const refresh = useCallback(async (): Promise<void> => {
    setStatus(await guard.getStatus());
    setAlerts(await guard.getAlerts());
  }, []);

  useEffect(() => {
    const ok = guardAvailable();
    setNative(ok);
    if (!ok) return;
    void guard
      .setOptions({ language: lang })
      .then(setStatus)
      .catch(() => undefined);
    void refresh().catch(() => undefined);
    // Permissions granted in system settings show up when the app comes back to the front.
    const onVisible = (): void => {
      if (document.visibilityState === 'visible') void refresh().catch(() => undefined);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [lang, refresh]);

  const run = (p: Promise<GuardStatus>): void => {
    void p.then(setStatus).catch(() => undefined);
  };

  const doScan = async (): Promise<void> => {
    setScanning(true);
    try {
      let s = status;
      if (!s?.sms) s = await guard.requestSms();
      setStatus(s);
      if (s.sms) setScan(await guard.scanInbox(30));
    } catch {
      setScan({ scanned: 0, flagged: [] });
    } finally {
      setScanning(false);
    }
  };

  const ask = (text: string): void => {
    try {
      sessionStorage.setItem(CHECK_KEY, g.checkPrefix + text);
    } catch {
      /* storage blocked: open the talk screen anyway */
    }
    router.push('/');
  };

  return (
    <div className="mx-auto flex max-w-3xl animate-rise flex-col gap-8 px-4 py-6 lg:py-10">
      <header>
        <h1 className="display text-[2.4rem] lg:text-[3rem]">{g.title}</h1>
        <p className="mt-2 max-w-[44ch] text-lg text-ink-muted">{g.sub}</p>
      </header>

      {native === false ? (
        <p className="rounded-[1.5rem] border border-line-strong bg-surface p-5 text-lg">{g.onlyAndroid}</p>
      ) : null}

      {native && status ? (
        <>
          <section className="flex flex-col gap-3" aria-label={g.title}>
            <PermissionRow
              icon="chat"
              copy={g.items.sms}
              on={status.sms && status.smsGuard}
              labels={g}
              onAction={() => run(guard.requestSms().then(() => guard.setOptions({ smsGuard: true })))}
              onToggleOff={
                status.sms ? () => run(guard.setOptions({ smsGuard: !status.smsGuard })) : undefined
              }
              toggled={status.smsGuard}
            />
            <PermissionRow
              icon="phone"
              copy={g.items.calls}
              on={status.callScreening && status.callGuard}
              labels={g}
              disabledText={status.callScreeningSupported ? undefined : g.notSupported}
              onAction={() =>
                run(guard.requestCallScreening().then(() => guard.setOptions({ callGuard: true })))
              }
              onToggleOff={
                status.callScreening
                  ? () => run(guard.setOptions({ callGuard: !status.callGuard }))
                  : undefined
              }
              toggled={status.callGuard}
            />
            <PermissionRow
              icon="shield"
              copy={g.items.overlay}
              on={status.overlay}
              labels={g}
              onAction={() => run(guard.openOverlaySettings())}
            />
            <PermissionRow
              icon="alert"
              copy={g.items.notifications}
              on={status.notifications}
              labels={g}
              onAction={() => run(guard.requestNotifications())}
            />
            <PermissionRow
              icon="users"
              copy={g.items.contacts}
              on={status.contacts}
              labels={g}
              onAction={() => run(guard.requestContacts())}
            />
          </section>

          <p className="rounded-2xl border border-med/50 bg-med-bg p-4 text-base">{g.callNote}</p>

          <section className="flex flex-col gap-4">
            <h2 className="text-xl font-extrabold">{g.scanTitle}</h2>
            <Button
              variant="brand"
              size="lg"
              icon="sparkle"
              onClick={() => void doScan()}
              disabled={scanning}
            >
              {scanning ? g.scanning : g.scanButton}
            </Button>
            {scan ? (
              <>
                <p role="status" className="text-lg text-ink-muted">
                  {scan.flagged.length === 0
                    ? g.noneFound
                    : fmt(g.scanResult, { scanned: scan.scanned, flagged: scan.flagged.length })}
                </p>
                <GuardList
                  items={scan.flagged.map((m) => ({ ...m, type: 'sms' as const }))}
                  copy={g}
                  onAsk={ask}
                />
              </>
            ) : null}
          </section>

          <section className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-extrabold">{g.alertsTitle}</h2>
              {alerts.length > 0 ? (
                <Button
                  variant="ghost"
                  icon="trash"
                  onClick={() => void guard.clearAlerts().then(() => setAlerts([]))}
                >
                  {g.clear}
                </Button>
              ) : null}
            </div>
            {alerts.length === 0 ? (
              <p className="text-lg text-ink-muted">{g.noAlerts}</p>
            ) : (
              <GuardList items={alerts} copy={g} onAsk={ask} />
            )}
          </section>

          <p className="flex items-start gap-2 text-base text-ink-faint">
            <Icon name="shield" size={20} className="mt-1 shrink-0 text-brand-300" />
            <span>{g.privacy}</span>
          </p>
        </>
      ) : null}
    </div>
  );
}
