import { beforeEach, describe, expect, it } from 'vitest';
import { GET as listChecks, POST as createCheck } from '@/app/api/checks/route';
import { PATCH as patchCheck } from '@/app/api/checks/[id]/route';
import { DELETE as delFamily, GET as getFamily, PUT as putFamily } from '@/app/api/family/route';
import { setRepoForTests } from '@/lib/db/repo';
import { CHECK_ID, DEVICE, OTHER_DEVICE, ctx, getReq, jsonReq, setupEnv } from './helpers';

beforeEach(() => {
  setupEnv();
});

const check = {
  checkId: CHECK_ID,
  language: 'hinglish',
  pattern: 'digital_arrest',
  risk: 'high',
  alreadyPaid: false,
  familyAlerted: false,
  summary: 'Caller posing as CBI asked for money. Call me on 9812345678.',
  source: 'llm',
  turnCount: 5,
  latencyMs: 7900,
};

const idCtx = (id: string): { params: Promise<{ id: string }> } => ({ params: Promise.resolve({ id }) });

describe('checks', () => {
  it('A15: POST then GET with the same device; another device sees nothing', async () => {
    const created = await createCheck(jsonReq('/api/checks', check), ctx);
    expect(created.status).toBe(201);
    const mine = await (await listChecks(getReq('/api/checks?limit=50'), ctx)).json();
    expect(mine.items).toHaveLength(1);
    expect(mine.items[0].summary).not.toContain('9812345678');
    const theirs = await (await listChecks(getReq('/api/checks', OTHER_DEVICE), ctx)).json();
    expect(theirs.items).toHaveLength(0);
  });

  it('A16: PATCH from another device → 404; same device → ok', async () => {
    await createCheck(jsonReq('/api/checks', check), ctx);
    const other = await patchCheck(
      jsonReq(`/api/checks/${CHECK_ID}`, { helpful: true }, { method: 'PATCH', device: OTHER_DEVICE }),
      idCtx(CHECK_ID),
    );
    expect(other.status).toBe(404);
    const mine = await patchCheck(
      jsonReq(`/api/checks/${CHECK_ID}`, { helpful: true, familyAlerted: true }, { method: 'PATCH' }),
      idCtx(CHECK_ID),
    );
    expect(mine.status).toBe(200);
    const items = (await (await listChecks(getReq('/api/checks'), ctx)).json()).items;
    expect(items[0]).toMatchObject({ helpful: true, familyAlerted: true });
  });

  it('PATCH with a non-uuid id → 404, empty patch → 400', async () => {
    expect(
      (await patchCheck(jsonReq('/api/checks/abc', { helpful: true }, { method: 'PATCH' }), idCtx('abc')))
        .status,
    ).toBe(404);
    expect(
      (await patchCheck(jsonReq(`/api/checks/${CHECK_ID}`, {}, { method: 'PATCH' }), idCtx(CHECK_ID))).status,
    ).toBe(400);
  });

  it('cannot reuse another device’s check id', async () => {
    await createCheck(jsonReq('/api/checks', check), ctx);
    const res = await createCheck(jsonReq('/api/checks', check, { device: OTHER_DEVICE }), ctx);
    expect(res.status).toBe(400);
  });

  it('DB unconfigured → 503 DB_UNAVAILABLE', async () => {
    setRepoForTests(null);
    const res = await createCheck(jsonReq('/api/checks', check), ctx);
    expect(res.status).toBe(503);
    expect((await res.json()).error.code).toBe('DB_UNAVAILABLE');
  });
});

describe('family', () => {
  const contact = { name: 'Rohit', relation: 'beta', phone: '98123 45678' };

  it('A17: PUT 4 contacts → 400', async () => {
    const res = await putFamily(
      jsonReq(
        '/api/family',
        { profile: { name: 'Kamla', language: 'hinglish' }, contacts: [contact, contact, contact, contact] },
        { method: 'PUT' },
      ),
      ctx,
    );
    expect(res.status).toBe(400);
  });

  it('A18: PUT "98123 45678" → stored "+919812345678"; GET returns it', async () => {
    const res = await putFamily(
      jsonReq(
        '/api/family',
        { profile: { name: 'Kamla', language: 'hinglish' }, contacts: [contact] },
        { method: 'PUT' },
      ),
      ctx,
    );
    expect(res.status).toBe(200);
    expect((await res.json()).contacts[0].phone).toBe('+919812345678');
    const got = await (await getFamily(getReq('/api/family'), ctx)).json();
    expect(got.profile).toEqual({ name: 'Kamla', language: 'hinglish' });
  });

  it('invalid phone → 400 with a field path', async () => {
    const res = await putFamily(
      jsonReq(
        '/api/family',
        { profile: { name: 'Kamla', language: 'hi' }, contacts: [{ ...contact, phone: '12345' }] },
        { method: 'PUT' },
      ),
      ctx,
    );
    const body = await res.json();
    expect(res.status).toBe(400);
    expect(body.error.issues[0].path).toBe('contacts.0.phone');
  });

  it('DELETE removes profile, contacts and checks for this device only', async () => {
    await putFamily(
      jsonReq(
        '/api/family',
        { profile: { name: 'Kamla', language: 'hi' }, contacts: [contact] },
        { method: 'PUT' },
      ),
      ctx,
    );
    await createCheck(jsonReq('/api/checks', check), ctx);
    const res = await delFamily(
      new Request('http://localhost/api/family', { method: 'DELETE', headers: { 'x-device-id': DEVICE } }),
      ctx,
    );
    expect(res.status).toBe(200);
    expect((await (await getFamily(getReq('/api/family'), ctx)).json()).profile).toBeNull();
    expect((await (await listChecks(getReq('/api/checks'), ctx)).json()).items).toHaveLength(0);
  });
});
