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
    servings: 2.5, // 2 Erwachsene + 1 Kind ≈ 2,5 Portionen
    dislikes: '',
  },
  activeMember: 'p1',
  pantry: [],
  shopping: [],
  plan: [], // { id, date, slot: 'Mittag'|'Abend'|'Frühstück', recipeId, servings, cooked }
  history: [], // { date, recipeId }
  favorites: [],
  settings: { shopDays: 2, favorite: 'penny', stores: ['edeka', 'penny', 'netto'], priceOverrides: {}, ai: { enabled: false, provider: 'claude', key: '', model: '' } },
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
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction('photos', mode);
    const out = fn(t.objectStore('photos'));
    t.oncomplete = () => res(out?.result ?? out);
    t.onerror = () => rej(t.error);
  });
}
export const photos = {
  // { id, blob, created, kind: 'vorrat'|'rezept', recipeId?, analyzed? }
  put: (p) => tx('readwrite', (s) => s.put(p)),
  del: (id) => tx('readwrite', (s) => s.delete(id)),
  all: async () => {
    const d = await db();
    return new Promise((res, rej) => {
      const r = d.transaction('photos').objectStore('photos').getAll();
      r.onsuccess = () => res(r.result.sort((a, b) => b.created - a.created));
      r.onerror = () => rej(r.error);
    });
  },
};

/** Verkleinert ein Foto vor dem Speichern (spart Platz). */
export async function shrink(file, max = 1600) {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
  } catch {
    return file;
  }
}

// ---------- Rezeptbilder (TheMealDB, kostenlos, nur Inspiration) ----------
const IMG_KEY = 'essen-planer-img-cache';
const imgCache = (() => { try { return JSON.parse(localStorage.getItem(IMG_KEY)) || {}; } catch { return {}; } })();

export async function recipeImage(recipe) {
  if (recipe.id in imgCache) return imgCache[recipe.id];
  const hash = [...recipe.id].reduce((a, c) => a + c.charCodeAt(0), 0);
  let url = null;
  try {
    const r = await fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(recipe.img)}`);
    const j = await r.json();
    if (j.meals?.length) url = j.meals[hash % j.meals.length].strMealThumb;
    if (!url && recipe.imgFallback) {
      const r2 = await fetch(`https://www.themealdb.com/api/json/v1/1/filter.php?i=${encodeURIComponent(recipe.imgFallback)}`);
      const j2 = await r2.json();
      if (j2.meals?.length) url = j2.meals[hash % j2.meals.length].strMealThumb;
    }
  } catch {
    return null; // offline: nicht cachen, später erneut versuchen
  }
  imgCache[recipe.id] = url;
  localStorage.setItem(IMG_KEY, JSON.stringify(imgCache));
  return url;
}
