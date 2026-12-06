// Topfgucker: Push-Nachrichten aufs Handy (Web Push, kostenlos, ohne fremden Dienst).
// Die VAPID-Schlüssel erzeugt die Funktion beim ersten Aufruf selbst und legt sie in public.push_keys ab
// (nur mit Serverrechten lesbar). So muss niemand ein Secret von Hand eintragen.
// Aufrufe (POST, angemeldet):
//   { type: 'key' }                -> öffentlicher Schlüssel für das Abo im Browser
//   { type: 'test' }               -> Test-Nachricht an alle eigenen Geräte
//   { type: 'post', post_id }      -> neuer Post: an alle Freigeschalteten mit Push für Posts (außer Verfasser)
//   { type: 'comment', comment_id }-> neuer Kommentar: an Post-Besitzer bzw. Kommentar-Autor bei Antwort
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'content-type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Nur POST' }, 405);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: u } = await db.auth.getUser(jwt);
  if (!u?.user) return json({ error: 'Bitte neu anmelden.' }, 401);
  const me = u.user.id;
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: 'Ungültige Anfrage.' }, 400); }

  // Schlüssel holen oder einmalig erzeugen
  let { data: k } = await db.from('push_keys').select('public_key, private_key').eq('id', 1).maybeSingle();
  if (!k) {
    const v = webpush.generateVAPIDKeys();
    await db.from('push_keys').upsert({ id: 1, public_key: v.publicKey, private_key: v.privateKey });
    ({ data: k } = await db.from('push_keys').select('public_key, private_key').eq('id', 1).maybeSingle());
  }
  if (!k) return json({ error: 'Schlüssel fehlt.' }, 500);
  if (body.type === 'key') return json({ key: k.public_key });
  webpush.setVapidDetails('mailto:noreply@essensplaner.app', k.public_key, k.private_key);

  const nick = async (uid: string) => (await db.from('social_profiles').select('nickname').eq('user_id', uid).maybeSingle()).data?.nickname || 'Jemand';
  let targets: string[] = [], pref = 'post', msg = { title: 'Wir', body: '', url: './#wir', tag: 'tg' };
  let mentionText = '', mentionUrl = './#wir';
  // @spitzname im Text: diese Nutzer bekommen „hat dich erwähnt“ (nur Spitznamen, anonym)
  const mentioned = async (text: string) => { const n = [...new Set([...String(text || '').toLowerCase().matchAll(/(?:^|\s)@([a-z0-9_.]{3,24})/g)].map((m) => m[1]))]; if (!n.length) return [] as string[]; const { data } = await db.from('social_profiles').select('user_id').in('nickname', n); return (data || []).map((x) => x.user_id as string).filter((x) => x !== me); };

  if (body.type === 'test') {
    targets = [me]; pref = '';
    msg = { title: 'Wir 👋', body: 'Test erfolgreich! So sehen Nachrichten aus „Wir“ aus.', url: './#wir', tag: 'test' };
  } else if (body.type === 'post' && typeof body.post_id === 'string') {
    const { data: p } = await db.from('posts').select('id, user_id, text, recipe, created_at').eq('id', body.post_id).maybeSingle();
    if (!p || p.user_id !== me || Date.now() - Date.parse(p.created_at) > 10 * 60e3) return json({ sent: 0 });
    const { data: act } = await db.from('social_access').select('user_id').eq('status', 'active');
    targets = (act || []).map((x) => x.user_id).filter((x) => x !== me);
    const what = (p.recipe as { name?: string } | null)?.name || String(p.text || '').slice(0, 80) || 'ein neues Bild';
    msg = { title: `@${await nick(me)} hat etwas gepostet`, body: what, url: `./#wir/${p.id}`, tag: `post-${p.id}` };
    mentionText = String(p.text || ''); mentionUrl = `./#wir/${p.id}`;
  } else if (body.type === 'comment' && typeof body.comment_id === 'string') {
    const { data: c } = await db.from('comments').select('id, post_id, user_id, parent_id, text, created_at').eq('id', body.comment_id).maybeSingle();
    if (!c || c.user_id !== me || Date.now() - Date.parse(c.created_at) > 10 * 60e3) return json({ sent: 0 });
    const owner = (await db.from('posts').select('user_id').eq('id', c.post_id).maybeSingle()).data?.user_id;
    const parent = c.parent_id ? (await db.from('comments').select('user_id').eq('id', c.parent_id).maybeSingle()).data?.user_id : null;
    targets = [...new Set([owner, parent].filter((x): x is string => !!x && x !== me))];
    pref = 'comment';
    msg = { title: `@${await nick(me)} ${parent ? 'hat dir geantwortet' : 'hat kommentiert'}`, body: String(c.text || 'GIF').slice(0, 120), url: `./#wir/${c.post_id}`, tag: `c-${c.post_id}` };
    mentionText = String(c.text || ''); mentionUrl = `./#wir/${c.post_id}`;
  } else return json({ error: 'Unbekannt' }, 400);

  const ment = mentionText ? await mentioned(mentionText) : [];
  targets = targets.filter((x) => !ment.includes(x));
  const mentionMsg = { title: `@${await nick(me)} hat dich erwähnt`, body: mentionText.slice(0, 120), url: mentionUrl, tag: `m-${mentionUrl}` };
  if (!targets.length && !ment.length) return json({ sent: 0 });
  const { data: subs } = await db.from('push_subs').select('endpoint, keys, prefs, user_id').in('user_id', [...targets, ...ment]);
  let sent = 0;
  for (const s of subs || []) {
    const isMention = ment.includes(s.user_id as string);
    if (!isMention && pref && (s.prefs as Record<string, boolean>)?.[pref] === false) continue;
    if (isMention && (s.prefs as Record<string, boolean>)?.comment === false) continue;
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys as { p256dh: string; auth: string } }, JSON.stringify(isMention ? mentionMsg : msg), { TTL: 86400 });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from('push_subs').delete().eq('endpoint', s.endpoint); // Abo abgelaufen
    }
  }
  return json({ sent });
});
