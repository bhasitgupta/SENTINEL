import type { CheckRow, NewCheck } from '@/lib/schemas/io';
import type { FamilyDto, FamilyInput } from '@/lib/schemas/family';

export interface Repo {
  saveCheck(deviceId: string, c: NewCheck): Promise<{ id: string }>;
  updateCheck(
    deviceId: string,
    id: string,
    patch: { familyAlerted?: boolean; helpful?: boolean },
  ): Promise<void>;
  listChecks(deviceId: string, limit?: number): Promise<CheckRow[]>;
  getFamily(deviceId: string): Promise<FamilyDto>;
  replaceFamily(deviceId: string, dto: FamilyInput): Promise<FamilyDto>;
  deleteAll(deviceId: string): Promise<void>;
  ping(): Promise<'ok' | 'down'>;
}
