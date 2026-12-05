-- Essensplaner: Familienübersicht, Admin Center, freigegebener Claude-Zugang, Meldungen.
-- Nach setup.sql einmal im SQL Editor ausführen. Danach den eigenen Admin eintragen (siehe ganz unten).

-- Wer war wann aktiv, Familienname
alter table public.profiles add column if not exists last_seen timestamptz;
alter table public.households add column if not exists name text not null default '';
alter table public.households add column if not exists created_at timestamptz not null default now();
grant update (name, coach, last_seen) on public.profiles to authenticated;
grant update (state, ai, name) on public.households to authenticated;

-- Admins (nur per SQL eintragbar, niemand kann sich selbst dazu machen)
create table if not exists public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;

-- Freigaben für den Claude-Zugang des Admins: je Familie an/aus und Monatslimit (Anzahl Anfragen)
create table if not exists public.ai_grants (
  household_id uuid primary key references public.households(id) on delete cascade,
  enabled boolean not null default false,
  monthly_limit int not null default 100,
  used int not null default 0,
  month text not null default to_char(now(), 'YYYY-MM'),
  updated_at timestamptz not null default now()
);
alter table public.ai_grants enable row level security;
revoke all on public.ai_grants from anon, authenticated;

-- Nutzungsprotokoll (schreibt nur die Server-Funktion)
create table if not exists public.ai_log (
  id bigserial primary key,
  household_id uuid references public.households(id) on delete cascade,
  user_id uuid,
  at timestamptz not null default now(),
  model text, status int, input_tokens int, output_tokens int, searches int
);
alter table public.ai_log enable row level security;
revoke all on public.ai_log from anon, authenticated;

-- Meldungen aus der App ("Problem melden")
create table if not exists public.feedback (
  id bigserial primary key,
  household_id uuid references public.households(id) on delete set null,
  user_id uuid,
  name text not null default '',
  message text not null check (char_length(message) between 1 and 2000),
  page text not null default '',
  done boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;

-- ---------- Für alle angemeldeten Nutzer ----------

-- Mitglieder der eigenen Familie (ohne private Coach-Daten, nur Name, Bild und zuletzt aktiv)
create or replace function public.family_members()
returns table (user_id uuid, name text, avatar text, last_seen timestamptz, me boolean)
language sql stable security definer set search_path = public as $$
  select p.user_id, p.name, p.coach->>'avatar', p.last_seen, p.user_id = auth.uid()
  from public.profiles p
  where public.my_household() is not null and p.household_id = public.my_household()
  order by p.last_seen desc nulls last
$$;

-- Darf meine Familie den freigegebenen Zugang nutzen? Bin ich Admin?
create or replace function public.my_ai_access() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'admin', public.is_admin(),
    'granted', coalesce(g.enabled, false),
    'limit', coalesce(g.monthly_limit, 0),
    'used', case when g.month = to_char(now(), 'YYYY-MM') then g.used else 0 end)
  from (select 1) x left join public.ai_grants g on g.household_id = public.my_household()
$$;

