// Erinnerung „Stimmt euer Vorrat noch?“ als Push aufs Handy.
// Wird einmal am Tag vom Zeitplan (pg_cron, siehe supabase/erinnerung.sql) aufgerufen, nicht von der App.
// Schutz: Header x-cron-secret muss zum Wert in public.cron_secret passen (nur mit Serverrechten lesbar).
// In Supabase beim Anlegen „Verify JWT“ AUSschalten, weil der Zeitplan ohne Anmeldung aufruft.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
const DAY = 864e5;

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Nur POST' }, 405);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: sec } = await db.from('cron_secret').select('secret').eq('id', 1).maybeSingle();
  if (!sec?.secret || req.headers.get('x-cron-secret') !== sec.secret) return json({ error: 'Nicht erlaubt' }, 403);
  const { data: k } = await db.from('push_keys').select('public_key, private_key').eq('id', 1).maybeSingle();
  if (!k) return json({ error: 'Push ist noch nicht eingerichtet (Funktion push einmal aufrufen).' }, 500);
  webpush.setVapidDetails('mailto:noreply@essensplaner.app', k.public_key, k.private_key);

  const now = Date.now();
  const { data: houses } = await db.from('households').select('id, state');
  const { data: sentRows } = await db.from('stock_push').select('household_id, sent_at');
  const lastSent = Object.fromEntries((sentRows || []).map((r) => [r.household_id, Date.parse(r.sent_at)]));
  let sent = 0, families = 0;
  for (const h of houses || []) {
    const st = (h.state || {}) as { pantry?: unknown[]; pantryChecked?: number; settings?: { stockEvery?: number } };
    const every = st.settings?.stockEvery ?? 7;
    if (!every || !Array.isArray(st.pantry) || !st.pantry.length) continue;
    const checked = Number(st.pantryChecked || 0);
    if (now - checked < every * DAY) continue;           // noch frisch geprüft
    if (now - (lastSent[h.id] || 0) < every * DAY) continue; // schon erinnert
    const { data: members } = await db.from('profiles').select('user_id').eq('household_id', h.id);
    const ids = (members || []).map((m) => m.user_id);
    if (!ids.length) continue;
    const { data: subs } = await db.from('push_subs').select('endpoint, keys, prefs').in('user_id', ids);
    const days = checked ? Math.floor((now - checked) / DAY) : null;
    const msg = { title: 'Stimmt euer Vorrat noch? 🧺', body: days ? `Zuletzt vor ${days} Tagen geprüft. Kurz durchtippen, dann stimmt die Einkaufsliste.` : 'Kurz durchtippen, dann stimmt die Einkaufsliste.', url: './#vorrat-pruefen', tag: 'stock' };
    let any = false;
    for (const s of subs || []) {
      if ((s.prefs as Record<string, boolean>)?.stock === false) continue;
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys as { p256dh: string; auth: string } }, JSON.stringify(msg), { TTL: 86400 }); sent++; any = true; }
      catch (e) { const code = (e as { statusCode?: number }).statusCode; if (code === 404 || code === 410) await db.from('push_subs').delete().eq('endpoint', s.endpoint); }
    }
    if (any) { families++; await db.from('stock_push').upsert({ household_id: h.id, sent_at: new Date().toISOString() }); }
  }
  return json({ sent, families });
});
