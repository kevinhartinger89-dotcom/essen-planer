// KI-Anbindung, austauschbar. Kein Anbieter ist Pflicht.
//  - "manual": Prompt kopieren -> in ChatGPT / Gemini / Claude / Copilot mit Foto einfügen -> Antwort zurück einfügen (kostenlos)
//  - "claude": Anthropic Claude API mit eigenem Schlüssel (kostenpflichtig, ca. 1–2 Cent pro Foto)
//  - "gemini": Google Gemini API mit eigenem Schlüssel (Gratis-Kontingent mit Limits)
//  - "openai": OpenAI API (ChatGPT) mit eigenem Schlüssel (kostenpflichtig, wenige Cent pro Foto)
// Der Schlüssel bleibt nur auf diesem Gerät (localStorage) und geht direkt an den Anbieter.
import { CATALOG, CUISINES } from './data.js';

export const PROVIDERS = {
  manual: { name: 'Jede KI per Kopieren (kostenlos)', needsKey: false },
  claude: {
    name: 'Claude (Anthropic, eigener API-Schlüssel)', needsKey: true, defaultModel: 'claude-opus-5-5', keyUrl: 'https://console.anthropic.com/settings/keys', cheapHint: 'Günstiger: Haiku 5.5',
    models: [['claude-opus-5-5', 'Opus 5.5'], ['claude-sonnet-5-5', 'Sonnet 5.5'], ['claude-haiku-5-5', 'Haiku 5.5']],
  },
  gemini: { name: 'Google Gemini (eigener Schlüssel, Gratis-Kontingent)', needsKey: true, defaultModel: 'gemini-2.5-flash', keyUrl: 'https://aistudio.google.com/apikey' },
  openai: { name: 'OpenAI / ChatGPT (eigener Schlüssel, kostenpflichtig)', needsKey: true, defaultModel: 'gpt-4o-mini', keyUrl: 'https://platform.openai.com/api-keys' },
};

/**
 * Modellnamen aufräumen. Aus "Opus 5.5" oder "claude opus 5.5" wird "claude-opus-5-5".
 * Unbrauchbare Eingaben fallen auf das Standardmodell zurück, damit die Analyse nicht an einem Tippfehler scheitert.
 */
export function resolveModel(provider, model) {
  const P = PROVIDERS[provider] || {};
  let m = String(model || '').trim();
  if (!m) return P.defaultModel || '';
  if (provider !== 'claude') return m;
  m = m.toLowerCase().replace(/[\s._]+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
  if (!m.startsWith('claude-')) m = 'claude-' + m;
  return /^claude-[a-z]+-\d+(-\d+)*$/.test(m) ? m : P.defaultModel;
}

/** Fehlermeldungen der Anbieter in verständliches Deutsch übersetzen. */
export function explainError(status, message) {
  const msg = String(message || '');
  // Meldungen der eigenen Server-Funktion sind schon verständlich
  if (/freigegeben|Monatslimit|nicht eingerichtet|neu anmelden|keiner Familie|Modell nicht erlaubt/.test(msg)) return msg;
  if (/credit balance|billing|insufficient_quota|exceeded your current quota/i.test(msg)) return 'Auf dem API-Konto ist kein Guthaben. Bitte beim Anbieter unter „Billing“ Guthaben aufladen, dann erneut versuchen.';
  if (status === 401 || /invalid x-api-key|authentication|incorrect api key|api key not valid/i.test(msg)) return 'Der API-Schlüssel wird nicht akzeptiert. Bitte in den Einstellungen neu einfügen (ohne Leerzeichen).';
  if (status === 404 || /model/i.test(msg) && /not found|not_found|does not exist|unknown/i.test(msg)) return 'Dieses Modell gibt es nicht oder dein Konto darf es nicht nutzen. Bitte in den Einstellungen ein anderes Modell wählen.';
  if (status === 429) return 'Zu viele Anfragen oder Limit erreicht. Bitte in einer Minute noch einmal versuchen.';
  if (status === 413 || /too large|exceeds/i.test(msg)) return 'Die Fotos sind zusammen zu groß. Bitte weniger Fotos auf einmal auswählen.';
  if (status >= 500) return 'Der Anbieter ist gerade überlastet. Bitte gleich noch einmal versuchen.';
  return msg || `Fehler ${status}`;
}

// Freigegebener Zugang: Ohne eigenen Schlüssel läuft Claude über die Server-Funktion des Admins.
let proxy = null; // { url, apikey, token: async () => string }
export function useProxy(p) { proxy = p; }
export const proxyActive = () => !!proxy;
async function claudeTarget(key) {
  if (key) return { url: 'https://api.anthropic.com/v1/messages', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } };
  if (proxy) return { url: proxy.url, headers: { 'content-type': 'application/json', apikey: proxy.apikey, authorization: `Bearer ${await proxy.token()}` } };
  throw new Error('Kein API-Schlüssel hinterlegt (Einstellungen > KI).');
}

