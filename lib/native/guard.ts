'use client';

import { Capacitor, registerPlugin } from '@capacitor/core';
import { z } from 'zod';
import type { AppLanguage } from '@/lib/schemas/common';

/** Android-only protection features (android/app/src/main/java/.../guard). */

/** Session key used to hand a flagged message from the Protection screen to the talk screen. */
export const CHECK_KEY = 'sentinel_check_text';

export const GuardStatus = z.object({
  sms: z.boolean(),
  contacts: z.boolean(),
  notifications: z.boolean(),
  overlay: z.boolean(),
  callScreeningSupported: z.boolean(),
  callScreening: z.boolean(),
  smsGuard: z.boolean(),
  callGuard: z.boolean(),
});
export type GuardStatus = z.infer<typeof GuardStatus>;

export const FlaggedMessage = z.object({
  from: z.string(),
  level: z.enum(['high', 'medium']),
  reasons: z.array(z.string()),
  snippet: z.string(),
  time: z.number(),
});
export type FlaggedMessage = z.infer<typeof FlaggedMessage>;

export const GuardAlert = FlaggedMessage.extend({
  type: z.enum(['sms', 'call']),
  level: z.enum(['high', 'medium', 'none']),
});
export type GuardAlert = z.infer<typeof GuardAlert>;

const ScanResult = z.object({ scanned: z.number(), flagged: z.array(FlaggedMessage) });
const AlertList = z.object({ alerts: z.array(z.unknown()).catch([]) });

interface SentinelGuardPlugin {
  getStatus(): Promise<unknown>;
  setOptions(o: { smsGuard?: boolean; callGuard?: boolean; language?: AppLanguage }): Promise<unknown>;
  requestSms(): Promise<unknown>;
  requestContacts(): Promise<unknown>;
  requestNotifications(): Promise<unknown>;
  openOverlaySettings(): Promise<unknown>;
  requestCallScreening(): Promise<unknown>;
  scanInbox(o: { days?: number; limit?: number }): Promise<unknown>;
  getAlerts(): Promise<unknown>;
  clearAlerts(): Promise<void>;
  consumeOpenTarget(): Promise<{ target: string }>;
}

const Native = registerPlugin<SentinelGuardPlugin>('SentinelGuard');

/** True only inside the Sentinel Android app (the guard needs Android APIs). */
export function guardAvailable(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

const status = async (p: Promise<unknown>): Promise<GuardStatus> => GuardStatus.parse(await p);

export const guard = {
  getStatus: (): Promise<GuardStatus> => status(Native.getStatus()),
  setOptions: (o: {
    smsGuard?: boolean;
    callGuard?: boolean;
    language?: AppLanguage;
  }): Promise<GuardStatus> => status(Native.setOptions(o)),
  requestSms: (): Promise<GuardStatus> => status(Native.requestSms()),
  requestContacts: (): Promise<GuardStatus> => status(Native.requestContacts()),
  requestNotifications: (): Promise<GuardStatus> => status(Native.requestNotifications()),
  openOverlaySettings: (): Promise<GuardStatus> => status(Native.openOverlaySettings()),
  requestCallScreening: (): Promise<GuardStatus> => status(Native.requestCallScreening()),
  scanInbox: async (days = 30): Promise<z.infer<typeof ScanResult>> =>
    ScanResult.parse(await Native.scanInbox({ days, limit: 500 })),
  getAlerts: async (): Promise<GuardAlert[]> =>
    AlertList.parse(await Native.getAlerts()).alerts.flatMap((a) => {
      const r = GuardAlert.safeParse(a);
      return r.success ? [r.data] : [];
    }),
  clearAlerts: (): Promise<void> => Native.clearAlerts(),
  consumeOpenTarget: async (): Promise<string> => {
    try {
      return (await Native.consumeOpenTarget()).target;
    } catch {
      return '';
    }
  },
};
