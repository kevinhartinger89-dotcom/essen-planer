-- v43: „Wir“, der Social-Bereich des Essensplaners (Feed, Posts, Likes, Kommentare, Folgen, Umfragen, Melden, Push)
-- und: ganze Familien im Admin Center pausieren (Daten bleiben erhalten).
-- Nach setup.sql und admin.sql einmal im SQL Editor ausführen. Kann gefahrlos mehrfach ausgeführt werden.
--
-- Datentrennung: Hier liegt NUR, was jemand bewusst postet (Bild, Text, Rezept) und das öffentliche Profil
-- (Nickname, Bild, Kurztext). Vorrat, Einkauf, Wochenplan und Coach-Daten bleiben in households/profiles
-- und sind für andere Familien weiterhin unsichtbar.

-- ---------- Öffentliches Profil (Nickname) ----------
create table if not exists public.social_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null unique check (nickname ~ '^[a-z0-9_.]{3,24}$'),
  display_name text not null default '' check (char_length(display_name) <= 40),
  bio text not null default '' check (char_length(bio) <= 160),
  avatar_path text not null default '',
  created_at timestamptz not null default now()
);

-- ---------- Familien pausieren (Admin) ----------
-- Pausierte Familie: kein Zugriff mehr auf Vorrat/Plan/Einkauf und „Wir“. Es wird nichts gelöscht.
alter table public.households add column if not exists disabled boolean not null default false;
drop policy if exists households_select on public.households;
create policy households_select on public.households for select to authenticated using (id = public.my_household() and not disabled);
drop policy if exists households_update on public.households;
create policy households_update on public.households for update to authenticated using (id = public.my_household() and not disabled) with check (id = public.my_household());

create or replace function public.my_household_disabled() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select h.disabled from households h where h.id = public.my_household()), false)
$$;
revoke all on function public.my_household_disabled from anon;
grant execute on function public.my_household_disabled to authenticated;

create or replace function public.admin_families_disabled() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Nur für Admins'; end if;
  return coalesce((select jsonb_object_agg(id, disabled) from households), '{}'::jsonb);
end $$;
revoke all on function public.admin_families_disabled from anon;
grant execute on function public.admin_families_disabled to authenticated;

create or replace function public.admin_family_set(hid uuid, off boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Nur für Admins'; end if;
  if off and hid = my_household() then raise exception 'Die eigene Familie kann man nicht pausieren.'; end if;
  update households set disabled = off where id = hid;
  if off then update ai_grants set enabled = false where household_id = hid; end if; -- geteilten Claude-Zugang gleich mit sperren
end $$;
revoke all on function public.admin_family_set from anon;
grant execute on function public.admin_family_set to authenticated;

-- ---------- Freischaltung durch den Admin ----------
-- Neue Profile sind erst "pending". Nur "active" darf lesen und schreiben, "blocked" ist gesperrt.
create table if not exists public.social_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'active', 'blocked')),
  updated_at timestamptz not null default now()
);
alter table public.social_access enable row level security;
revoke all on public.social_access from anon, authenticated;
grant select on public.social_access to authenticated;
drop policy if exists sa_select on public.social_access;
create policy sa_select on public.social_access for select to authenticated using (user_id = auth.uid() or public.is_admin());

create or replace function public.social_ok() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or (not public.my_household_disabled() and exists (select 1 from public.social_access where user_id = auth.uid() and status = 'active'))
$$;

-- Beim Anlegen des Profils: Antrag stellen (Admins sind sofort frei)
create or replace function public.social_request() returns text
language plpgsql security definer set search_path = public as $$
begin
  insert into social_access (user_id, status) values (auth.uid(), case when is_admin() then 'active' else 'pending' end)
  on conflict (user_id) do nothing;
  return (select status from social_access where user_id = auth.uid());
end $$;
revoke all on function public.social_request from anon;
grant execute on function public.social_request to authenticated;

create or replace function public.admin_social_users() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Nur für Admins'; end if;
  return coalesce((select jsonb_agg(x order by x.status = 'pending' desc, x.updated_at desc) from (
    select a.user_id, a.status, a.updated_at, sp.nickname, sp.display_name, pr.name,
      (select count(*) from posts where user_id = a.user_id) as posts
    from social_access a left join social_profiles sp on sp.user_id = a.user_id left join profiles pr on pr.user_id = a.user_id) x), '[]'::jsonb);