async function post(url, headers, body) {
  let res;
  try {
    res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
  } catch {
    throw new Error('Keine Verbindung zum KI-Anbieter. Internet prüfen und noch einmal versuchen.');
  }
  const j = await res.json().catch(() => ({}));
  return { res, j };
}

/** Satz zu den Lieblingsküchen für alle Aufträge an die KI ("" wenn nichts gewählt). */
export function tasteLine(taste) {
  if (!taste) return '';
  return `\nUnsere Lieblingsküchen (Schwerpunkt für ALLE Vorschläge, unabhängig vom Abnehmen): ${taste}. Schlag vor allem Gerichte aus diesen Richtungen vor, leicht und alltagstauglich gekocht; ab und zu etwas anderes zur Abwechslung ist okay.`;
}

export function inventoryPrompt(known = []) {
  const names = CATALOG.map((p) => `${p.name} (${p.unit})`).join(', ');
  const extra = known.filter((n) => !CATALOG.some((p) => p.name === n));
  return `Du bist ein Küchen-Assistent. Auf dem Foto/den Fotos siehst du unseren Kühlschrank bzw. Vorrat.
Liste alle erkennbaren Lebensmittel mit geschätzter Menge auf.

Regeln:
- Antworte NUR mit JSON, ohne Erklärung, in genau diesem Format:
  [{"name": "Nudeln", "menge": 500, "einheit": "g"}, {"name": "Eier", "menge": 6, "einheit": "Stk"}]
- Einheiten nur: g, ml oder Stk.
- Liste nur auf, was wirklich zu sehen ist. Lieber weglassen als raten.
- Ist dasselbe Lebensmittel auf mehreren Fotos zu sehen, zähle es nur einmal.
- Verwende einen dieser Namen nur, wenn es wirklich genau dieses Lebensmittel ist: ${names}.
- Alles andere bekommt seinen eigenen kurzen deutschen Namen (z. B. "Gewürzgurken" statt "Gurke", "Mehl" statt "Paniermehl", "Frischkäse" statt "Reibekäse").
- Stück (Stk) nur für einzeln zählbare Dinge wie Eier, Paprika oder Gurken, mit der gezählten Anzahl. Gläser, Dosen und Packungen immer in g oder ml.
- Bei angebrochenen Packungen die Restmenge schätzen.
- Keine Getränke außer Milch, keine Gewürze.${extra.length ? `\n- Diese Namen stehen schon in unserem Vorrat. Erkennst du eines davon wieder, verwende genau diesen Namen: ${extra.join(', ')}.` : ''}`;
}

export function recipePrompt({ pantryText, people, dislikes, taste = '' }) {
  return `Wir sind eine Familie (${people}). Ziel: abnehmen, günstig kochen. Kein Schweinefleisch. Wenig Fleisch: lieber eiweißreich vegetarisch oder gesunde Salate. Wenn Fleisch, dann mager wie Hähnchenbrust oder Pute, nichts mit Knochen, Fett oder Sehnen (keine Chicken Wings oder Schenkel).
Das Kind (4 Jahre) isst nur Nudeln, Chicken Nuggets, Tomatensauce und Gemüsesuppe.${dislikes ? `\nMögen wir nicht: ${dislikes}.` : ''}${tasteLine(taste)}
Unser Vorrat:
${pantryText}

Schlag 3 gesunde, kalorienbewusste Gerichte (unter 550 kcal pro Erwachsenen-Portion) vor, die vor allem diesen Vorrat nutzen.
Gib pro Gericht: Name, kcal pro Portion, Zutaten mit Mengen, Schritte und eine Variante für das Kind.`;
}

