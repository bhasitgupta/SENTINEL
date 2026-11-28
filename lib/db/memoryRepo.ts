import { ApiError } from '@/lib/http/errors';
import type { CheckRow, NewCheck } from '@/lib/schemas/io';
import type { FamilyDto, FamilyInput } from '@/lib/schemas/family';
import type { Repo } from './types';

interface StoredCheck extends CheckRow {
  deviceId: string;
}

/** In-memory Repo with the same semantics as SupabaseRepo. Used by tests. */
export class InMemoryRepo implements Repo {
  private checks = new Map<string, StoredCheck>();
  private families = new Map<string, FamilyDto>();
  private seq = 0;

  async saveCheck(deviceId: string, c: NewCheck): Promise<{ id: string }> {
    const existing = this.checks.get(c.checkId);
    if (existing) {
      if (existing.deviceId !== deviceId)
        throw new ApiError('VALIDATION_ERROR', { message: 'Check id in use' });
      return { id: c.checkId };
    }
    this.seq += 1;
    this.checks.set(c.checkId, {
      id: c.checkId,
      deviceId,
      createdAt: new Date(Date.now() + this.seq).toISOString(),
      pattern: c.pattern,
      risk: c.risk,
      alreadyPaid: c.alreadyPaid,
      familyAlerted: c.familyAlerted,
      helpful: null,
      summary: c.summary,
    });
    return { id: c.checkId };
  }

  async updateCheck(
    deviceId: string,
    id: string,
    patch: { familyAlerted?: boolean; helpful?: boolean },
  ): Promise<void> {
    const row = this.checks.get(id);
    if (!row || row.deviceId !== deviceId) throw new ApiError('NOT_FOUND');
    if (patch.familyAlerted !== undefined) row.familyAlerted = patch.familyAlerted;
    if (patch.helpful !== undefined) row.helpful = patch.helpful;
  }

  async listChecks(deviceId: string, limit = 50): Promise<CheckRow[]> {
    return [...this.checks.values()]
      .filter((c) => c.deviceId === deviceId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit)
      .map(({ deviceId: _d, ...row }) => row);
  }

  async getFamily(deviceId: string): Promise<FamilyDto> {
    return this.families.get(deviceId) ?? { profile: null, contacts: [] };
  }

  async replaceFamily(deviceId: string, dto: FamilyInput): Promise<FamilyDto> {
    const value: FamilyDto = {
      profile: { name: dto.profile.name, language: dto.profile.language },
      contacts: dto.contacts.slice(0, 3).map((c, i) => ({
        id: `${deviceId}-${i}`,
        name: c.name,
        relation: c.relation,
        phone: c.phone,
      })),
    };
    this.families.set(deviceId, value);
    return value;
  }

  async deleteAll(deviceId: string): Promise<void> {
    this.families.delete(deviceId);
    for (const [id, c] of this.checks) if (c.deviceId === deviceId) this.checks.delete(id);
  }

  async ping(): Promise<'ok' | 'down'> {
    return 'ok';
  }
}
