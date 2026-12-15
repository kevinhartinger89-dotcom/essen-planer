// Gemeinsames Familien-Konto über Supabase: Login (Passkey oder E-Mail + Passwort),
// geteilte Daten (Vorrat, Einkauf, Wochenplan, KI-Schlüssel) und private Coach-Daten.
// Ohne Eintrag in config.js ist alles hier abgeschaltet.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const cloudEnabled = !!(SUPABASE_URL && SUPABASE_ANON_KEY);
// Supabase-Bibliothek liegt als feste Version im Repo (keine fremde Seite nötig, läuft auch offline).
const SDK = new URL('../vendor/supabase-2.120.0.js', import.meta.url).href;

let sb = null;
export const cloud = { user: null, household: null, profile: null, rev: 0, online: false };

function loadSdk() {
  if (globalThis.supabase?.createClient) return Promise.resolve();
  return new Promise((res, rej) => {
    const el = document.createElement('script');
    el.src = SDK;
    el.onload = () => res();
    el.onerror = () => rej(new Error('Keine Verbindung zum Server.'));
    document.head.append(el);
  });
}

async function client() {
  if (sb) return sb;
  await loadSdk();
  sb = globalThis.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: 'pkce', experimental: { passkey: true } },
  });
  return sb;
}

const fail = (error) => { if (error) throw new Error(translate(error.message || String(error))); };
function translate(msg) {
  const map = [
    [/row-level security|violates.*policy/i, 'Das ist für dein Konto gerade nicht erlaubt. Bitte gib dem Betreiber der App kurz Bescheid.'],
    [/invalid login credentials/i, 'E-Mail oder Passwort stimmt nicht, oder es gibt noch kein Konto. Neu hier? Dann lege zuerst ein Konto an.'],
    [/already registered|already been registered/i, 'Diese E-Mail hat schon ein Konto. Bitte anmelden.'],
    [/password should be at least/i, 'Das Passwort ist zu kurz (mindestens 6 Zeichen).'],
    [/signups? not allowed|signup is disabled/i, 'Neue Konten sind in Supabase gerade abgeschaltet.'],
    [/email not confirmed/i, 'E-Mail noch nicht bestätigt. In Supabase „Confirm email“ ausschalten.'],
    [/anonymous sign-?ins are disabled/i, 'Beitreten ohne Passwort ist noch nicht freigeschaltet. Bitte E-Mail und Passwort nutzen.'],
    [/failed to fetch|network/i, 'Keine Verbindung zum Server.'],
    [/notallowederror|not allowed|abort|cancel/i, 'Abgebrochen.'],
    [/passkey.*(disabled|not enabled)|webauthn.*(disabled|not enabled)/i, 'Passkeys sind in Supabase noch nicht eingeschaltet.'],
  ];
  for (const [re, de] of map) if (re.test(msg)) return de;
  return msg;
}

/** Vorhandene Anmeldung laden. Liefert true, wenn jemand angemeldet ist. */
export async function init() {
  const c = await client();
  // Rückkehr von „Mit Google anmelden“: ?code=… gegen eine Sitzung tauschen und die Adresse aufräumen
  const code = new URLSearchParams(location.search).get('code');
  if (code) {
    const { error: ex } = await c.auth.exchangeCodeForSession(code);
    history.replaceState(null, '', location.pathname + location.hash);
    fail(ex);
  }
  const { data, error } = await c.auth.getSession();
  fail(error);
  cloud.online = true;
  cloud.user = data.session?.user || null;
  return !!cloud.user;
}

export async function signUp(email, password) {
  const c = await client();
  const { data, error } = await c.auth.signUp({ email, password });
  fail(error);
  if (!data.session) throw new Error('Konto angelegt, aber E-Mail-Bestätigung ist noch aktiv. In Supabase „Confirm email“ ausschalten und dann anmelden.');
  cloud.user = data.user;
}

export async function signIn(email, password) {
  const c = await client();
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  fail(error);
  cloud.user = data.user;
}

/** Konto ohne E-Mail und Passwort anlegen (für den Einladungslink). Der Passkey wird danach zum einzigen Schlüssel. */
export async function signInAnonymously() {
  const c = await client();
  const { data, error } = await c.auth.signInAnonymously();
  fail(error);
  cloud.user = data.user || data.session?.user;
}