end $$;
revoke all on function public.admin_social_users from anon;
grant execute on function public.admin_social_users to authenticated;

create or replace function public.admin_social_set(uid uuid, st text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Nur für Admins'; end if;
  if st not in ('pending', 'active', 'blocked') then raise exception 'Ungültig'; end if;
  insert into social_access (user_id, status, updated_at) values (uid, st, now())
  on conflict (user_id) do update set status = st, updated_at = now();
end $$;
revoke all on function public.admin_social_set from anon;
grant execute on function public.admin_social_set to authenticated;

-- ---------- Posts ----------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'free' check (kind in ('free', 'recipe', 'plan', 'poll')),
  text text not null default '' check (char_length(text) <= 2200),
  images text[] not null default '{}' check (cardinality(images) <= 10), -- Pfade im Bucket social (Bild .webp/.jpg oder Video .mp4/.webm)
  poll jsonb,                                 -- Umfrage: { options: ["A", "B", …] } (2–6 Antworten)
  recipe jsonb,                               -- Rezept zum Nachkochen: name, emoji, kcal, time, ing [[name, menge pro Portion]], steps
  hidden boolean not null default false,      -- ab 3 Meldungen automatisch ausgeblendet, Admin entscheidet
  created_at timestamptz not null default now(),
  check (char_length(text) > 0 or cardinality(images) > 0 or recipe is not null or poll is not null),
  check (poll is null or jsonb_array_length(poll->'options') between 2 and 6),
  check (recipe is null or pg_column_size(recipe) < 20000)
);
create index if not exists posts_created on public.posts (created_at desc);
create index if not exists posts_user on public.posts (user_id, created_at desc);

create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.post_saves (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade, -- Antwort auf einen Kommentar
  text text not null default '' check (char_length(text) <= 1000),
  gif text not null default '' check (gif = '' or gif ~ '^https://'),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  check (char_length(text) > 0 or gif <> '')
);
create index if not exists comments_post on public.comments (post_id, created_at);

create table if not exists public.poll_votes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  option int not null check (option between 0 and 5),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.poll_votes enable row level security;
revoke all on public.poll_votes from anon, authenticated;
grant select, insert, update, delete on public.poll_votes to authenticated;
drop policy if exists votes_select on public.poll_votes;
create policy votes_select on public.poll_votes for select to authenticated using (public.social_ok());
drop policy if exists votes_write on public.poll_votes;
create policy votes_write on public.poll_votes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.social_ok());

create table if not exists public.comment_likes (
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (comment_id, user_id)
);

create table if not exists public.follows (
  follower uuid not null references auth.users(id) on delete cascade,
  followee uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower, followee),
  check (follower <> followee)
);

create table if not exists public.reports (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  comment_id uuid references public.comments(id) on delete cascade,
  reason text not null default '' check (char_length(reason) <= 300),
  done boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, post_id, comment_id)
);

-- Benachrichtigungen (Like, Kommentar, Antwort, neuer Follower, neuer Post von jemandem, dem man folgt)
create table if not exists public.notifications (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade, -- Empfänger
  actor uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('like', 'comment', 'reply', 'follow', 'post')),
  post_id uuid references public.posts(id) on delete cascade,
  comment_id uuid references public.comments(id) on delete cascade,
  seen boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user on public.notifications (user_id, created_at desc);

-- Push-Abos fürs Handy (Web Push). Nur die eigene Person sieht ihre Abos.
create table if not exists public.push_subs (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  keys jsonb not null,
  prefs jsonb not null default '{"post": true, "comment": true, "like": false, "follow": true}'::jsonb,
  created_at timestamptz not null default now()
);

-- VAPID-Schlüssel für Push (erzeugt die Edge Function "push" selbst; niemand sonst darf sie lesen)
create table if not exists public.push_keys (id int primary key check (id = 1), public_key text not null, private_key text not null);
alter table public.push_keys enable row level security;
revoke all on public.push_keys from anon, authenticated;