/** Datei -> verkleinertes JPEG als base64 (ohne data:-Präfix). */
export async function imageToBase64(blob, max = 1280) {
  const bmp = await createImageBitmap(blob);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const url = c.toDataURL('image/jpeg', 0.82);
  return url.split(',')[1];
}

/** Fotos automatisch analysieren. Liefert den Antworttext (JSON-Liste), der mit parseInventoryText gelesen wird. */
export async function analyzePhotos(blobs, { provider, key, model }, known = []) {
  if (!key && !proxy) throw new Error('Kein API-Schlüssel hinterlegt (Einstellungen > KI).');
  if (!key) provider = 'claude';
  const images = await Promise.all(blobs.map((b) => imageToBase64(b)));
  const prompt = inventoryPrompt(known);
  if (provider === 'claude') {
    const m = resolveModel('claude', model);
    const body = {
      model: m,
      max_tokens: 8000,
      output_config: { effort: 'low' }, // einfache Erkennungsaufgabe: wenig Denkaufwand = günstiger
      messages: [{ role: 'user', content: [
        ...images.map((data) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } })),
        { type: 'text', text: prompt },
      ] }],
    };
    // Direkt aus dem Browser mit dem Schlüssel der Familie, sonst über den freigegebenen Zugang
    const { url, headers } = await claudeTarget(key);
    let r;
    if (/^claude-(opus|sonnet|fable)/.test(m)) {
      // Bei einer Sicherheits-Ablehnung automatisch auf ein passendes Modell ausweichen
      r = await post(url, { ...headers, 'anthropic-beta': 'server-side-fallback-2026-07-01' }, { ...body, fallbacks: 'default' });
      // Falls das Konto diese Zusatzfunktion nicht kennt: ohne sie noch einmal senden
      if (r.res.status === 400 && /fallback|anthropic-beta|beta/i.test(r.j.error?.message || '')) r = await post(url, headers, body);
    } else {
      r = await post(url, headers, body);
    }
    const { res, j } = r;
    if (!res.ok) throw new Error(explainError(res.status, j.error?.message));
    if (j.stop_reason === 'refusal') throw new Error('Tomou hat die Analyse dieses Fotos abgelehnt. Bitte ein anderes Foto versuchen.');
    return (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  }
  if (provider === 'gemini') {
    const m = model || PROVIDERS.gemini.defaultModel;
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }, ...images.map((data) => ({ inline_data: { mime_type: 'image/jpeg', data } }))] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      }),
    });
    const j = await res.json();
    if (!res.ok) throw new Error(explainError(res.status, j.error?.message));
    return j.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
  }
  if (provider === 'openai') {
    const m = model || PROVIDERS.openai.defaultModel;
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: m,
        temperature: 0.2,
        messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, ...images.map((data) => ({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${data}` } }))] }],
      }),
    });
    const j = await res.json();
    if (!res.ok) throw new Error(explainError(res.status, j.error?.message));
    return j.choices?.[0]?.message?.content || '';
  }
  throw new Error('Für diesen Weg bitte „Prompt kopieren“ nutzen.');
}

// ---------- Preissuche im Netz (Claude mit Websuche) ----------

/** Erstes JSON-Objekt im Text, das den Schlüssel `key` enthält (Antworten mit Websuche haben oft Text davor). */
export function extractJson(text, key) {
  const t = String(text || '').replace(/```(?:json)?/g, '');
  for (let i = t.indexOf('{'); i >= 0; i = t.indexOf('{', i + 1)) {
    for (let j = t.lastIndexOf('}'); j > i; j = t.lastIndexOf('}', j - 1)) {
      try { const o = JSON.parse(t.slice(i, j + 1)); if (o && typeof o === 'object' && key in o) return o; } catch { /* weiter suchen */ }
    }
  }
  return null;
}

/**
 * Claude sucht im Netz und antwortet mit JSON. Nur mit Claude-Schlüssel.
 * Bei langen Suchen pausiert die API (pause_turn); dann wird die Anfrage unverändert fortgesetzt.
 */
export async function webResearch({ provider, key, searchModel }, prompt, { maxSearches = 8 } = {}) {
  if (key ? provider !== 'claude' : !proxy) throw new Error('Die Preissuche braucht einen Claude-Schlüssel (Einstellungen > KI).');
  const model = resolveModel('claude', searchModel || 'claude-sonnet-5-5');
  const { url, headers } = await claudeTarget(key);
  const messages = [{ role: 'user', content: prompt }];
  let container = null, useFallback = /^claude-(opus|sonnet|fable)/.test(model), last = null;
  for (let round = 0; round < 5; round++) {
    const body = { model, max_tokens: 8000, output_config: { effort: 'low' }, tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: maxSearches }], messages };
    if (container) body.container = container;
    let r = useFallback
      ? await post(url, { ...headers, 'anthropic-beta': 'server-side-fallback-2026-07-01' }, { ...body, fallbacks: 'default' })
      : await post(url, headers, body);
    if (useFallback && r.res.status === 400 && /fallback|anthropic-beta|beta/i.test(r.j.error?.message || '')) { useFallback = false; r = await post(url, headers, body); }
    const { res, j } = r;
    if (!res.ok) throw new Error(explainError(res.status, j.error?.message));
    if (j.stop_reason === 'refusal') throw new Error('Tomou hat die Suche abgelehnt. Bitte die Anfrage anders formulieren.');
    if (j.container?.id) container = j.container.id;
    last = j;
    if (j.stop_reason !== 'pause_turn') break;
    messages.push({ role: 'assistant', content: j.content });
  }
  return (last?.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
}

const STORE_SITES = { edeka: 'Edeka (edeka.de)', penny: 'Penny (penny.de)', netto: 'Netto Marken-Discount (netto-online.de)', aldi: 'Aldi Süd (aldi-sued.de, Wochenangebote)' };

/** Auftrag: aktuelle Prospekt-Angebote für die Einkaufsliste. */
export function offersPrompt({ items, stores, plz, today }) {
  return `Heute ist ${today}. Wir wohnen in Deutschland, Postleitzahl ${plz || 'unbekannt'}.
Suche im Netz die aktuellen Wochenangebote (Prospekt) dieser Läden: ${stores.map((s) => STORE_SITES[s] || s).join(', ')}.
Prüfe für jeden Artikel unserer Einkaufsliste, ob es dort gerade oder ab den nächsten Tagen ein Angebot gibt:
${items.map((i) => `- ${i.name}${i.pack ? ` (übliche Packung ${i.pack})` : ''}`).join('\n')}

Regeln:
- Nimm die offiziellen Angebotsseiten der Händler (z. B. aldi-sued.de/produkte/wochenangebote, penny.de/angebote, netto-online.de/angebote, edeka.de mit Marktsuche). Keine Prospekt-Portale wie kaufDA oder meinprospekt.
- Nur echte Angebote, die du auf der Seite des Händlers oder in seinem offiziellen Prospekt gefunden hast. Nichts schätzen, nichts erfinden.
- Angebote gelten oft nur regional. Bevorzuge Angebote für die Region der Postleitzahl.
- Kein Schweinefleisch.
- Antworte am Ende NUR mit JSON in genau diesem Format:
{"angebote": [{"artikel": "Nudeln", "laden": "penny", "produkt": "Barilla Spaghetti 500 g", "preis": 0.99, "menge": "500 g", "gueltig_von": "2026-12-07", "gueltig_bis": "2026-12-12", "quelle": "https://..."}], "hinweis": "kurzer Hinweis, z. B. was nicht gefunden wurde"}
- "artikel" ist genau der Name aus unserer Liste, "laden" ist edeka, penny, netto oder aldi, Datum als JJJJ-MM-TT.
- Wenn du für einen Artikel nichts findest, lass ihn einfach weg.`;
}

/** Auftrag: Bestpreis für ein beliebiges Produkt der Merkliste. */
export function watchPrompt({ name, target, plz, today }) {
  return `Heute ist ${today}. Wir kaufen in Deutschland${plz ? ` (Postleitzahl ${plz})` : ''}.
Suche im Netz den aktuell günstigsten Preis für dieses Produkt: "${name}"${target ? `. Unser Wunschpreis: ${target} €` : ''}.

Regeln:
- Nur offizielle, seriöse Händler: Hersteller-Shop, große Händler und Ketten (z. B. Amazon mit Verkauf durch Amazon, MediaMarkt, Saturn, Otto, Kaufland, Lidl, Aldi, Rewe, Edeka, Penny, Netto, dm, Rossmann, Tchibo) und deren aktuelle Prospekte. Keine Marktplatz-Händler, keine Gebrauchtware, keine Gutschein-Seiten.
- Preisvergleichsseiten (z. B. idealo, geizhals) darfst du zum Finden nutzen, verlinke aber den Händler.
- Gib an, ob es gerade ein Angebot ist und bis wann es gilt, sofern der Händler das nennt.
- Der Name wurde vielleicht schnell getippt oder diktiert: Korrigiere Rechtschreibfehler und Marken-Schreibweise (z. B. "Lavazza Kaffe" -> "Lavazza Kaffee") und gib den korrigierten Namen in "name_korrigiert" zurück.
- Ist der Name ungenau (z. B. nur Marke ohne Sorte oder Größe), such den günstigsten passenden Artikel und nenn in "varianten" bis zu 4 gängige, genaue Produkte (Marke, Sorte, Größe, z. B. "Lavazza Crema e Gusto gemahlen 250 g"), damit wir genauer wählen können. Ist der Name schon genau, ist "varianten" leer.
- Antworte am Ende NUR mit JSON in genau diesem Format:
{"name_korrigiert": "korrigierter Produktname", "varianten": ["genaues Produkt 1", "genaues Produkt 2"], "bester_preis": 4.99, "haendler": "Penny", "produkt": "genauer Produktname mit Größe", "url": "https://...", "im_angebot": true, "normalpreis": 6.99, "gueltig_bis": "2026-12-12", "versand": "Filiale oder Versandkosten", "weitere": [{"haendler": "Edeka", "preis": 5.49, "url": "https://..."}], "hinweis": "kurz"}
- Unbekanntes als null. Wenn du nichts Verlässliches findest: "bester_preis": null und ein Hinweis.`;
}

/** Kurzer Verbindungstest mit dem hinterlegten Schlüssel (ohne Foto). */
export async function testConnection({ provider, key, model }) {
  if (!key) throw new Error('Bitte zuerst einen API-Schlüssel eintragen.');
  if (provider === 'claude') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: resolveModel('claude', model), max_tokens: 1000, output_config: { effort: 'low' }, messages: [{ role: 'user', content: 'Antworte nur mit: OK' }] }),
    });
    const j = await res.json();
    if (!res.ok) throw new Error(explainError(res.status, j.error?.message));
    return true;
  }
  if (provider === 'gemini') {
    const m = model || PROVIDERS.gemini.defaultModel;
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ parts: [{ text: 'Antworte nur mit: OK' }] }] }),
    });
    const j = await res.json();
    if (!res.ok) throw new Error(explainError(res.status, j.error?.message));
    return true;
  }
  if (provider === 'openai') {
    const res = await fetch('https://api.openai.com/v1/models', { headers: { Authorization: `Bearer ${key}` } });
    const j = await res.json();
    if (!res.ok) throw new Error(explainError(res.status, j.error?.message));
    return true;
  }
  return true;
}

