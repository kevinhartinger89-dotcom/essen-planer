// KI-Anbindung, austauschbar. Kein Anbieter ist Pflicht.
//  - "manual": Prompt kopieren -> in ChatGPT / Gemini / Claude / Copilot mit Foto einfügen -> Antwort zurück einfügen (kostenlos)
//  - "claude": Anthropic Claude API mit eigenem Schlüssel (kostenpflichtig, ca. 1–2 Cent pro Foto)
//  - "gemini": Google Gemini API mit eigenem Schlüssel (Gratis-Kontingent mit Limits)
//  - "openai": OpenAI API (ChatGPT) mit eigenem Schlüssel (kostenpflichtig, wenige Cent pro Foto)
// Der Schlüssel bleibt nur auf diesem Gerät (localStorage) und geht direkt an den Anbieter.
import { CATALOG } from './data.js';

export const PROVIDERS = {
  manual: { name: 'Jede KI per Kopieren (kostenlos)', needsKey: false },
  claude: { name: 'Claude (Anthropic, eigener API-Schlüssel)', needsKey: true, defaultModel: 'claude-opus-5-5', keyUrl: 'https://console.anthropic.com/settings/keys', cheapHint: 'Günstiger: claude-haiku-5-5' },
  gemini: { name: 'Google Gemini (eigener Schlüssel, Gratis-Kontingent)', needsKey: true, defaultModel: 'gemini-2.5-flash', keyUrl: 'https://aistudio.google.com/apikey' },
  openai: { name: 'OpenAI / ChatGPT (eigener Schlüssel, kostenpflichtig)', needsKey: true, defaultModel: 'gpt-4o-mini', keyUrl: 'https://platform.openai.com/api-keys' },
};

export function inventoryPrompt() {
  const names = CATALOG.map((p) => `${p.name} (${p.unit})`).join(', ');
  return `Du bist ein Küchen-Assistent. Auf dem Foto/den Fotos siehst du unseren Kühlschrank bzw. Vorrat.
Liste alle erkennbaren Lebensmittel mit geschätzter Menge auf.

Regeln:
- Antworte NUR mit JSON, ohne Erklärung, in genau diesem Format:
  [{"name": "Nudeln", "menge": 500, "einheit": "g"}, {"name": "Eier", "menge": 6, "einheit": "Stk"}]
- Einheiten nur: g, ml oder Stk.
- Verwende wenn möglich genau diese Namen: ${names}.
- Andere Lebensmittel mit einem kurzen deutschen Namen.
- Bei angebrochenen Packungen die Restmenge schätzen.
- Keine Getränke außer Milch, keine Gewürze.`;
}

export function recipePrompt({ pantryText, people, dislikes }) {
  return `Wir sind eine Familie (${people}). Ziel: abnehmen, günstig kochen. Kein Schweinefleisch. Wir mögen Hähnchen.
Das Kind (4 Jahre) isst nur Nudeln, Chicken Nuggets, Tomatensauce und Gemüsesuppe.${dislikes ? `\nMögen wir nicht: ${dislikes}.` : ''}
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
export async function analyzePhotos(blobs, { provider, key, model }) {
  if (!key) throw new Error('Kein API-Schlüssel hinterlegt (Einstellungen > KI).');
  const images = await Promise.all(blobs.map((b) => imageToBase64(b)));
  const prompt = inventoryPrompt();
  if (provider === 'claude') {
    const m = model || PROVIDERS.claude.defaultModel;
    const body = {
      model: m,
      max_tokens: 4000,
      output_config: { effort: 'low' }, // einfache Erkennungsaufgabe: wenig Denkaufwand = günstiger
      messages: [{ role: 'user', content: [
        ...images.map((data) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } })),
        { type: 'text', text: prompt },
      ] }],
    };
    const headers = {
      'content-type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      // Erlaubt den direkten Aufruf aus dem Browser. Der Schlüssel liegt nur auf diesem Gerät.
      'anthropic-dangerous-direct-browser-access': 'true',
    };
    if (/^claude-(opus|sonnet|fable)/.test(m)) {
      // Bei einer Sicherheits-Ablehnung automatisch auf ein passendes Modell ausweichen
      headers['anthropic-beta'] = 'server-side-fallback-2026-07-01';
      body.fallbacks = 'default';
    }
    const res = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers, body: JSON.stringify(body) });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error?.message || `Claude-Fehler ${res.status}`);
    if (j.stop_reason === 'refusal') throw new Error('Claude hat die Analyse dieses Fotos abgelehnt. Bitte ein anderes Foto versuchen.');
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
    if (!res.ok) throw new Error(j.error?.message || `Gemini-Fehler ${res.status}`);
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
    if (!res.ok) throw new Error(j.error?.message || `OpenAI-Fehler ${res.status}`);
    return j.choices?.[0]?.message?.content || '';
  }
  throw new Error('Für diesen Weg bitte „Prompt kopieren“ nutzen.');
}

/** Kurzer Verbindungstest mit dem hinterlegten Schlüssel (ohne Foto). */
export async function testConnection({ provider, key, model }) {
  if (!key) throw new Error('Bitte zuerst einen API-Schlüssel eintragen.');
  if (provider === 'claude') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: model || PROVIDERS.claude.defaultModel, max_tokens: 1000, output_config: { effort: 'low' }, messages: [{ role: 'user', content: 'Antworte nur mit: OK' }] }),
    });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error?.message || `Fehler ${res.status}`);
    return true;
  }
  if (provider === 'gemini') {
    const m = model || PROVIDERS.gemini.defaultModel;
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ parts: [{ text: 'Antworte nur mit: OK' }] }] }),
    });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error?.message || `Fehler ${res.status}`);
    return true;
  }
  if (provider === 'openai') {
    const res = await fetch('https://api.openai.com/v1/models', { headers: { Authorization: `Bearer ${key}` } });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error?.message || `Fehler ${res.status}`);
    return true;
  }
  return true;
}