-- ---------- Rechte (Row Level Security) ----------
alter table public.social_profiles enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_saves enable row level security;
alter table public.comments enable row level security;
alter table public.comment_likes enable row level security;
alter table public.follows enable row level security;
alter table public.reports enable row level security;
alter table public.notifications enable row level security;
alter table public.push_subs enable row level security;

revoke all on public.social_profiles, public.posts, public.post_likes, public.post_saves, public.comments, public.comment_likes, public.follows, public.reports, public.notifications, public.push_subs from anon, authenticated;

-- Lesen: alle angemeldeten Nutzer (jede Familie), Ausgeblendetes nur der Verfasser und Admins.
grant select on public.social_profiles, public.posts, public.post_likes, public.comments, public.comment_likes, public.follows to authenticated;
grant insert (user_id, nickname, display_name, bio, avatar_path) on public.social_profiles to authenticated;
-- user_id muss mit drin sein, weil die App per upsert speichert (ON CONFLICT setzt alle Spalten); RLS sp_update hält user_id = auth.uid().
grant update (user_id, nickname, display_name, bio, avatar_path) on public.social_profiles to authenticated;
grant insert (user_id, kind, text, images, recipe, poll) on public.posts to authenticated;
grant update (text) on public.posts to authenticated;
grant delete on public.posts to authenticated;
grant insert, delete on public.post_likes, public.post_saves, public.comment_likes, public.follows to authenticated;
grant select on public.post_saves to authenticated;
grant insert (post_id, user_id, parent_id, text, gif) on public.comments to authenticated;
grant delete on public.comments to authenticated;
grant insert (user_id, post_id, comment_id, reason) on public.reports to authenticated;
grant select on public.notifications to authenticated;
grant update (seen) on public.notifications to authenticated;
grant select, insert, update, delete on public.push_subs to authenticated;

drop policy if exists sp_select on public.social_profiles;
create policy sp_select on public.social_profiles for select to authenticated using (public.social_ok());
drop policy if exists sp_insert on public.social_profiles;
create policy sp_insert on public.social_profiles for insert to authenticated with check (user_id = auth.uid() and public.social_ok());
drop policy if exists sp_update on public.social_profiles;
create policy sp_update on public.social_profiles for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists posts_select on public.posts;
create policy posts_select on public.posts for select to authenticated using (public.social_ok() and (not hidden or user_id = auth.uid() or public.is_admin()));
drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts for insert to authenticated with check (user_id = auth.uid() and public.social_ok());
drop policy if exists posts_update on public.posts;
create policy posts_update on public.posts for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists posts_delete on public.posts;
create policy posts_delete on public.posts for delete to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists likes_select on public.post_likes;
create policy likes_select on public.post_likes for select to authenticated using (public.social_ok());
drop policy if exists likes_insert on public.post_likes;
create policy likes_insert on public.post_likes for insert to authenticated with check (user_id = auth.uid() and public.social_ok());
drop policy if exists likes_delete on public.post_likes;
create policy likes_delete on public.post_likes for delete to authenticated using (user_id = auth.uid());

drop policy if exists saves_all on public.post_saves;
create policy saves_all on public.post_saves for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists comments_select on public.comments;
create policy comments_select on public.comments for select to authenticated using (public.social_ok() and (not hidden or user_id = auth.uid() or public.is_admin()));
drop policy if exists comments_insert on public.comments;
create policy comments_insert on public.comments for insert to authenticated with check (user_id = auth.uid() and public.social_ok());
drop policy if exists comments_delete on public.comments;
-- Löschen darf, wer kommentiert hat, wem der Post gehört, oder ein Admin
create policy comments_delete on public.comments for delete to authenticated using (
  user_id = auth.uid() or public.is_admin() or exists (select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid()));

drop policy if exists clikes_select on public.comment_likes;
create policy clikes_select on public.comment_likes for select to authenticated using (public.social_ok());
drop policy if exists clikes_insert on public.comment_likes;
create policy clikes_insert on public.comment_likes for insert to authenticated with check (user_id = auth.uid() and public.social_ok());
drop policy if exists clikes_delete on public.comment_likes;
create policy clikes_delete on public.comment_likes for delete to authenticated using (user_id = auth.uid());