// ---------- Eigene Rezepte aus dem Vorrat (Claude schreibt sie) ----------
export function customRecipePrompt({ focus, pantry, catalog, people, dislikes, exclude = [], taste = '' }) {
  return `Wir sind eine Familie (${people}). Ziel: abnehmen, günstig, schnell. Kein Schweinefleisch. Fleisch nur mager (Hähnchenbrust, Pute, mageres Rind), nichts mit Knochen, Fett oder Sehnen. Wir mögen Soße, Salate, vegetarisch.
Das Kind (4 Jahre) ist wählerisch: mag Nudeln, Chicken Nuggets, Tomatensauce, Gemüsesuppe, Maultaschen. Gemüse nicht verstecken.${dislikes ? `\nMögen wir nicht: ${dislikes}.` : ''}${tasteLine(taste)}

Gerade neu im Vorrat, unbedingt verwenden: ${focus.join(', ')}
Weiterer Vorrat: ${pantry || '(fast leer)'}
${exclude.length ? `Diese Gerichte gibt es schon, bitte nicht wiederholen: ${exclude.join(', ')}\n` : ''}
Schreib 4 deutlich verschiedene, alltagstaugliche Hauptgerichte ${taste ? `(mindestens 3 davon aus unseren Lieblingsküchen, gern gemischt)` : 'aus verschiedenen Küchen (z. B. schwäbisch, italienisch, asiatisch, orientalisch, Salat, veganes Fast Food)'} (450–600 kcal pro Erwachsenen-Portion), die das Neue verwenden und möglichst viel aus dem Vorrat nehmen.
Zutaten NUR mit diesen Namen (genau so geschrieben), Menge pro Erwachsenen-Portion in der angegebenen Einheit:
${catalog}
Gewürze, Essig, Salz, Kräuter nicht als Zutat, sondern in den Schritten nennen.

Antworte nur mit JSON:
{"rezepte":[{"name":"…","emoji":"ein Emoji","kueche":["italienisch"],"kcal":520,"zeit_min":25,"kind":true,"vorkochen":false,"zutaten":[["Katalogname",150]],"schritte":["…","…"],"kind_tipp":"…"}]}
"kueche": 1–2 passende Werte aus: ${CUISINES.map((c) => c.id).join(', ')}.`;
}

