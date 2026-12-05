-- Essensplaner: Tabellen, Rechte und Funktionen für den gemeinsamen Familien-Login.
-- In Supabase unter "SQL Editor" einfügen und einmal mit "Run" ausführen.

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  invite_code text unique not null default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  state jsonb not null default '{}'::jsonb,   -- gemeinsam: Vorrat, Einkauf, Wochenplan, Einstellungen
  ai jsonb not null default '{}'::jsonb,      -- gemeinsam: KI-Anbieter und API-Schlüssel
  rev bigint not null default 0,
  updated_by uuid,
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  household_id uuid references public.households(id) on delete set null,
  name text not null default '',
  coach jsonb not null default '{}'::jsonb,   -- privat: Gewicht, Ziel, Verlauf
  updated_at timestamptz not null default now()
);

alter table public.households enable row level security;
alter table public.profiles enable row level security;

create or replace function public.my_household() returns uuid
language sql stable security definer set search_path = public as $$
  select household_id from public.profiles where user_id = auth.uid()
$$;

-- Profile: jede Person sieht und ändert nur ihr eigenes (Coach-Daten bleiben privat).
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (user_id = auth.uid());
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert to authenticated with check (user_id = auth.uid());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Haushalt: nur Mitglieder sehen und ändern die gemeinsamen Daten.
drop policy if exists households_select on public.households;
create policy households_select on public.households for select to authenticated using (id = public.my_household());
drop policy if exists households_update on public.households;
create policy households_update on public.households for update to authenticated using (id = public.my_household()) with check (id = public.my_household());

-- Spaltenrechte: Die Zuordnung zur Familie geht nur über die Funktionen unten.
revoke all on public.households from anon, authenticated;
revoke all on public.profiles from anon, authenticated;
grant select on public.households to authenticated;
grant update (state, ai) on public.households to authenticated;
grant select on public.profiles to authenticated;
grant insert (user_id, name, coach) on public.profiles to authenticated;
grant update (name, coach) on public.profiles to authenticated;

create or replace function public.households_touch() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.rev := old.rev + 1;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
drop trigger if exists households_touch on public.households;
create trigger households_touch before update on public.households for each row execute function public.households_touch();

create or replace function public.profiles_touch() returns trigger
language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles for each row execute function public.profiles_touch();

-- Neue Familie anlegen (die erste Person).
create or replace function public.create_household() returns uuid
language plpgsql security definer set search_path = public as $$
declare hid uuid;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if public.my_household() is not null then return public.my_household(); end if;
  insert into public.households default values returning id into hid;
  insert into public.profiles (user_id, household_id) values (auth.uid(), hid)
    on conflict (user_id) do update set household_id = hid;
  return hid;
end $$;

-- Einer Familie mit Einladungscode beitreten (höchstens 6 Personen).
create or replace function public.join_household(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare hid uuid;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  select id into hid from public.households where invite_code = upper(trim(code));
  if hid is null then raise exception 'Einladungscode nicht gefunden'; end if;
  if (select count(*) from public.profiles where household_id = hid) >= 6 then raise exception 'Diese Familie ist voll'; end if;
  insert into public.profiles (user_id, household_id) values (auth.uid(), hid)
    on conflict (user_id) do update set household_id = hid;
  return hid;
end $$;

revoke all on function public.create_household() from public, anon;
revoke all on function public.join_household(text) from public, anon;
grant execute on function public.create_household() to authenticated;
grant execute on function public.join_household(text) to authenticated;
grant execute on function public.my_household() to authenticated;

-- Live-Abgleich zwischen den Handys.
do $$ begin
  alter publication supabase_realtime add table public.households;
exception when duplicate_object then null; when undefined_object then null; end $$;