drop policy if exists follows_select on public.follows;
create policy follows_select on public.follows for select to authenticated using (public.social_ok());
drop policy if exists follows_insert on public.follows;
create policy follows_insert on public.follows for insert to authenticated with check (follower = auth.uid() and public.social_ok());
drop policy if exists follows_delete on public.follows;
create policy follows_delete on public.follows for delete to authenticated using (follower = auth.uid());

drop policy if exists reports_insert on public.reports;
create policy reports_insert on public.reports for insert to authenticated with check (user_id = auth.uid() and public.social_ok());

drop policy if exists notif_select on public.notifications;
create policy notif_select on public.notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists notif_update on public.notifications;
create policy notif_update on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists push_all on public.push_subs;
create policy push_all on public.push_subs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Automatik ----------
-- Benachrichtigungen schreiben (läuft mit Serverrechten, damit man anderen eine Nachricht hinterlassen kann)
create or replace function public.social_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare owner uuid; parent_owner uuid;
begin
  if tg_table_name = 'post_likes' then
    select user_id into owner from posts where id = new.post_id;
    if owner is not null and owner <> new.user_id then
      insert into notifications (user_id, actor, kind, post_id) values (owner, new.user_id, 'like', new.post_id);
    end if;
  elsif tg_table_name = 'comments' then
    select user_id into owner from posts where id = new.post_id;
    if new.parent_id is not null then
      select user_id into parent_owner from comments where id = new.parent_id;
      if parent_owner is not null and parent_owner <> new.user_id then
        insert into notifications (user_id, actor, kind, post_id, comment_id) values (parent_owner, new.user_id, 'reply', new.post_id, new.id);
      end if;
    end if;
    if owner is not null and owner <> new.user_id and owner is distinct from parent_owner then
      insert into notifications (user_id, actor, kind, post_id, comment_id) values (owner, new.user_id, 'comment', new.post_id, new.id);
    end if;
  elsif tg_table_name = 'follows' then
    insert into notifications (user_id, actor, kind) values (new.followee, new.follower, 'follow');
  elsif tg_table_name = 'posts' then
    insert into notifications (user_id, actor, kind, post_id)
      select f.follower, new.user_id, 'post', new.id from follows f where f.followee = new.user_id;
  end if;
  return new;
end $$;

drop trigger if exists notify_like on public.post_likes;
create trigger notify_like after insert on public.post_likes for each row execute function public.social_notify();
drop trigger if exists notify_comment on public.comments;
create trigger notify_comment after insert on public.comments for each row execute function public.social_notify();
drop trigger if exists notify_follow on public.follows;
create trigger notify_follow after insert on public.follows for each row execute function public.social_notify();
drop trigger if exists notify_post on public.posts;
create trigger notify_post after insert on public.posts for each row execute function public.social_notify();

-- Ab 3 Meldungen automatisch ausblenden (Admin kann wieder einblenden oder löschen)
create or replace function public.social_report_hide() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.post_id is not null and (select count(*) from reports where post_id = new.post_id and not done) >= 3 then
    update posts set hidden = true where id = new.post_id;
  end if;
  if new.comment_id is not null and (select count(*) from reports where comment_id = new.comment_id and not done) >= 3 then
    update comments set hidden = true where id = new.comment_id;
  end if;
  return new;
end $$;
drop trigger if exists report_hide on public.reports;
create trigger report_hide after insert on public.reports for each row execute function public.social_report_hide();

