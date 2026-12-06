-- Konto selbst löschen (DSGVO, Art. 17): einmal im Supabase SQL Editor ausführen.
-- Löscht den angemeldeten Nutzer. Alles Persönliche hängt mit "on delete cascade" daran:
-- Profil, Coach-Daten, Wir-Profil, Posts, Kommentare, Likes, Umfrage-Stimmen, Folgen, Meldungen,
-- Benachrichtigungen, Push-Abos. Die Fotos im Speicher löscht die App vorher selbst.
-- Ist niemand mehr in der Familie (oder ganze_familie = true), wird auch der Haushalt
-- (Vorrat, Einkauf, Wochenplan, KI-Schlüssel, Freigaben, Protokolle) gelöscht.
create or replace function public.delete_my_account(ganze_familie boolean default false)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  me uuid := auth.uid();
  hid uuid;
begin
  if me is null then raise exception 'Nicht angemeldet'; end if;
  select household_id into hid from public.profiles where user_id = me;
  delete from auth.users where id = me;
  if hid is not null and (ganze_familie or not exists (select 1 from public.profiles where household_id = hid)) then
    delete from public.households where id = hid;
  end if;
end;
$$;
revoke all on function public.delete_my_account(boolean) from public, anon;
grant execute on function public.delete_my_account(boolean) to authenticated;

-- Admin: ganze Familie endgültig löschen (Haushalt und alle Konten der Mitglieder).
-- Gibt die Pfade der Fotos/Videos zurück, die die App danach aus dem Speicher löscht.
create or replace function public.admin_family_delete(hid uuid)
returns text[]
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  members uuid[];
  files text[] := '{}';
begin
  if not public.is_admin() then raise exception 'Nur für Admins'; end if;
  if hid = public.my_household() then raise exception 'Die eigene Familie kann man hier nicht löschen.'; end if;
  select coalesce(array_agg(user_id), '{}') into members from public.profiles where household_id = hid;
  begin
    select coalesce(array_agg(f), '{}') into files from (
      select unnest(images) as f from public.posts where user_id = any(members)
      union select avatar_path from public.social_profiles where user_id = any(members) and avatar_path <> '') x;
  exception when undefined_table then files := '{}';
  end;
  delete from auth.users where id = any(members);
  delete from public.households where id = hid;
  return files;
end;
$$;
revoke all on function public.admin_family_delete(uuid) from public, anon;
grant execute on function public.admin_family_delete(uuid) to authenticated;


-- Nicknames bei „Wir“: keine anstößigen oder offiziell wirkenden Namen (gleiche Liste wie in der App, js/logic.js).
create or replace function public.social_name_bad(n text) returns boolean
language plpgsql immutable set search_path = public as $$
declare
  low text := translate(lower(coalesce(n, '')), 'äöüß', 'aous');
  flat text := regexp_replace(translate(low, '013457@$!|8', 'oieastasiib'), '[^a-z]', '', 'g');
  digits text := regexp_replace(low, '[^a-z0-9]', '', 'g');
  dedup text := regexp_replace(flat, '(.)\1+', '\1', 'g');
  st text;
begin
  if digits = any(array['admin','administrator','support','moderator','mod','team','essensplaner','claude','anthropic','official','offiziell','system','root','wir']) then return true; end if;
  foreach st in array array['fick','fuck','fotze','votze','hure','nutte','wichs','wixx','wixer','wichser','arschloch','schlampe','missgeburt','spast','behindert','neger','nigger','nigga','kanake','zigeuner','schwuchtel','tunte','faggot','tranny','hitler','nazi','heilhitl','siegheil','siegheil','ss88','hh88','adolf','reich3','drittesreich','judensau','kinderfick','paedo','porno','porn','penis','pimmel','schwanz','muschi','titten','vagina','dildo','sperma','blowjob','cumshot','bitch','cunt','pussy','whore','slut','retard','vergewalt','raping','mongol0id','spasti','kokain','cocaine','heroin','scheisse','shit','kacke','pisser','bastard','drecksau','hurensohn','toetet','sex'] loop
    if (position(st in flat) > 0 or position(st in digits) > 0 or position(st in dedup) > 0)
       and not (st in ('sex', 'shit') and (flat ~ '(essex|sussex|sextett|sexta|shiitake|shitake)' or dedup ~ 'shitake')) then
      return true;
    end if;
  end loop;
  return false;
end $$;

create or replace function public.social_name_check() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.social_name_bad(new.nickname) or (coalesce(new.display_name, '') <> '' and public.social_name_bad(new.display_name)) then
    raise exception 'Bitte einen freundlichen Namen ohne anstößige Wörter wählen.';
  end if;
  return new;
end $$;
do $$ begin
  if to_regclass('public.social_profiles') is not null then
    drop trigger if exists name_check on public.social_profiles;
    create trigger name_check before insert or update on public.social_profiles for each row execute function public.social_name_check();
  end if;
end $$;