/** Eine reine Text-Anfrage an Claude (eigener Schlüssel oder freigegebener Zugang). */
export async function askClaude({ provider, key }, prompt, { model = 'claude-sonnet-5-5', maxTokens = 6000 } = {}) {
  if (key ? provider !== 'claude' : !proxy) throw new Error('Das geht nur mit einem Claude-Schlüssel (Einstellungen > KI).');
  const m = resolveModel('claude', model);
  const { url, headers } = await claudeTarget(key);
  const body = { model: m, max_tokens: maxTokens, output_config: { effort: 'low' }, messages: [{ role: 'user', content: prompt }] };
  let r = await post(url, { ...headers, 'anthropic-beta': 'server-side-fallback-2026-07-01' }, { ...body, fallbacks: 'default' });
  if (r.res.status === 400 && /fallback|anthropic-beta|beta/i.test(r.j.error?.message || '')) r = await post(url, headers, body);
  const { res, j } = r;
  if (!res.ok) throw new Error(explainError(res.status, j.error?.message));
  if (j.stop_reason === 'refusal') throw new Error('Tomou hat die Anfrage abgelehnt.');
  return (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
}

// ---------- Chat: Fragen zu Vorrat, Einkauf, Plan und Rezepten ----------
export function chatSystem(context, catalog = '') {
  return `Du bist Tomou, der Assistent im Essensplaner einer Familie. Wenn jemand fragt, wie du heißt: Tomou. Antworte auf Deutsch, kurz und freundlich (meist 1–4 Sätze, Aufzählungen nur wenn nötig). Nutze NUR die Daten unten; wenn etwas nicht drinsteht, sag das ehrlich.
Familienregeln: kein Schweinefleisch, abnehmen, Fleisch nur mager, das Kind (4) ist wählerisch.
Richte Ideen und neue Rezepte nach den LIEBLINGSKÜCHEN der Familie (siehe Daten unten) aus, unabhängig vom Abnehmziel; leicht gekocht ist gut, aber der Geschmack soll zur Küche passen.
Preise in der App sind Schätzungen.

Wenn es passt, schlage am Ende bis zu 3 Aktionen vor, als letzte Zeile genau so:
AKTIONEN: [{"typ":"rezept","id":"rezept-id"},{"typ":"einplanen","id":"rezept-id","datum":"JJJJ-MM-TT","slot":"Mittag|Abend"},{"typ":"einkauf","name":"Katalogname","menge":1}]
Nur Rezept-IDs aus der Liste verwenden. Keine Aktionen erfinden, die nicht helfen.

Nennt jemand ein Gericht oder will Ideen, liefere SOFORT ein konkretes Rezept als Aktion, ohne Rückfrage: passt eines aus der Liste, nimm {"typ":"rezept","id":"…"} (die App zeigt dann Knöpfe zum Ansehen, Einplanen und „Fehlendes in den Einkaufskorb“, abgeglichen mit dem Vorrat). Nenne im Text kurz, was davon schon im Vorrat ist.
Fragt jemand nach einem Gericht, das es in der Rezeptliste nicht gibt (z. B. Flammkuchen), dann NICHT nachfragen und NICHT auf andere Gerichte ausweichen, sondern sofort selbst ein passendes, leichtes Familienrezept schreiben: im Text 1–2 Sätze dazu (was es ist, kcal, Zeit, was davon im Vorrat ist), und das Rezept als Aktion:
{"typ":"neues_rezept","rezept":{"name":"…","emoji":"🫓","kueche":["…"],"kcal":520,"zeit_min":25,"kind":true,"vorkochen":false,"zutaten":[["Katalogname",Menge pro Erwachsenen-Portion]],"schritte":["…"],"kind_tipp":"…"}}
Zutaten dabei NUR mit diesen Katalognamen (Einheit in Klammern), Gewürze, Salz, Kräuter nur in den Schritten nennen:
${catalog}

${context}`;
}

export async function chatClaude({ provider, key }, system, messages, { model = 'claude-sonnet-5-5' } = {}) {
  if (key ? provider !== 'claude' : !proxy) throw new Error('Der Chat braucht einen Claude-Zugang (Einstellungen > KI).');
  const m = resolveModel('claude', model);
  const { url, headers } = await claudeTarget(key);
  // Die Daten ändern sich zwischen zwei Fragen selten: zwischenspeichern spart Kosten
  const body = { model: m, max_tokens: 3000, output_config: { effort: 'low' }, system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }], messages };
  let r = await post(url, { ...headers, 'anthropic-beta': 'server-side-fallback-2026-07-01' }, { ...body, fallbacks: 'default' });
  if (r.res.status === 400 && /fallback|anthropic-beta|beta/i.test(r.j.error?.message || '')) r = await post(url, headers, body);
  const { res, j } = r;
  if (!res.ok) throw new Error(explainError(res.status, j.error?.message));
  if (j.stop_reason === 'refusal') throw new Error('Tomou möchte darauf nicht antworten.');
  return (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
}

