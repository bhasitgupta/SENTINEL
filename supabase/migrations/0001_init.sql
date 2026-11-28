-- Sentinel: initial schema (docs/DATABASE.md).
-- Stores the minimum: no audio, no transcripts. All access goes through server route handlers
-- using the service role key. RLS is ON with NO policies, so anon/authenticated can read nothing.

create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  device_id   uuid primary key,
  name        text check (char_length(name) <= 60),
  language    text not null default 'hinglish' check (language in ('hi','hinglish','en')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.family_contacts (
  id          uuid primary key default gen_random_uuid(),
  device_id   uuid not null references public.profiles(device_id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  relation    text check (char_length(relation) <= 30),
  phone_e164  text not null check (phone_e164 ~ '^\+91[6-9][0-9]{9}$'),
  position    smallint not null default 0 check (position between 0 and 2),
  created_at  timestamptz not null default now(),
  unique (device_id, position)
);

create table if not exists public.checks (
  id              uuid primary key,                       -- client-generated checkId
  device_id       uuid not null,
  created_at      timestamptz not null default now(),
  language        text not null check (language in ('hi','hinglish','en')),
  pattern         text not null check (char_length(pattern) <= 40),
  risk            text not null check (risk in ('high','medium','low')),
  already_paid    boolean not null default false,
  family_alerted  boolean not null default false,
  helpful         boolean,
  summary         text check (char_length(summary) <= 300),
  source          text not null check (source in ('llm','rules','demo_fallback')),
  turn_count      smallint,
  latency_ms      integer
);

create index if not exists checks_device_created_idx on public.checks (device_id, created_at desc);
create index if not exists family_contacts_device_idx on public.family_contacts (device_id);

-- RLS: deny everything to anon/authenticated. The service role bypasses RLS.
alter table public.profiles        enable row level security;
alter table public.family_contacts enable row level security;
alter table public.checks          enable row level security;

-- Defence in depth: remove table privileges from the public API roles too.
revoke all on public.profiles, public.family_contacts, public.checks from anon, authenticated;

-- updated_at trigger
create or replace function public.touch_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
for each row execute function public.touch_updated_at();

-- Atomic replace of the profile + up to 3 family contacts.
create or replace function public.replace_family(
  p_device_id uuid, p_name text, p_language text, p_contacts jsonb
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if jsonb_typeof(p_contacts) <> 'array' then
    raise exception 'p_contacts must be an array';
  end if;

  insert into public.profiles (device_id, name, language)
  values (p_device_id, p_name, coalesce(p_language, 'hinglish'))
  on conflict (device_id) do update set name = excluded.name, language = excluded.language;

  delete from public.family_contacts where device_id = p_device_id;

  insert into public.family_contacts (device_id, name, relation, phone_e164, position)
  select p_device_id, c->>'name', c->>'relation', c->>'phone', (ord - 1)::smallint
  from jsonb_array_elements(p_contacts) with ordinality as t(c, ord)
  where ord <= 3;
end $$;

revoke all on function public.replace_family(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.replace_family(uuid, text, text, jsonb) to service_role;

-- Retention (90 days). Run manually or from a Supabase scheduled job (pg_cron):
--   select cron.schedule('sentinel-retention', '0 3 * * *', $$select public.purge_old_checks()$$);
create or replace function public.purge_old_checks() returns integer
language sql
security definer
set search_path = ''
as $$
  with d as (delete from public.checks where created_at < now() - interval '90 days' returning 1)
  select count(*)::integer from d;
$$;

revoke all on function public.purge_old_checks() from public, anon, authenticated;
grant execute on function public.purge_old_checks() to service_role;
