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
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, experimental: { passkey: true } },
  });
  return sb;
}

const fail = (error) => { if (error) throw new Error(translate(error.message || String(error))); };
function translate(msg) {
  const map = [
    [/invalid login credentials/i, 'E-Mail oder Passwort stimmt nicht.'],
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
