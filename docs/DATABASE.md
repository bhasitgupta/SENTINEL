# Database: Supabase (Postgres)

Supabase is used only for **family setup** and **check history**. The core talk → verdict flow must work without it (NFR-03).

## Principles
- Anonymous users identified by a random `device_id` (UUID). No phone login, no OTP (it would confuse users and contradict our "never share OTP" message).
- Store the **minimum**: no audio, no transcripts, only an LLM summary ≤ 300 chars.
- All access goes through Next.js route handlers using the **service role key** (server only). RLS is enabled with **no** anon/authenticated policies, so the public anon key can read nothing.

## ER diagram

```
profiles (device_id PK) 1 ──< family_contacts (device_id FK)
profiles (device_id PK) 1 ──< checks (device_id FK)
```

## Migration: `supabase/migrations/0001_init.sql`

```sql
create extension if not exists "pgcrypto";

create table public.profiles (
  device_id   uuid primary key,
  name        text check (char_length(name) <= 60),
  language    text not null default 'hinglish' check (language in ('hi','hinglish','en')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.family_contacts (
  id          uuid primary key default gen_random_uuid(),
  device_id   uuid not null references public.profiles(device_id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  relation    text check (char_length(relation) <= 30),
  phone_e164  text not null check (phone_e164 ~ '^\+91[6-9][0-9]{9}$'),
  position    smallint not null default 0 check (position between 0 and 2),
  created_at  timestamptz not null default now(),
  unique (device_id, position)
);

create table public.checks (
  id              uuid primary key,                       -- client-generated checkId
  device_id       uuid not null,
  created_at      timestamptz not null default now(),
  language        text not null check (language in ('hi','hinglish','en')),
  pattern         text not null,
  risk            text not null check (risk in ('high','medium','low')),
  already_paid    boolean not null default false,
  family_alerted  boolean not null default false,
  helpful         boolean,
  summary         text check (char_length(summary) <= 300),
  source          text not null check (source in ('llm','rules','demo_fallback')),
  turn_count      smallint,
  latency_ms      integer
);

create index checks_device_created_idx on public.checks (device_id, created_at desc);
create index family_contacts_device_idx on public.family_contacts (device_id);

-- RLS: deny everything to anon/authenticated. Service role bypasses RLS.
alter table public.profiles        enable row level security;
alter table public.family_contacts enable row level security;
alter table public.checks          enable row level security;

-- updated_at trigger
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger profiles_touch before update on public.profiles
for each row execute function public.touch_updated_at();

-- Atomic replace of family contacts
create or replace function public.replace_family(
  p_device_id uuid, p_name text, p_language text, p_contacts jsonb
) returns void language plpgsql security definer as $$
begin
  insert into public.profiles (device_id, name, language)
  values (p_device_id, p_name, coalesce(p_language,'hinglish'))
  on conflict (device_id) do update set name = excluded.name, language = excluded.language;

  delete from public.family_contacts where device_id = p_device_id;

  insert into public.family_contacts (device_id, name, relation, phone_e164, position)
  select p_device_id, c->>'name', c->>'relation', c->>'phone', (ord - 1)::smallint
  from jsonb_array_elements(p_contacts) with ordinality as t(c, ord)
  where ord <= 3;
end $$;

revoke all on function public.replace_family(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.replace_family(uuid, text, text, jsonb) to service_role;
```

**Note:** `checks.device_id` has no FK to `profiles`, so a check can be saved before family setup.

## Retention
- `checks` older than 90 days are deleted (document only for v1; add a Supabase scheduled function post-hackathon).
- "Delete my data" button on `/family` → `DELETE /api/family` (stretch goal) removes the profile (cascade deletes contacts) and checks for that device.

## Repository layer: `lib/db/repo.ts`

```ts
export interface Repo {
  saveCheck(deviceId: string, c: NewCheck): Promise<{ id: string }>;
  updateCheck(deviceId: string, id: string, patch: { familyAlerted?: boolean; helpful?: boolean }): Promise<void>;
  listChecks(deviceId: string, limit?: number): Promise<CheckRow[]>;
  getFamily(deviceId: string): Promise<FamilyDto>;
  replaceFamily(deviceId: string, dto: FamilyInput): Promise<FamilyDto>;
  ping(): Promise<'ok' | 'down'>;
}
export function getRepo(): Repo | null   // null when SUPABASE_* env vars are missing
```
- `updateCheck` must filter by both `id` and `device_id`.
- Map snake_case ↔ camelCase in the repo, never in route handlers.
- For tests, `InMemoryRepo` implements the same interface.

## Local setup
1. Create a Supabase project (region: Mumbai `ap-south-1`).
2. SQL editor → run `0001_init.sql` (or `supabase db push` with the CLI).
3. Copy the project URL and service role key into `.env.local`.