/** Ist „Mit Google anmelden“ in Supabase eingeschaltet? (öffentliche Einstellung, ohne Anmeldung lesbar) */
export async function googleEnabled() {
  try { const r = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_ANON_KEY } }); return !!(await r.json())?.external?.google; } catch { return false; }
}
export async function signInWithGoogle() {
  const c = await client();
  const { error } = await c.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } });
  fail(error); // danach leitet der Browser zu Google weiter
}

export const passkeySupported = () => typeof window !== 'undefined' && !!window.PublicKeyCredential;

export async function signInWithPasskey() {
  const c = await client();
  if (typeof c.auth.signInWithPasskey !== 'function') throw new Error('Diese Version unterstützt noch keine Passkeys.');
  const { data, error } = await c.auth.signInWithPasskey();
  fail(error);
  cloud.user = data.user || data.session?.user;
}

/** Passkey für das angemeldete Konto auf diesem Gerät anlegen (Face ID / Touch ID). */
export async function registerPasskey() {
  const c = await client();
  if (typeof c.auth.registerPasskey !== 'function') throw new Error('Diese Version unterstützt noch keine Passkeys.');
  const { error } = await c.auth.registerPasskey();
  fail(error);
}

export async function signOut() {
  const c = await client();
  if (channel) { c.removeChannel(channel); channel = null; }
  await c.auth.signOut();
  cloud.user = cloud.household = cloud.profile = null;
  cloud.rev = 0;
}

/** Profil und Haushalt laden; legt das Profil beim ersten Mal an. */
export async function loadAll(defaultName = '') {
  const c = await client();
  let { data: profile, error } = await c.from('profiles').select('user_id, household_id, name, coach').eq('user_id', cloud.user.id).maybeSingle();
  fail(error);
  if (!profile) {
    const ins = await c.from('profiles').insert({ user_id: cloud.user.id, name: defaultName }).select('user_id, household_id, name, coach').single();
    fail(ins.error);
    profile = ins.data;
  }
  cloud.profile = profile;
  cloud.household = null;
  if (profile.household_id) {
    const h = await c.from('households').select('id, invite_code, name, state, ai, rev, updated_by').eq('id', profile.household_id).maybeSingle();
    fail(h.error);
    cloud.household = h.data;
    cloud.rev = h.data?.rev || 0;
    // Keine Antwort trotz Familie: vom Admin pausiert?
    cloud.paused = !h.data && !!(await c.rpc('my_household_disabled').then((r) => r.data).catch(() => false));
  }
  return cloud;
}

export async function createHousehold() {
  const c = await client();
  const { error } = await c.rpc('create_household');
  fail(error);
  return loadAll();
}

export async function joinHousehold(code) {
  const c = await client();
  const { error } = await c.rpc('join_household', { code });
  fail(error);
  return loadAll();
}

/**
 * Gemeinsame Daten speichern. Schreibt nur, wenn niemand anderes inzwischen gespeichert hat
 * (rev stimmt). Sonst kommt { conflict: true, remote } zurück und die App führt zusammen.
 */
export async function saveShared(state, ai) {
  const c = await client();
  const { data, error } = await c.from('households').update({ state, ai }).eq('id', cloud.household.id).eq('rev', cloud.rev).select('rev');
  fail(error);
  if (data?.length) { cloud.rev = data[0].rev; return { ok: true }; }
  const h = await c.from('households').select('id, invite_code, name, state, ai, rev, updated_by').eq('id', cloud.household.id).single();
  fail(h.error);
  cloud.household = h.data;
  cloud.rev = h.data.rev;
  return { conflict: true, remote: h.data };
}

export async function saveProfile(name, coach) {
  const c = await client();
  const { error } = await c.from('profiles').update({ name, coach }).eq('user_id', cloud.user.id);
  fail(error);
}

export async function fetchHousehold() {
  const c = await client();
  const h = await c.from('households').select('id, invite_code, name, state, ai, rev, updated_by').eq('id', cloud.household.id).single();
  fail(h.error);
  return h.data;
}

let channel = null;
/** Live-Änderungen der anderen Familienmitglieder empfangen. */
export async function subscribe(onChange) {
  const c = await client();
  if (channel) c.removeChannel(channel);
  channel = c.channel('haushalt-' + cloud.household.id)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'households', filter: `id=eq.${cloud.household.id}` }, (payload) => {
      const row = payload.new;
      // Auch eigene Änderungen von einem anderen Gerät übernehmen (gleiches Konto auf iPhone und Mac)
      if (row && row.rev > cloud.rev) onChange(row);
    })
    .subscribe();
}

// ---------- Familie, Freigaben, Admin Center ----------
const rpc = async (name, args) => { const c = await client(); const { data, error } = await c.rpc(name, args); fail(error); return data; };

