// Speicherung: Zustand in localStorage, Fotos in IndexedDB. Alles bleibt auf dem Gerät.
const KEY = 'essen-planer-v1';

export const defaultState = () => ({
  version: 1,
  family: {
    members: [
      { id: 'p1', name: 'Ich', sex: 'm', age: null, height: null, weight: null, goal: null, start: null, activity: 1.4, log: [] },
      { id: 'p2', name: 'Partnerin', sex: 'w', age: null, height: null, weight: null, goal: null, start: null, activity: 1.4, log: [] },
    ],
    kidName: 'Kind',
    kids: [], // Kinder-Modus: { id, name, emoji }
    servings: 2.5, // 2 Erwachsene + 1 Kind ≈ 2,5 Portionen
    dislikes: '',
    cuisines: null, // Lieblingsküchen (IDs aus CUISINES); null = noch nie gefragt
    cuisineNote: '', // eigene Worte, z. B. "Omas Rouladen, griechisch"
  },
  activeMember: 'p1',
  pantry: [],
  shopping: [],
  plan: [], // { id, date, slot: 'Mittag'|'Abend'|'Frühstück', recipeId, servings, cooked }
  history: [], // { date, recipeId }
  favorites: [],
  favBy: {}, // eigene Favoriten je Person: { [personKey]: { name, ids: [] } }
  avoid: [],
  saveLog: [], // Sparbericht: { id, kind: 'rescue'|'waste', date, name, qty, unit, eur, recipeId? }
  swipes: [], // Wischen: { id, yes, at } – daraus lernt die App euren Geschmack
  priceLog: [], // Preisverlauf: { name, store, price (je Packung), date, src: 'bon'|'hand' }
  offers: { checked: 0, plz: '', hint: '', items: [] }, // gefundene Prospekt-Angebote (mit Quelle und Gültigkeit)
  watch: [], // Merkliste: { id, name, target, checked, result }
  settings: { shopDays: 2, favorite: 'penny', stores: ['edeka', 'penny', 'netto', 'aldi'], priceOverrides: {}, plz: '', searchModel: 'claude-sonnet-5-5', clever: true, cheatDay: '', ai: { enabled: false, provider: 'claude', key: '', model: '' } },
  onboarded: false,
});

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    return deepMerge(defaultState(), JSON.parse(raw));
  } catch {
    return defaultState();
  }
}

export function save(state) {
  localStorage.setItem(KEY, JSON.stringify(state));
}

/** Export ohne API-Schlüssel (für Partnerin / Backup / andere KI). */
export function exportState(state) {
  const copy = JSON.parse(JSON.stringify(state));
  copy.settings.ai.key = '';
  copy.exportedAt = new Date().toISOString();
  return JSON.stringify(copy, null, 2);
}

export function importState(text, current) {
  const data = JSON.parse(text);
  if (!data || typeof data !== 'object' || !Array.isArray(data.pantry)) throw new Error('Keine gültige Essensplaner-Datei.');
  const merged = deepMerge(defaultState(), data);
  merged.settings.ai.key = current.settings.ai.key; // eigenen Schlüssel behalten
  merged.activeMember = current.activeMember;
  return merged;
}

function deepMerge(base, over) {
  if (Array.isArray(base) || Array.isArray(over)) return over ?? base;
  if (typeof base !== 'object' || base === null) return over ?? base;
  const out = { ...base };
  for (const k of Object.keys(over || {})) out[k] = k in base ? deepMerge(base[k], over[k]) : over[k];
  return out;
}

// ---------- Fotos (IndexedDB) ----------
let dbp;
function db() {
  dbp ||= new Promise((res, rej) => {
    const r = indexedDB.open('essen-planer-fotos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
    r.onsuccess = () => { const d = r.result; d.onclose = () => { dbp = null; }; d.onversionchange = () => { d.close(); dbp = null; }; res(d); };
    r.onerror = () => { dbp = null; rej(r.error || new Error('Fotospeicher nicht verfügbar')); };
  });
  return dbp;
}
// iPhone: Nach dem Wechsel in die Kamera schließt Safari die Datenbank manchmal still.
// Dann einmal frisch öffnen und es nochmal versuchen, statt mit „Fehler: unbekannt“ abzubrechen.
async function tx(mode, fn, retry = true) {
  try {
    const d = await db();
    return await new Promise((res, rej) => {
      const t = d.transaction('photos', mode);
      const out = fn(t.objectStore('photos'));
      t.oncomplete = () => res(out?.result ?? out);
      t.onerror = () => rej(t.error || new Error('Fotospeicher-Fehler'));
      t.onabort = () => rej(t.error || new Error('Fotospeicher-Fehler'));
    });
  } catch (e) {
    dbp = null;
    if (retry) return tx(mode, fn, false);
    throw new Error('Das Foto konnte auf diesem Gerät nicht gespeichert werden. Ist der Speicher voll oder privates Surfen an?');
  }
}
// Safari speichert Blobs in IndexedDB nicht immer zuverlässig: deshalb als Bytes ablegen und beim Lesen zurückwandeln.
const pack = async (p) => (p.blob instanceof Blob ? { ...p, blob: undefined, bytes: await p.blob.arrayBuffer(), type: p.blob.type || 'image/jpeg' } : p);
const unpack = (p) => (p.bytes ? { ...p, blob: new Blob([p.bytes], { type: p.type || 'image/jpeg' }), bytes: undefined } : p);
export const photos = {
  // { id, blob, created, kind: 'vorrat'|'rezept', recipeId?, analyzed? }
  put: async (p) => { const v = await pack(p); return tx('readwrite', (s) => s.put(v)); },
  del: (id) => tx('readwrite', (s) => s.delete(id)),
  all: async () => {
    const r = await tx('readonly', (s) => s.getAll());
    return (r || []).map(unpack).sort((a, b) => b.created - a.created);
  },
};

export async function shrink(file, max = 1600) {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const out = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
    return out || file; // iPhone liefert bei sehr großen Bildern manchmal nichts
  } catch {
    return file;
  }
}

// ---------- Rezeptbilder ----------
// Jedes Rezept hat ein fest zugeordnetes Bild (recipe.photo). Keine automatische Suche mehr.
export function recipeImage(recipe) {
  return recipe.photo || null;
}