// ---------- Kassenzettel lesen ----------
export const RECEIPT_PROMPT = `Das ist ein Kassenzettel aus einem deutschen Supermarkt. Lies alle gekauften Artikel.
Antworte nur mit JSON:
{"laden":"penny|edeka|netto|anderer","datum":"JJJJ-MM-TT","artikel":[{"bon":"Text wie auf dem Bon","name":"verständlicher deutscher Produktname, z. B. Gurke, Spätzle, Hummus, Champignons braun","menge":1,"einheit":"Stk|g|ml","preis_gesamt":0.66,"preis_stueck":0.66,"packung":"150 g","basis":true,"rabatt":0}]}
Regeln: Pfand, Tüten und Rabattzeilen weglassen (Rabatt vom Artikelpreis abziehen und den abgezogenen Betrag in "rabatt" eintragen, z. B. 0.50; auch "Sie sparen", Coupons, App-Preise und Aktionsrabatte; sonst 0). "2 x 0,66" heißt menge 2. Bei Gewichtsware (z. B. 0,512 kg) menge in g. "packung" = Größe einer Packung laut Bon, falls erkennbar (z. B. "150 g", "1 l"), sonst leer. "basis": true nur bei einer schlichten Grundzutat (Naturjoghurt, Gurke, Mehl, Hähnchenbrust); false bei einem bestimmten Fertig- oder Markenprodukt (z. B. Fruchtjoghurt "Joghurt mit der Ecke", Tiefkühlpizza, Snacks, Getränke) – dann "name" genau benennen, z. B. "Joghurt mit der Ecke", nicht nur "Joghurt". Gleiche Bonzeilen zusammenfassen und menge = Anzahl Packungen. Nichts erfinden; Unleserliches weglassen.`;