/** Zugangsdaten für die Server-Funktion (freigegebener Claude-Zugang). */
export const proxyConfig = () => ({
  url: `${SUPABASE_URL}/functions/v1/ai-proxy`,
  apikey: SUPABASE_ANON_KEY,
  token: async () => { const c = await client(); const { data } = await c.auth.getSession(); return data.session?.access_token || ''; },
});

/** Zuletzt aktiv merken (höchstens alle 2 Minuten). */
let lastTouch = 0;
export async function touchSeen() {
  if (!cloud.user || Date.now() - lastTouch < 120000) return;
  lastTouch = Date.now();
  const c = await client();
  await c.from('profiles').update({ last_seen: new Date().toISOString() }).eq('user_id', cloud.user.id);
}
export const familyMembers = () => rpc('family_members');
export const myAccess = () => rpc('my_ai_access');
export const sendFeedback = (msg, pg) => rpc('send_feedback', { msg, pg });
export const adminOverview = () => rpc('admin_overview');
export const adminSetAccess = (hid, allow, lim) => rpc('admin_set_access', { hid, allow, lim });
export const adminFeedback = () => rpc('admin_feedback');
export const adminFeedbackDone = (fid, isDone = true) => rpc('admin_feedback_done', { fid, is_done: isDone });
export async function setFamilyName(name) {
  const c = await client();
  const { error } = await c.from('households').update({ name }).eq('id', cloud.household.id);
  fail(error);
}

