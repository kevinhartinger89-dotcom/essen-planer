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
