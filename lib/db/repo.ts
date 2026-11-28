import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { ApiError } from '@/lib/http/errors';
import { log } from '@/lib/log';
import { CheckRow, type NewCheck } from '@/lib/schemas/io';
import { FamilyDto, type FamilyInput } from '@/lib/schemas/family';
import { AppLanguage } from '@/lib/schemas/common';
import { getSupabase } from './supabase';
import type { Repo } from './types';

export type { Repo } from './types';

const CHECK_COLS = 'id, created_at, pattern, risk, already_paid, family_alerted, helpful, summary';

const DbCheck = z.object({
  id: z.string(),
  created_at: z.string(),
  pattern: z.string(),
  risk: z.string(),
  already_paid: z.boolean(),
  family_alerted: z.boolean(),
  helpful: z.boolean().nullable(),
  summary: z.string().nullable(),
});

function toCheckRow(r: z.infer<typeof DbCheck>): CheckRow {
  return CheckRow.parse({
    id: r.id,
    createdAt: r.created_at,
    pattern: r.pattern,
    risk: r.risk,
    alreadyPaid: r.already_paid,
    familyAlerted: r.family_alerted,
    helpful: r.helpful,
    summary: r.summary ?? '',
  });
}

function dbFail(op: string, err: { code?: string; message?: string } | null): never {
  log.error('db_error', { op, code: err?.code ?? 'unknown' });
  throw new ApiError('DB_UNAVAILABLE');
}

/** Supabase-backed repository. snake_case ↔ camelCase mapping lives here only. */
export class SupabaseRepo implements Repo {
  constructor(private readonly db: SupabaseClient) {}

  async saveCheck(deviceId: string, c: NewCheck): Promise<{ id: string }> {
    const { error } = await this.db.from('checks').insert({
      id: c.checkId,
      device_id: deviceId,
      language: c.language,
      pattern: c.pattern,
      risk: c.risk,
      already_paid: c.alreadyPaid,
      family_alerted: c.familyAlerted,
      summary: c.summary,
      source: c.source,
      turn_count: c.turnCount ?? null,
      latency_ms: c.latencyMs ?? null,
    });
    if (error?.code === '23505') {
      // Idempotent retry from the same device is fine; another device's id is not.
      const { data } = await this.db
        .from('checks')
        .select('id')
        .eq('id', c.checkId)
        .eq('device_id', deviceId)
        .maybeSingle();
      if (data) return { id: c.checkId };
      throw new ApiError('VALIDATION_ERROR', { message: 'Check id in use' });
    }
    if (error) dbFail('saveCheck', error);
    return { id: c.checkId };
  }

  async updateCheck(
    deviceId: string,
    id: string,
    patch: { familyAlerted?: boolean; helpful?: boolean },
  ): Promise<void> {
    const row: Record<string, boolean> = {};
    if (patch.familyAlerted !== undefined) row.family_alerted = patch.familyAlerted;
    if (patch.helpful !== undefined) row.helpful = patch.helpful;
    const { data, error } = await this.db
      .from('checks')
      .update(row)
      .eq('id', id)
      .eq('device_id', deviceId)
      .select('id');
    if (error) dbFail('updateCheck', error);
    if (!data || data.length === 0) throw new ApiError('NOT_FOUND');
  }

  async listChecks(deviceId: string, limit = 50): Promise<CheckRow[]> {
    const { data, error } = await this.db
      .from('checks')
      .select(CHECK_COLS)
      .eq('device_id', deviceId)
      .order('created_at', { ascending: false })
      .limit(Math.min(Math.max(limit, 1), 50));
    if (error) dbFail('listChecks', error);
    return z
      .array(DbCheck)
      .parse(data ?? [])
      .map(toCheckRow);
  }

  async getFamily(deviceId: string): Promise<FamilyDto> {
    const [p, c] = await Promise.all([
      this.db.from('profiles').select('name, language').eq('device_id', deviceId).maybeSingle(),
      this.db
        .from('family_contacts')
        .select('id, name, relation, phone_e164, position')
        .eq('device_id', deviceId)
        .order('position'),
    ]);
    if (p.error) dbFail('getFamily.profile', p.error);
    if (c.error) dbFail('getFamily.contacts', c.error);
    const profile = p.data
      ? { name: String(p.data.name ?? ''), language: AppLanguage.catch('hinglish').parse(p.data.language) }
      : null;
    const contacts = (c.data ?? []).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      relation: String(r.relation ?? ''),
      phone: String(r.phone_e164),
    }));
    return FamilyDto.parse({ profile, contacts });
  }

  async replaceFamily(deviceId: string, dto: FamilyInput): Promise<FamilyDto> {
    const { error } = await this.db.rpc('replace_family', {
      p_device_id: deviceId,
      p_name: dto.profile.name,
      p_language: dto.profile.language,
      p_contacts: dto.contacts.map((c) => ({ name: c.name, relation: c.relation, phone: c.phone })),
    });
    if (error) dbFail('replaceFamily', error);
    return this.getFamily(deviceId);
  }

  async deleteAll(deviceId: string): Promise<void> {
    const [a, b] = await Promise.all([
      this.db.from('profiles').delete().eq('device_id', deviceId),
      this.db.from('checks').delete().eq('device_id', deviceId),
    ]);
    if (a.error) dbFail('deleteAll.profile', a.error);
    if (b.error) dbFail('deleteAll.checks', b.error);
  }

  async ping(): Promise<'ok' | 'down'> {
    const { error } = await this.db
      .from('profiles')
      .select('device_id', { head: true, count: 'exact' })
      .limit(1);
    return error ? 'down' : 'ok';
  }
}

let override: Repo | null | undefined;

/** null when SUPABASE_* env vars are missing (family + history become unavailable). */
export function getRepo(): Repo | null {
  if (override !== undefined) return override;
  const db = getSupabase();
  return db ? new SupabaseRepo(db) : null;
}

/** Tests inject an InMemoryRepo (or null to simulate "unconfigured"). Pass undefined to reset. */
export function setRepoForTests(repo: Repo | null | undefined): void {
  override = repo;
}

export function requireRepo(): Repo {
  const repo = getRepo();
  if (!repo) throw new ApiError('DB_UNAVAILABLE', { retryable: false });
  return repo;
}