// ---------------- Topfgucker (Social) ----------------
// Geteilt mit allen Familien ist nur, was jemand bewusst postet, plus Nickname/Profilbild.
export const social = { status: '', me: null };
const uid = () => cloud.user?.id;
const pub = (path) => (path ? `${SUPABASE_URL}/storage/v1/object/public/social/${path}` : '');
export const mediaUrl = pub;
async function profilesFor(ids) {
  const list = [...new Set(ids.filter(Boolean))];
  if (!list.length) return {};
  const c = await client();
  const { data } = await c.from('social_profiles').select('user_id, nickname, display_name, avatar_path').in('user_id', list);
  return Object.fromEntries((data || []).map((p) => [p.user_id, p]));
}
/** Status holen: pending (wartet auf Freischaltung), active, blocked. Legt den Antrag an, falls nötig. */
export async function socialInit() {
  const c = await client();
  social.status = await rpc('social_request');
  const { data } = await c.from('social_profiles').select('*').eq('user_id', uid()).maybeSingle();
  social.me = data || null;
  return social;
}
export async function saveSocialProfile(p) {
  const c = await client();
  const row = { user_id: uid(), nickname: p.nickname, display_name: p.display_name || '', bio: p.bio || '', avatar_path: p.avatar_path || '' };
  const { data, error } = await c.from('social_profiles').upsert(row).select('*').single();
  if (error && /duplicate|unique/i.test(error.message)) throw new Error('Diesen Nickname gibt es schon. Bitte einen anderen wählen.');
  if (error && /check/i.test(error.message)) throw new Error('Nickname: 3–24 Zeichen, nur a–z, 0–9, Punkt und Unterstrich.');
  fail(error);
  social.me = data;
  return data;
}
export const nicknameFree = async (n) => { const c = await client(); const { data, error } = await c.rpc('nickname_taken', { n }); if (!error) return !data; const r = await c.from('social_profiles').select('user_id').eq('nickname', n).maybeSingle(); return !r.data || r.data.user_id === uid(); };
export const feed = (o = {}) => rpc('social_feed', { before: o.before || new Date().toISOString(), lim: o.lim || 12, only_user: o.user || null, only_following: !!o.following });
export async function createPost(p) {
  const c = await client();
  const { data, error } = await c.from('posts').insert({ user_id: uid(), kind: p.kind || 'free', text: p.text || '', images: p.images || [], recipe: p.recipe || null, poll: p.poll || null }).select('id').single();
  fail(error);
  pushSend({ type: 'post', post_id: data.id }).catch(() => {});
  return data.id;
}
export async function deletePost(post) {
  const c = await client();
  const { error } = await c.from('posts').delete().eq('id', post.id); fail(error);
  if (post.images?.length && post.user_id === uid()) await c.storage.from('social').remove(post.images).catch(() => {});
}
export async function editPost(id, text) { const c = await client(); const { error } = await c.from('posts').update({ text }).eq('id', id); fail(error); }
export async function toggle(table, postId, on) {
  const c = await client();
  const col = table === 'comment_likes' ? 'comment_id' : 'post_id';
  const q = on ? c.from(table).insert({ [col]: postId, user_id: uid() }) : c.from(table).delete().eq(col, postId).eq('user_id', uid());
  const { error } = await q; if (error && !/duplicate/i.test(error.message)) fail(error);
}
export async function comments(postId) {
  const c = await client();
  const { data, error } = await c.from('comments').select('id, post_id, user_id, parent_id, text, gif, created_at').eq('post_id', postId).order('created_at').limit(300);
  fail(error);
  const ids = (data || []).map((x) => x.id);
  const likes = ids.length ? (await c.from('comment_likes').select('comment_id, user_id').in('comment_id', ids)).data || [] : [];
  const prof = await profilesFor((data || []).map((x) => x.user_id));
  return (data || []).map((x) => ({ ...x, author: prof[x.user_id] || null, likes: likes.filter((l) => l.comment_id === x.id).length, liked: likes.some((l) => l.comment_id === x.id && l.user_id === uid()) }));
}
export async function addComment(postId, text, gif = '', parentId = null) {
  const c = await client();
  const { data, error } = await c.from('comments').insert({ post_id: postId, user_id: uid(), text, gif, parent_id: parentId }).select('id').single();
  fail(error);
  pushSend({ type: 'comment', comment_id: data.id }).catch(() => {});
  return data.id;
}
export async function deleteComment(id) { const c = await client(); const { error } = await c.from('comments').delete().eq('id', id); fail(error); }
export async function report(postId, commentId, reason) {
  const c = await client();
  const { error } = await c.from('reports').insert({ user_id: uid(), post_id: postId || null, comment_id: commentId || null, reason: reason || '' });
  if (error && !/duplicate/i.test(error.message)) fail(error);
}
/** Für @-Erwähnungen: Spitznamen, die so anfangen (nur Spitzname und Bild, anonym). */
export async function searchNicks(q) {
  const c = await client();
  const { data, error } = await c.from('social_profiles').select('nickname, avatar_path').ilike('nickname', `${String(q).replace(/[%_\\]/g, '')}%`).order('nickname').limit(6);
  fail(error);
  return data || [];
}
export async function profileByNick(nick) {
  const c = await client();
  const { data } = await c.from('social_profiles').select('*').eq('nickname', nick).maybeSingle();
  if (!data) return null;
  const [a, b, f] = await Promise.all([
    c.from('follows').select('follower', { count: 'exact', head: true }).eq('followee', data.user_id),
    c.from('follows').select('followee', { count: 'exact', head: true }).eq('follower', data.user_id),
    c.from('follows').select('follower').eq('followee', data.user_id).eq('follower', uid()).maybeSingle(),
  ]);
  return { ...data, followers: a.count || 0, following: b.count || 0, iFollow: !!f.data };
}
export const follow = (them, on) => toggleFollow(them, on);
async function toggleFollow(them, on) {
  const c = await client();
  const { error } = on ? await c.from('follows').insert({ follower: uid(), followee: them }) : await c.from('follows').delete().eq('follower', uid()).eq('followee', them);
  if (error && !/duplicate/i.test(error.message)) fail(error);
}
export async function notifications() {
  const c = await client();
  const { data } = await c.from('notifications').select('*').eq('user_id', uid()).order('created_at', { ascending: false }).limit(60);
  const prof = await profilesFor((data || []).map((n) => n.actor));
  return (data || []).map((n) => ({ ...n, author: prof[n.actor] || null }));
}
export async function unseenCount() {
  if (!cloud.user) return 0;
  const c = await client();
  const { count } = await c.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', uid()).eq('seen', false);
  return count || 0;
}
export async function markSeen() { const c = await client(); await c.from('notifications').update({ seen: true }).eq('user_id', uid()).eq('seen', false); }
export async function savedPosts() { const c = await client(); const { data } = await c.from('post_saves').select('post_id').eq('user_id', uid()); return (data || []).map((x) => x.post_id); }
/** Bild oder Video hochladen (eigener Ordner). Liefert den Pfad im Speicher. */
export async function upload(blob, ext, prefix = '') {
  const c = await client();
  const path = `${uid()}/${prefix}${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await c.storage.from('social').upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false });
  if (error && /exceeded|too large|payload/i.test(error.message)) throw new Error('Die Datei ist zu groß.');
  fail(error);
  return path;
}
/** Konto löschen (DSGVO): erst eigene Fotos/Videos aus dem Speicher, dann Konto und alles Persönliche per Datenbank-Funktion. */
export async function deleteMyAccount(wholeFamily = false) {
  const c = await client();
  const me = uid(); if (!me) throw new Error('Nicht angemeldet.');
  try {
    const { data: posts } = await c.from('posts').select('images').eq('user_id', me);
    const { data: prof } = await c.from('social_profiles').select('avatar_path').eq('user_id', me).maybeSingle();
    const paths = [...(posts || []).flatMap((p) => p.images || []), prof?.avatar_path].filter((x) => typeof x === 'string' && x.startsWith(`${me}/`));
    for (let i = 0; i < paths.length; i += 100) await c.storage.from('social').remove(paths.slice(i, i + 100));
  } catch { /* Wir noch nicht eingerichtet: nichts zu löschen */ }
  const { error } = await c.rpc('delete_my_account', { ganze_familie: !!wholeFamily });
  if (error && /could not find|does not exist|PGRST202|404/i.test(error.message)) throw new Error('Das Löschen ist auf dem Server noch nicht eingerichtet. Bitte beim Betreiber melden.');
  fail(error);
  try { await c.auth.signOut({ scope: 'local' }); } catch { /* Konto ist schon weg */ }
  cloud.user = null; cloud.household = null; cloud.profile = null;
}

// Push
async function pushSend(body) {
  const c = await client();
  const { data } = await c.auth.getSession();
  const r = await fetch(`${SUPABASE_URL}/functions/v1/push`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: SUPABASE_ANON_KEY, authorization: `Bearer ${data.session?.access_token || ''}` }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || (r.status === 404 ? 'Die Push-Funktion ist in Supabase noch nicht eingerichtet.' : `Push-Fehler ${r.status}`));
  return j;
}
export const pushKey = async () => (await pushSend({ type: 'key' })).key;
export const pushTest = () => pushSend({ type: 'test' });
export async function savePushSub(sub, prefs) {
  const c = await client(); const j = sub.toJSON();
  const { error } = await c.from('push_subs').upsert({ endpoint: j.endpoint, user_id: uid(), keys: j.keys, prefs }); fail(error);
}
export async function deletePushSub(endpoint) { const c = await client(); await c.from('push_subs').delete().eq('endpoint', endpoint); }
// Admin
export const adminSocial = () => rpc('admin_social');
export const adminModerate = (rid, action) => rpc('admin_moderate', { rid, action });
export const adminSocialUsers = () => rpc('admin_social_users');
export const adminSocialWho = () => rpc('admin_social_who');
export const adminSocialSet = (u, st) => rpc('admin_social_set', { uid: u, st });
export const adminFamiliesDisabled = () => rpc('admin_families_disabled');
export const adminFamilySet = (hid, off) => rpc('admin_family_set', { hid, off });
/** Admin: Familie samt Konten endgültig löschen, danach ihre Fotos aus dem Speicher. */
export async function adminFamilyDelete(hid) {
  const c = await client();
  const { data, error } = await c.rpc('admin_family_delete', { hid });
  if (error && /could not find|does not exist|PGRST202|404/i.test(error.message)) throw new Error('Löschen ist auf dem Server noch nicht eingerichtet (Anleitung, Schritt „Konto löschen freischalten“).');
  fail(error);
  const files = (data || []).filter(Boolean);
  for (let i = 0; i < files.length; i += 100) { try { await c.storage.from('social').remove(files.slice(i, i + 100)); } catch { /* weiter */ } }
  return files.length;
}
export async function vote(postId, option) {
  const c = await client();
  const { error } = option == null ? await c.from('poll_votes').delete().eq('post_id', postId).eq('user_id', uid()) : await c.from('poll_votes').upsert({ post_id: postId, user_id: uid(), option });
  fail(error);
}

/** Link (TikTok, YouTube, Rezeptseite) auf dem Server auslesen: Titel, Beschreibung, Vorschaubild, Rezept-Daten. */
export async function readLink(url) {
  const c = await client();
  const { data } = await c.auth.getSession();
  const r = await fetch(`${SUPABASE_URL}/functions/v1/link`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: SUPABASE_ANON_KEY, authorization: `Bearer ${data.session?.access_token || ''}` }, body: JSON.stringify({ url }) });
  if (r.status === 404) throw new Error('Links lesen ist auf dem Server noch nicht eingerichtet.');
  const j = await r.json().catch(() => ({}));
  if (j.error) throw new Error(j.error);
  return j;
}