export const DRINKS_PROMPT = (today) => `Heute ist ${today}. Das ist ein Foto aus dem Prospekt oder vom Regal eines Getränkemarkts (z. B. Finkbeiner).
Lies alle Getränke mit Preis. Antworte nur mit JSON:
{"gueltig_von":"JJJJ-MM-TT oder null","gueltig_bis":"JJJJ-MM-TT oder null","getraenke":[{"produkt":"Marke und Sorte, z. B. Gerolsteiner Sprudel","gebinde":"12 x 0,7 l Glas","preis":5.99,"pfand":3.30,"angebot":true}]}
Regeln: Preis ohne Pfand. Pfand nur, wenn auf dem Bild steht, sonst null. "angebot" true, wenn es als Angebot/Aktion markiert ist. Gültigkeit nur, wenn auf dem Bild ein Zeitraum steht. Nichts erfinden, Unleserliches weglassen.`;

/** Ein Bild lesen und JSON zurückgeben (Kassenzettel, Getränke-Prospekt). */
export async function readImageJson(blob, { key }, prompt, listKey) {
  if (!key && !proxy) throw new Error('Das liest Tomou. Dafür braucht ihr einen Claude-Schlüssel (Einstellungen > KI) oder die Freigabe.');
  const data = await imageToBase64(blob, 1800);
  const { url, headers } = await claudeTarget(key);
  const body = { model: resolveModel('claude', 'claude-sonnet-5-5'), max_tokens: 4000, output_config: { effort: 'low' },
    messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } }, { type: 'text', text: prompt }] }] };
  const { res, j } = await post(url, headers, body);
  if (!res.ok) throw new Error(explainError(res.status, j.error?.message));
  if (j.stop_reason === 'refusal') throw new Error('Das Foto ließ sich nicht lesen. Bitte ein schärferes Foto versuchen.');
  return extractJson((j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join(''), listKey);
}

