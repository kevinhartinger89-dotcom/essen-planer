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
