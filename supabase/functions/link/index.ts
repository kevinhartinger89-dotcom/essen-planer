// Link auslesen: Titel, Beschreibung, Vorschaubild und (falls vorhanden) ein Rezept von einer Webseite oder einem Video.
// Aufruf (POST, angemeldet): { url }  ->  { url, source, title, author, text, image, recipe }
// - TikTok: oEmbed (Beschreibung des Videos), YouTube: Beschreibung aus der Seite, sonst: Rezept-Daten (schema.org) + og:-Angaben.
// - Das Vorschaubild wird in den Speicher (Bucket "social", Ordner des Nutzers) kopiert, weil Video-Vorschaubilder bald ablaufen.
// - Nur öffentliche http(s)-Adressen, keine internen Adressen, höchstens 3 MB.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'content-type': 'application/json' } });
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const MAX = 3_000_000;

function safeUrl(raw: string): URL | null {
  try {
    const u = new URL(raw);
    if (!/^https?:$/.test(u.protocol)) return null;
    const h = u.hostname.toLowerCase();
    if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || /^\[/.test(h)) return null;
    if (/^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) return null;
    return u;
  } catch { return null; }
}

async function get(url: string, accept = 'text/html') {
  const u = safeUrl(url); if (!u) throw new Error('Diese Adresse kann ich nicht öffnen.');
  const r = await fetch(u, { headers: { 'user-agent': UA, accept, 'accept-language': 'de-DE,de;q=0.9' }, redirect: 'follow', signal: AbortSignal.timeout(12000) });
  if (!safeUrl(r.url)) throw new Error('Diese Adresse kann ich nicht öffnen.');
  const buf = new Uint8Array(await r.arrayBuffer());
  if (buf.length > MAX) throw new Error('Die Seite ist zu groß.');
  return { res: r, buf, final: r.url };
}
const text = (b: Uint8Array) => new TextDecoder().decode(b);
const unesc = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const meta = (html: string, key: string) => {
  const m = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*content=["']([^"']*)["']`, 'i').exec(html)
    || new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${key}["']`, 'i').exec(html);
  return m ? unesc(m[1]) : '';
};

/** schema.org-Rezept aus JSON-LD (Chefkoch, Lecker, Blogs …) */
function ldRecipe(html: string) {
  const out: Record<string, unknown>[] = [];
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const walk = (x: unknown): void => {
        if (Array.isArray(x)) return x.forEach(walk);
        if (x && typeof x === 'object') {
          const o = x as Record<string, unknown>;
          const t = o['@type']; if (t === 'Recipe' || (Array.isArray(t) && t.includes('Recipe'))) out.push(o);
          if (o['@graph']) walk(o['@graph']);
        }
      };
      walk(JSON.parse(m[1].trim()));
    } catch { /* kaputtes JSON überspringen */ }
  }
  const r = out[0]; if (!r) return null;
  const steps = (v: unknown): string[] => Array.isArray(v) ? v.flatMap((s) => typeof s === 'string' ? [s] : (s as Record<string, unknown>)?.itemListElement ? steps((s as Record<string, unknown>).itemListElement) : [String((s as Record<string, unknown>)?.text || '')]).filter(Boolean) : typeof v === 'string' ? [v] : [];
  const img = Array.isArray(r.image) ? r.image[0] : r.image;
  return {
    name: String(r.name || ''), ingredients: (Array.isArray(r.recipeIngredient) ? r.recipeIngredient : []).map(String).slice(0, 40),
    steps: steps(r.recipeInstructions).map((s) => unesc(s).slice(0, 500)).slice(0, 25), servings: String(r.recipeYield || ''), time: String(r.totalTime || ''),
    image: typeof img === 'string' ? img : (img as Record<string, unknown>)?.url ? String((img as Record<string, unknown>).url) : '',
  };
}

async function readLink(raw: string) {
  const first = await get(raw);
  const final = first.final; const host = new URL(final).hostname.replace(/^www\.|^m\./, '');
  const html = text(first.buf);
  let title = meta(html, 'og:title') || (/<title[^>]*>([^<]*)/i.exec(html)?.[1] || '').trim();
  let desc = meta(html, 'og:description') || meta(html, 'description');
  let image = meta(html, 'og:image');
  let author = '';
  let source = host;
  if (/tiktok\.com$/.test(host)) {
    source = 'TikTok';
    try {
      const o = JSON.parse(text((await get(`https://www.tiktok.com/oembed?url=${encodeURIComponent(final.split('?')[0])}`, 'application/json')).buf));
      title = o.title || title; author = o.author_name || ''; image = o.thumbnail_url || image; desc = o.title || desc;
    } catch { /* oEmbed nicht erreichbar: og-Angaben nutzen */ }
  } else if (/youtube\.com$|youtu\.be$/.test(host)) {
    source = 'YouTube';
    const d = /"shortDescription":"((?:[^"\\]|\\.)*)"/.exec(html);
    if (d) { try { desc = JSON.parse(`"${d[1]}"`); } catch { /* egal */ } }
    author = /"ownerChannelName":"([^"]*)"/.exec(html)?.[1] || '';
  } else if (/instagram\.com$/.test(host)) source = 'Instagram';
  const recipe = ldRecipe(html);
  if (recipe?.image && !image) image = recipe.image;
  return { url: final, source, title: unesc(title).slice(0, 300), author, text: unesc(desc || '').slice(0, 4000), image, recipe };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Nur POST' }, 405);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: u } = await db.auth.getUser(jwt);
  if (!u?.user) return json({ error: 'Bitte neu anmelden.' }, 401);
  let body: { url?: string };
  try { body = await req.json(); } catch { return json({ error: 'Ungültige Anfrage.' }, 400); }
  if (!body.url || !safeUrl(body.url)) return json({ error: 'Das ist kein gültiger Link.' }, 400);
  try {
    const out = await readLink(body.url);
    // Vorschaubild sichern (Video-Bilder laufen nach ein paar Tagen ab)
    if (out.image) {
      try {
        const img = await get(new URL(out.image, out.url).toString(), 'image/*');
        const type = img.res.headers.get('content-type') || 'image/jpeg';
        if (/^image\//.test(type)) {
          const path = `${u.user.id}/link-${Date.now()}.${/png/.test(type) ? 'png' : /webp/.test(type) ? 'webp' : 'jpg'}`;
          const { error } = await db.storage.from('social').upload(path, img.buf, { contentType: type, cacheControl: '31536000' });
          if (!error) out.image = db.storage.from('social').getPublicUrl(path).data.publicUrl;
        }
      } catch { /* ohne gesichertes Bild weiter */ }
    }
    return json(out);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Link ging nicht.' }, 200);
  }
});