-- Schutz vor Spam: höchstens 20 Posts und 200 Kommentare pro Person und Tag
create or replace function public.social_rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'posts' and (select count(*) from posts where user_id = new.user_id and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Heute schon 20 Posts. Morgen geht es weiter.';
  end if;
  if tg_table_name = 'comments' and (select count(*) from comments where user_id = new.user_id and created_at > now() - interval '1 day') >= 200 then
    raise exception 'Heute schon sehr viele Kommentare. Morgen geht es weiter.';
  end if;
  return new;
end $$;
drop trigger if exists rate_posts on public.posts;
create trigger rate_posts before insert on public.posts for each row execute function public.social_rate_limit();
drop trigger if exists rate_comments on public.comments;
create trigger rate_comments before insert on public.comments for each row execute function public.social_rate_limit();

-- Feed mit Zählern in einem Rutsch (spart Abfragen und Datenvolumen)
drop function if exists public.social_feed(timestamptz, int, uuid, boolean);
create or replace function public.social_feed(before timestamptz default now(), lim int default 12, only_user uuid default null, only_following boolean default false)
returns table (id uuid, user_id uuid, kind text, text text, images text[], recipe jsonb, poll jsonb, created_at timestamptz, hidden boolean,
  nickname text, display_name text, avatar_path text, likes bigint, comments bigint, liked boolean, saved boolean, votes jsonb, my_vote int)
language sql stable security definer set search_path = public as $$
  select p.id, p.user_id, p.kind, p.text, p.images, p.recipe, p.poll, p.created_at, p.hidden,
    sp.nickname, sp.display_name, sp.avatar_path,
    (select count(*) from post_likes l where l.post_id = p.id),
    (select count(*) from comments c where c.post_id = p.id and not c.hidden),
    exists (select 1 from post_likes l where l.post_id = p.id and l.user_id = auth.uid()),
    exists (select 1 from post_saves s where s.post_id = p.id and s.user_id = auth.uid()),
    case when p.poll is null then null else (select coalesce(jsonb_object_agg(v.option, v.n), '{}'::jsonb) from (select option, count(*) n from poll_votes where post_id = p.id group by option) v) end,
    (select option from poll_votes where post_id = p.id and user_id = auth.uid())
  from posts p left join social_profiles sp on sp.user_id = p.user_id
  where social_ok()
    and p.created_at < before
    and (not p.hidden or p.user_id = auth.uid() or is_admin())
    and (only_user is null or p.user_id = only_user)
    and (not only_following or p.user_id = auth.uid() or p.user_id in (select followee from follows where follower = auth.uid()))
  order by p.created_at desc
  limit least(lim, 30)
$$;
revoke all on function public.social_feed from anon;
grant execute on function public.social_feed to authenticated;

-- Admin: offene Meldungen und Speicherbelegung
create or replace function public.admin_social() returns jsonb
language plpgsql stable security definer set search_path = public, storage as $$
begin
  if not is_admin() then raise exception 'Nur für Admins'; end if;
  return jsonb_build_object(
    'storage_bytes', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects where bucket_id = 'social'),
    'files', (select count(*) from storage.objects where bucket_id = 'social'),
    'posts', (select count(*) from posts),
    'profiles', (select count(*) from social_profiles),
    'reports', coalesce((select jsonb_agg(r order by r.created_at desc) from (
      select rp.id, rp.reason, rp.created_at, rp.post_id, rp.comment_id,
        coalesce(p.text, c.text) as text, coalesce(p.hidden, c.hidden) as hidden
      from reports rp left join posts p on p.id = rp.post_id left join comments c on c.id = rp.comment_id
      where not rp.done limit 50) r), '[]'::jsonb)
  );
end $$;
revoke all on function public.admin_social from anon;
grant execute on function public.admin_social to authenticated;

create or replace function public.admin_moderate(rid bigint, action text) returns void
language plpgsql security definer set search_path = public as $$
declare r reports;
begin
  if not is_admin() then raise exception 'Nur für Admins'; end if;
  select * into r from reports where id = rid;
  if action = 'delete' then
    delete from posts where id = r.post_id; delete from comments where id = r.comment_id;
  elsif action = 'keep' then
    update posts set hidden = false where id = r.post_id; update comments set hidden = false where id = r.comment_id;
  end if;
  update reports set done = true where (post_id is not distinct from r.post_id) and (comment_id is not distinct from r.comment_id);
end $$;
revoke all on function public.admin_moderate from anon;
grant execute on function public.admin_moderate to authenticated;

-- ---------- Bilder (Supabase Storage, Gratis-Tarif: 1 GB) ----------
-- Öffentlich lesbar (Links), hochladen nur freigeschaltet in den eigenen Ordner <user_id>/…
-- Bilder ~300 KB (1440 px WebP), Videos max. 30 s / 720p im Browser verkleinert (~5 MB). Obergrenze je Datei 12 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('social', 'social', true, 12582912, array['image/webp', 'image/jpeg', 'video/mp4', 'video/webm'])
on conflict (id) do update set public = true, file_size_limit = 12582912, allowed_mime_types = array['image/webp', 'image/jpeg', 'video/mp4', 'video/webm'];