create or replace function public.send_feedback(msg text, pg text default '') returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if (select count(*) from public.feedback where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Zu viele Meldungen in kurzer Zeit. Bitte später noch einmal.';
  end if;
  insert into public.feedback (household_id, user_id, name, message, page)
  values (public.my_household(), auth.uid(), coalesce((select name from public.profiles where user_id = auth.uid()), ''), left(trim(msg), 2000), left(coalesce(pg, ''), 60));
end $$;

-- ---------- Nur Admin ----------

create or replace function public.admin_overview() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Nur für Admins'; end if;
  return coalesce((select json_agg(x order by x.last_active desc nulls last) from (
    select h.id, h.name, h.created_at,
      (coalesce(h.ai->>'key', '') <> '') as own_key,
      (select json_agg(json_build_object('name', p.name, 'last_seen', p.last_seen) order by p.last_seen desc nulls last) from public.profiles p where p.household_id = h.id) as members,
      (select max(p.last_seen) from public.profiles p where p.household_id = h.id) as last_active,
      exists (select 1 from public.profiles p join public.admins a on a.user_id = p.user_id where p.household_id = h.id) as is_admin_family,
      coalesce(g.enabled, false) as granted,
      coalesce(g.monthly_limit, 100) as monthly_limit,
      case when g.month = to_char(now(), 'YYYY-MM') then g.used else 0 end as used,
      (select count(*) from public.ai_log l where l.household_id = h.id and l.at > now() - interval '30 days') as calls_30d,
      (select coalesce(sum(l.input_tokens), 0) from public.ai_log l where l.household_id = h.id and l.at > now() - interval '30 days') as in_tokens_30d,
      (select coalesce(sum(l.output_tokens), 0) from public.ai_log l where l.household_id = h.id and l.at > now() - interval '30 days') as out_tokens_30d,
      (select coalesce(sum(l.searches), 0) from public.ai_log l where l.household_id = h.id and l.at > now() - interval '30 days') as searches_30d,
      (select count(*) from public.feedback f where f.household_id = h.id and not f.done) as open_feedback
    from public.households h left join public.ai_grants g on g.household_id = h.id
  ) x), '[]'::json);
end $$;

create or replace function public.admin_set_access(hid uuid, allow boolean, lim int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Nur für Admins'; end if;
  insert into public.ai_grants (household_id, enabled, monthly_limit) values (hid, allow, greatest(0, least(lim, 10000)))
  on conflict (household_id) do update set enabled = excluded.enabled, monthly_limit = excluded.monthly_limit, updated_at = now();
end $$;

create or replace function public.admin_feedback() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Nur für Admins'; end if;
  return coalesce((select json_agg(x order by x.created_at desc) from (
    select f.id, f.name, f.message, f.page, f.done, f.created_at, h.name as family
    from public.feedback f left join public.households h on h.id = f.household_id
    order by f.created_at desc limit 200) x), '[]'::json);
end $$;

create or replace function public.admin_feedback_done(fid bigint, is_done boolean default true) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Nur für Admins'; end if;
  update public.feedback set done = is_done where id = fid;
end $$;

-- ---------- Nur für die Server-Funktion ai-proxy (service_role) ----------

-- Prüft die Freigabe und zählt eine Anfrage. Liefert {ok, hid} oder {ok:false, reason}.
create or replace function public.ai_consume(uid uuid) returns json
language plpgsql security definer set search_path = public as $$
declare hid uuid; g public.ai_grants; m text := to_char(now(), 'YYYY-MM');
begin
  select household_id into hid from public.profiles where user_id = uid;
  if hid is null then return json_build_object('ok', false, 'reason', 'Du gehörst noch zu keiner Familie.'); end if;
  if exists (select 1 from public.admins where user_id = uid) then return json_build_object('ok', true, 'hid', hid); end if;
  select * into g from public.ai_grants where household_id = hid for update;
  if g is null or not g.enabled then return json_build_object('ok', false, 'reason', 'Eure Familie ist für den gemeinsamen Claude-Zugang nicht freigegeben. Frag den Admin oder trag einen eigenen Schlüssel ein.'); end if;
  if g.month <> m then update public.ai_grants set used = 0, month = m where household_id = hid; g.used := 0; end if;
  if g.used >= g.monthly_limit then return json_build_object('ok', false, 'reason', 'Das Monatslimit für eure Familie ist erreicht. Der Admin kann es erhöhen.'); end if;
  update public.ai_grants set used = used + 1 where household_id = hid;
  return json_build_object('ok', true, 'hid', hid);
end $$;

revoke all on function public.ai_consume(uuid) from public, anon, authenticated;
grant execute on function public.ai_consume(uuid) to service_role;
grant select, insert on public.ai_log to service_role;
grant usage, select on sequence public.ai_log_id_seq to service_role;

revoke all on function public.family_members() from public, anon;
revoke all on function public.my_ai_access() from public, anon;
revoke all on function public.send_feedback(text, text) from public, anon;
revoke all on function public.admin_overview() from public, anon;
revoke all on function public.admin_set_access(uuid, boolean, int) from public, anon;
revoke all on function public.admin_feedback() from public, anon;
revoke all on function public.admin_feedback_done(bigint, boolean) from public, anon;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.family_members() to authenticated;
grant execute on function public.my_ai_access() to authenticated;
grant execute on function public.send_feedback(text, text) to authenticated;
grant execute on function public.admin_overview() to authenticated;
grant execute on function public.admin_set_access(uuid, boolean, int) to authenticated;
grant execute on function public.admin_feedback() to authenticated;
grant execute on function public.admin_feedback_done(bigint, boolean) to authenticated;
grant execute on function public.is_admin() to authenticated;

-- Server nimmt den Claude-Schlüssel, den der Admin in seiner Familie in der App hinterlegt hat
create or replace function public.admin_ai_key() returns text
language sql stable security definer set search_path = public as $$
  select h.ai->>'key' from public.households h
  join public.profiles p on p.household_id = h.id
  join public.admins a on a.user_id = p.user_id
  where coalesce(h.ai->>'key', '') <> ''
  order by h.updated_at desc limit 1
$$;
revoke all on function public.admin_ai_key() from public, anon, authenticated;
grant execute on function public.admin_ai_key() to service_role;

-- Admin eintragen (eigene Nutzer-ID aus Authentication > Users):
-- insert into public.admins (user_id) values ('DEINE-NUTZER-ID') on conflict do nothing;
