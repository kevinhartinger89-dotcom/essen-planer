-- v60: Push-Erinnerung „Stimmt euer Vorrat noch?“ (einmal am Tag, 17 Uhr deutscher Winterzeit)
-- Vorher: Edge Function "erinnerung" anlegen (Code: supabase/functions/erinnerung/index.ts), "Verify JWT" AUS.
-- Dann dieses Skript im SQL Editor einmal ausführen. Unter Database > Extensions müssen pg_cron und pg_net an sein
-- (das Skript schaltet sie selbst an, falls erlaubt).

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Geheimer Wert, den nur der Zeitplan und die Funktion kennen (wird hier zufällig erzeugt, niemand tippt ihn ab)
create table if not exists public.cron_secret (id int primary key check (id = 1), secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));
insert into public.cron_secret (id) values (1) on conflict (id) do nothing;
alter table public.cron_secret enable row level security;   -- keine Policy = für App-Nutzer unsichtbar
revoke all on public.cron_secret from anon, authenticated;

-- Wann zuletzt erinnert (damit niemand jeden Tag eine Nachricht bekommt)
create table if not exists public.stock_push (household_id uuid primary key references public.households(id) on delete cascade, sent_at timestamptz not null);
alter table public.stock_push enable row level security;
revoke all on public.stock_push from anon, authenticated;

select cron.unschedule('vorrat-erinnerung') where exists (select 1 from cron.job where jobname = 'vorrat-erinnerung');
select cron.schedule('vorrat-erinnerung', '0 16 * * *', $$
  select net.http_post(
    url := 'https://obnjheeducctzxprpfyv.supabase.co/functions/v1/erinnerung',
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', (select secret from public.cron_secret where id = 1)),
    body := '{}'::jsonb
  );
$$);