drop policy if exists social_upload on storage.objects;
create policy social_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'social' and (storage.foldername(name))[1] = auth.uid()::text and public.social_ok());
drop policy if exists social_delete on storage.objects;
create policy social_delete on storage.objects for delete to authenticated
  using (bucket_id = 'social' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- v49: Admin sieht bei „Wir“ immer, welche Familie hinter einem Spitznamen steckt (alle anderen nicht: Wir bleibt anonym).
create or replace function public.admin_social_who() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Nur für Admins'; end if;
  return coalesce((select jsonb_object_agg(sp.user_id, trim(both ' ·' from coalesce(h.name, '') || ' · ' || coalesce(pr.name, '')))
    from social_profiles sp left join profiles pr on pr.user_id = sp.user_id left join households h on h.id = pr.household_id), '{}'::jsonb);
end $$;
revoke all on function public.admin_social_who from anon;
grant execute on function public.admin_social_who to authenticated;

-- v49: „Wir“ ist anonym: Anzeigename und „Über euch“ gibt es nicht mehr, alte Einträge leeren.
update public.social_profiles set display_name = '', bio = '' where display_name <> '' or bio <> '';

-- v52: @-Erwähnungen. Wer in einem Post oder Kommentar mit @spitzname genannt wird, bekommt eine Mitteilung.
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in ('like', 'comment', 'reply', 'follow', 'post', 'mention'));
create or replace function public.social_mentions() returns trigger
language plpgsql security definer set search_path = public as $$
declare skip uuid[] := array[new.user_id]; pid uuid; cid uuid;
begin
  if new.text is null or position('@' in new.text) = 0 then return new; end if;
  if tg_table_name = 'comments' then
    pid := (to_jsonb(new) ->> 'post_id')::uuid; cid := new.id;
    -- Post-Besitzer und Antwort-Empfänger bekommen schon eine Mitteilung
    skip := skip || array(select user_id from posts where id = pid) || array(select user_id from comments where id = (to_jsonb(new) ->> 'parent_id')::uuid);
  else
    pid := new.id;
  end if;
  insert into notifications (user_id, actor, kind, post_id, comment_id)
    select distinct sp.user_id, new.user_id, 'mention', pid, cid
    from regexp_matches(lower(new.text), '(?:^|\s)@([a-z0-9_.]{3,24})', 'g') m
    join social_profiles sp on sp.nickname = m[1]
    where not (sp.user_id = any (skip));
  return new;
end $$;
drop trigger if exists mention_comment on public.comments;
create trigger mention_comment after insert on public.comments for each row execute function public.social_mentions();
drop trigger if exists mention_post on public.posts;
create trigger mention_post after insert on public.posts for each row execute function public.social_mentions();

-- v54: Wer noch auf Freischaltung wartet, darf schon seinen Spitznamen anlegen und sein eigenes Profil sehen
-- (sonst „new row violates row-level security policy“ beim Sichern). Andere Profile sieht er erst nach der Freischaltung.
drop policy if exists sp_select on public.social_profiles;
create policy sp_select on public.social_profiles for select to authenticated using (public.social_ok() or user_id = auth.uid());
drop policy if exists sp_insert on public.social_profiles;
create policy sp_insert on public.social_profiles for insert to authenticated with check (
  user_id = auth.uid() and (public.social_ok() or exists (select 1 from public.social_access where user_id = auth.uid() and status = 'pending'))
);
-- Spitzname schon vergeben? Auch für Wartende prüfbar, ohne fremde Profile offenzulegen
create or replace function public.nickname_taken(n text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from social_profiles where nickname = lower(n) and user_id <> auth.uid())
$$;
revoke all on function public.nickname_taken(text) from public, anon;
grant execute on function public.nickname_taken(text) to authenticated;
-- Profilbild: Wartende dürfen nur ihr eigenes Bild (Dateiname avatar-…) in ihren Ordner legen, sonst nichts
drop policy if exists social_upload on storage.objects;
create policy social_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'social' and (storage.foldername(name))[1] = auth.uid()::text and (
    public.social_ok()
    or (storage.filename(name) like 'avatar-%' and exists (select 1 from public.social_access where user_id = auth.uid() and status = 'pending'))
  ));
