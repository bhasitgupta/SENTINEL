'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, ClientApiError } from '@/lib/client/api';
import { FamilyDto, FamilyInput, type FamilyInputRaw } from '@/lib/schemas/family';

const LOCAL_KEY = 'af_family';

function readLocal(): FamilyDto | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_KEY);
    const parsed = raw ? FamilyDto.safeParse(JSON.parse(raw)) : null;
    return parsed?.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function writeLocal(f: FamilyDto): void {
  try {
    window.localStorage.setItem(LOCAL_KEY, JSON.stringify(f));
  } catch {
    /* storage blocked */
  }
}

export type FamilyStatus = 'loading' | 'synced' | 'local';

/**
 * Family contacts from /api/family, mirrored on the device so the call/WhatsApp buttons still work
 * when Supabase is not configured or offline (NFR-03).
 */
export function useFamily(): {
  family: FamilyDto;
  status: FamilyStatus;
  save: (input: FamilyInputRaw) => Promise<'synced' | 'local'>;
} {
  const [family, setFamily] = useState<FamilyDto>({ profile: null, contacts: [] });
  const [status, setStatus] = useState<FamilyStatus>('loading');

  useEffect(() => {
    const local = readLocal();
    if (local) setFamily(local);
    let alive = true;
    api
      .getFamily()
      .then((f) => {
        if (!alive) return;
        // Server is the source of truth once it has data; keep local data if the server has none yet.
        const useServer = f.profile !== null || f.contacts.length > 0 || !local;
        if (useServer) {
          setFamily(f);
          writeLocal(f);
        }
        setStatus('synced');
      })
      .catch(() => alive && setStatus('local'));
    return () => {
      alive = false;
    };
  }, []);

  const save = useCallback(async (input: FamilyInputRaw): Promise<'synced' | 'local'> => {
    try {
      const f = await api.putFamily(input);
      setFamily(f);
      writeLocal(f);
      setStatus('synced');
      return 'synced';
    } catch (e) {
      if (e instanceof ClientApiError && e.code === 'VALIDATION_ERROR') throw e;
      // Storage unavailable: validate the same way as the server and keep it on this device.
      const parsed = FamilyInput.parse(input);
      const f: FamilyDto = {
        profile: parsed.profile,
        contacts: parsed.contacts.map((c, i) => ({ id: `local-${i}`, ...c })),
      };
      setFamily(f);
      writeLocal(f);
      setStatus('local');
      return 'local';
    }
  }, []);

  return { family, status, save };
}
