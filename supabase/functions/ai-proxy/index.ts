// Essensplaner: freigegebener Claude-Zugang für andere Familien.
// Genutzt wird der Claude-Schlüssel des Admins (aus seiner Familie in der App oder als Secret ANTHROPIC_API_KEY).
// Andere Familien bekommen ihn nie in den Browser. Jede Anfrage wird gegen Freigabe und Monatslimit der Familie geprüft und protokolliert.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, anthropic-beta',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'content-type': 'application/json' } });
const err = (status: number, message: string) => json({ type: 'error', error: { type: 'proxy_error', message } }, status);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return err(405, 'Nur POST');
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  // Schlüssel: optional als Secret, sonst der Schlüssel, den der Admin in seiner Familie in der App hinterlegt hat
  let key = Deno.env.get('ANTHROPIC_API_KEY') || '';
  if (!key) { const { data } = await admin.rpc('admin_ai_key'); key = data || ''; }
  if (!key) return err(503, 'Der Admin hat in seiner App noch keinen Claude-Schlüssel hinterlegt.');
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: u } = await admin.auth.getUser(jwt);
  if (!u?.user) return err(401, 'Bitte neu anmelden.');

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return err(400, 'Ungültige Anfrage.'); }
  // Nur das, was die App braucht: Claude-Modelle, begrenzte Länge, als Werkzeug nur die Websuche
  if (typeof body.model !== 'string' || !/^claude-[a-z0-9.-]+$/.test(body.model)) return err(400, 'Modell nicht erlaubt.');
  body.max_tokens = Math.min(Number(body.max_tokens) || 4000, 8000);
  delete body.stream;
  if (Array.isArray(body.tools)) {
    body.tools = (body.tools as Record<string, unknown>[]).filter((t) => String(t.type || '').startsWith('web_search')).map((t) => ({ ...t, max_uses: Math.min(Number(t.max_uses) || 5, 10) }));
  }

  const { data: ok, error } = await admin.rpc('ai_consume', { uid: u.user.id });
  if (error) return err(500, 'Freigabe konnte nicht geprüft werden.');
  if (!ok?.ok) return err(403, ok?.reason || 'Nicht freigegeben.');

  const headers: Record<string, string> = { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' };
  const beta = req.headers.get('anthropic-beta');
  if (beta && /^[a-z0-9,-]+$/.test(beta)) headers['anthropic-beta'] = beta;
  let res: Response;
  try {
    res = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers, body: JSON.stringify(body) });
  } catch {
    return err(502, 'Claude ist gerade nicht erreichbar.');
  }
  const text = await res.text();
  try {
    const j = JSON.parse(text);
    await admin.from('ai_log').insert({
      household_id: ok.hid, user_id: u.user.id, model: body.model, status: res.status,
      input_tokens: j.usage?.input_tokens ?? null, output_tokens: j.usage?.output_tokens ?? null,
      searches: j.usage?.server_tool_use?.web_search_requests ?? null,
    });
  } catch { /* Protokoll ist nicht wichtig genug, um die Antwort zu blockieren */ }
  return new Response(text, { status: res.status, headers: { ...cors, 'content-type': 'application/json' } });
});