export async function readReceipt(blob, { provider, key }) {
  if (key ? provider !== 'claude' : !proxy) throw new Error('Den Kassenzettel liest Claude. Dafür braucht ihr einen Claude-Schlüssel (Einstellungen > KI) oder die Freigabe.');
  const data = await imageToBase64(blob, 1800);
  const { url, headers } = await claudeTarget(key);
  const body = { model: resolveModel('claude', 'claude-sonnet-5-5'), max_tokens: 4000, output_config: { effort: 'low' },
    messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } }, { type: 'text', text: RECEIPT_PROMPT }] }] };
  let r = await post(url, { ...headers, 'anthropic-beta': 'server-side-fallback-2026-07-01' }, { ...body, fallbacks: 'default' });
  if (r.res.status === 400 && /fallback|anthropic-beta|beta/i.test(r.j.error?.message || '')) r = await post(url, headers, body);
  const { res, j } = r;
  if (!res.ok) throw new Error(explainError(res.status, j.error?.message));
  if (j.stop_reason === 'refusal') throw new Error('Claude konnte den Bon nicht lesen. Bitte ein schärferes Foto versuchen.');
  return extractJson((j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join(''), 'artikel');
}

// ---------- Auswärts gegessen: Kalorien schätzen ----------
export function outsideMealPrompt(text, today) {
  return `Jemand hat auswärts gegessen (Restaurant, Imbiss, bei Freunden) und beschreibt es so:
"${text}"
Heute ist ${today}. Schätze realistisch die Nährwerte für EINE Person bei einer üblichen Restaurant-Portion in Deutschland (eher großzügig, mit Öl, Soße und Beilagen).
Erkenne Datum und Mahlzeit aus dem Text (z. B. "gestern Abend"). Fehlt beides, nimm heute und die passende Mahlzeit zur Uhrzeit.
Antworte nur mit JSON:
{"name":"kurzer Name des Gerichts","datum":"JJJJ-MM-TT","mahlzeit":"Frühstück|Mittag|Abend|Snack","kcal":0,"eiweiss_g":0,"kohlenhydrate_g":0,"fett_g":0,"teile":[["Bestandteil",kcal]],"hinweis":"ein kurzer Satz, z. B. was die meisten Kalorien bringt"}`;
}
