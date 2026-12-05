// Reine Logik ohne DOM: Vorrat, Rezepte, Einkaufsliste, Preise, Coach.
// Läuft im Browser und in Node (Tests: `node --test tests/`).
import { CATALOG, RECIPES, KCAL_PER_PIECE, STORES } from './data.js';

export const STORE_KEYS = Object.keys(STORES);

const norm = (s) => String(s || '').toLowerCase().normalize('NFC').replace(/\(.*?\)/g, '').replace(/[^a-zäöüß0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

/** Findet den Katalog-Artikel zu einem frei geschriebenen Namen (oder null). */
export function findProduct(name) {
  const n = norm(name);
  if (!n) return null;
  let hit = CATALOG.find((p) => norm(p.name) === n || (p.alias || []).some((a) => norm(a) === n));
  if (hit) return hit;
  // Plural/Teilwort: "Tomaten passiert", "Eier Bio", "Karotte"
  hit = CATALOG.find((p) => [p.name, ...(p.alias || [])].some((a) => { const x = norm(a); return x.length > 3 && (n.includes(x) || x.includes(n)); }));
  return hit || null;
}

export const productOf = (name) => CATALOG.find((p) => p.name === name) || null;

/** Menge in Basiseinheit des Produkts umrechnen (kg→g, l→ml). */
export function toBase(qty, unit, product) {
  const u = norm(unit);
  let q = Number(String(qty).replace(',', '.')) || 0;
  if (u === 'kg') q *= 1000;
  if (u === 'l' || u === 'liter') q *= 1000;
  if (product && product.unit === 'Stk' && (u === 'g' || u === 'ml')) return q; // unklar: so übernehmen
  return q;
}

export function unitOf(name) {
  const p = productOf(name);
  return p ? p.unit : 'Stk';
}

export function fmtQty(q, unit) {
  if (unit === 'g' && q >= 1000) return `${round1(q / 1000)} kg`;
  if (unit === 'ml' && q >= 1000) return `${round1(q / 1000)} l`;
  if (unit === 'Stk') return `${round1(q)} Stk`;
  return `${Math.round(q)} ${unit}`;
}
const round1 = (x) => Math.round(x * 10) / 10;

/**
 * Text-Liste parsen, z. B. von einer KI oder getippt:
 *   "Nudeln 500 g", "Eier: 6", "- Hähnchenbrust, 1 kg", "Milch; 1; l"
 * oder JSON: [{"name":"Nudeln","menge":500,"einheit":"g"}]
 */
export function parseInventoryText(text) {
  const t = String(text || '').trim();
  if (!t) return [];
  const json = tryJson(t);
  if (json) {
    const arr = Array.isArray(json) ? json : json.items || json.vorrat || json.lebensmittel || [];
    return arr.map((o) => normalizeItem(o.name || o.produkt || o.artikel, o.menge ?? o.qty ?? o.quantity ?? o.anzahl, o.einheit || o.unit)).filter(Boolean);
  }
  return t.split(/\r?\n/).map((line) => {
    const l = line.replace(/^[\s\-*•·\d]+[.)]\s+/, '').replace(/^[\s\-*•·]+/, '').trim();
    if (!l || /^(name|produkt|artikel)\b/i.test(l)) return null;
    const m = l.match(/^(.*?)[\s:;,|\-–]+(?:ca\.?\s*|~\s*)?(\d+(?:[.,]\d+)?)\s*(kg|g|gramm|ml|l|liter|stk\.?|stück|st\.?|x|packungen?|pck\.?|dosen?|flaschen?)?\.?\s*$/i);
    if (m) return normalizeItem(m[1], m[2], m[3]);
    const m2 = l.match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l|stk\.?|stück|x)?\s+(.+)$/i);
    if (m2) return normalizeItem(m2[3], m2[1], m2[2]);
    return normalizeItem(l, null, null);
  }).filter(Boolean);
}

function tryJson(t) {
  const start = t.search(/[[{]/);
  if (start < 0) return null;
  try { return JSON.parse(t.slice(start, t.lastIndexOf(t[start] === '[' ? ']' : '}') + 1)); } catch { return null; }
}

function normalizeItem(rawName, rawQty, rawUnit) {
  const name = String(rawName || '').replace(/[:;,|]+$/, '').trim();
  if (!name) return null;
  const p = findProduct(name);
  let unit = norm(rawUnit || '');
  const packWords = /^(x|packung|packungen|pck|dose|dosen|flasche|flaschen)$/;
  let qty;
  if (rawQty == null || rawQty === '') {
    qty = p ? p.pack : 1; // unbekannte Menge: eine Packung annehmen
  } else if (p && packWords.test(unit)) {
    qty = Number(String(rawQty).replace(',', '.')) * p.pack;
  } else if (p && (unit === '' || /^(stk|stück|st)$/.test(unit)) && p.unit !== 'Stk') {
    // "Nudeln 2" -> 2 Packungen, "Nudeln 500" -> 500 g
    const n = Number(String(rawQty).replace(',', '.'));
    qty = n <= 10 ? n * p.pack : n;
  } else {
    qty = toBase(rawQty, unit, p);
  }
  return { name: p ? p.name : capitalize(name), qty: Math.max(0, qty), unit: p ? p.unit : (unit.startsWith('g') ? 'g' : unit.startsWith('m') ? 'ml' : 'Stk'), known: !!p };
}
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------- Vorrat ----------
export function pantryQty(pantry, name) {
  return pantry.filter((i) => i.name === name).reduce((s, i) => s + i.qty, 0);
}

export function addToPantry(pantry, items, mode = 'add') {
  const out = mode === 'replace' ? [] : pantry.map((i) => ({ ...i }));
  for (const it of items) {
    const ex = out.find((i) => i.name === it.name);
    if (ex) ex.qty += it.qty; else out.push({ id: uid(), name: it.name, qty: it.qty, unit: it.unit || unitOf(it.name), added: Date.now() });
  }
  return out;
}

// ---------- Rezepte ----------
export const recipeById = (id) => RECIPES.find((r) => r.id === id);

/** Benötigte Menge; Stück-Artikel (Eier, Paprika …) auf ganze Stück aufrunden. */
export function needQty(name, q, servings) {
  const n = q * servings;
  return unitOf(name) === 'Stk' ? Math.ceil(n - 1e-9) : n;
}

/** Wie gut passt ein Rezept zum Vorrat? 0..1 (Anteil der Zutaten, die ausreichend da sind). */
export function recipeMatch(recipe, pantry, servings) {
  const res = recipe.ing.map(([name, q]) => {
    const need = needQty(name, q, servings);
    const have = pantryQty(pantry, name);
    return { name, need, have, ok: have >= need - 1e-9, partial: have > 0 && have < need };
  });
  const score = res.reduce((s, r) => s + (r.ok ? 1 : r.partial ? r.have / r.need * 0.7 : 0), 0) / res.length;
  return { score, missing: res.filter((r) => !r.ok), items: res };
}

export function rankRecipes(pantry, servings, { meal, kidOnly, recent = [] } = {}) {
  return RECIPES
    .filter((r) => (!meal || r.meal === meal || (meal === 'Hauptgericht' && r.meal === 'Suppe')) && (!kidOnly || r.kid))
    .map((r) => {
      const m = recipeMatch(r, pantry, servings);
      const penalty = recent.includes(r.id) ? 0.35 : 0;
      return { recipe: r, ...m, rank: m.score - penalty + (r.kid ? 0.05 : 0) + (r.fav ? 0.06 : 0) - r.kcal / 20000 };
    })
    .sort((a, b) => b.rank - a.rank);
}

/** Rezept gekocht: Zutaten abziehen. Liefert neuen Vorrat und Artikel, die leer/knapp wurden. */
export function consumeRecipe(pantry, recipe, servings) {
  let out = pantry.map((i) => ({ ...i }));
  const emptied = [];
  for (const [name, q] of recipe.ing) {
    let need = needQty(name, q, servings);
    for (const item of out.filter((i) => i.name === name)) {
      const take = Math.min(item.qty, need);
      item.qty -= take; need -= take;
    }
    const left = pantryQty(out, name);
    const p = productOf(name);
    const low = p ? left < p.pack * 0.15 : left <= 0;
    if (low) emptied.push({ name, qty: p ? p.pack : 1 });
  }
  out = out.filter((i) => i.qty > 0.0001);
  return { pantry: out, emptied };
}

export function recipeKcal(recipe) {
  return recipe.kcal;
}

/** Bedarf für geplante (noch nicht gekochte) Rezepte minus Vorrat. */
export function missingForPlan(plan, pantry) {
  const need = {};
  for (const e of plan.filter((x) => !x.cooked)) {
    const r = recipeById(e.recipeId);
    if (!r) continue;
    for (const [name, q] of r.ing) need[name] = (need[name] || 0) + needQty(name, q, e.servings);
  }
  return Object.entries(need)
    .map(([name, q]) => ({ name, qty: q - pantryQty(pantry, name) }))
    .filter((x) => x.qty > 0.0001);
}

// ---------- Einkaufsliste & Preise ----------
export function packsFor(name, qty) {
  const p = productOf(name);
  return p ? Math.max(1, Math.ceil(qty / p.pack - 1e-9)) : 1;
}

export function mergeShopping(list, items, source = '') {
  const out = list.map((i) => ({ ...i }));
  for (const it of items) {
    const ex = out.find((i) => i.name === it.name && !i.checked);
    if (ex) ex.qty = source === 'sum' ? ex.qty + it.qty : Math.max(ex.qty, it.qty);
    else out.push({ id: uid(), name: it.name, qty: it.qty, unit: it.unit || unitOf(it.name), checked: false, source });
  }
  return out;
}

export function priceFor(name, store, qty, overrides = {}) {
  const p = productOf(name);
  if (!p) return null;
  const idx = STORE_KEYS.indexOf(store);
  const per = overrides[name]?.[store] ?? p.p[idx];
  return per * packsFor(name, qty);
}

/** Je Artikel günstigsten Laden wählen; bei Gleichstand den Lieblingsladen. */
export function cheapestPlan(list, { favorite = 'penny', overrides = {}, enabled = STORE_KEYS } = {}) {
  const stores = enabled.length ? enabled : STORE_KEYS;
  const byStore = Object.fromEntries(stores.map((s) => [s, { items: [], total: 0 }]));
  const unknown = [];
  let total = 0, worst = 0;
  for (const it of list.filter((i) => !i.checked)) {
    const prices = stores.map((s) => [s, priceFor(it.name, s, it.qty, overrides)]);
    if (prices.some(([, v]) => v == null)) { unknown.push(it); continue; }
    const min = Math.min(...prices.map(([, v]) => v));
    const cands = prices.filter(([, v]) => Math.abs(v - min) < 0.005).map(([s]) => s);
    const store = cands.includes(favorite) ? favorite : cands[0];
    byStore[store].items.push({ ...it, price: min, packs: packsFor(it.name, it.qty) });
    byStore[store].total += min;
    total += min;
    worst += Math.max(...prices.map(([, v]) => v));
  }
  // Single-Store-Summen zum Vergleich ("alles bei X")
  const single = Object.fromEntries(stores.map((s) => [s, list.filter((i) => !i.checked && productOf(i.name)).reduce((a, i) => a + priceFor(i.name, s, i.qty, overrides), 0)]));
  return { byStore, unknown, total, saving: worst - total, single };
}

// ---------- Coach ----------
/** Grundumsatz (Mifflin-St Jeor) × Aktivität, minus 500 kcal Defizit (ca. 0,5 kg/Woche). */
export function calorieTarget({ sex, age, height, weight, activity = 1.4 }) {
  if (!age || !height || !weight) return null;
  const bmr = 10 * weight + 6.25 * height - 5 * age + (sex === 'm' ? 5 : -161);
  const tdee = bmr * activity;
  const target = Math.max(sex === 'm' ? 1500 : 1200, Math.round((tdee - 500) / 50) * 50);
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), target };
}

export function bmi(weight, height) {
  if (!weight || !height) return null;
  return Math.round((weight / ((height / 100) ** 2)) * 10) / 10;
}

export function goalProgress(start, current, goal) {
  if (!start || !current || !goal || start === goal) return 0;
  return Math.min(1, Math.max(0, (start - current) / (start - goal)));
}

/** Wochen bis zum Ziel bei 0,5 kg/Woche. */
export function weeksToGoal(current, goal) {
  if (!current || !goal || current <= goal) return 0;
  return Math.ceil((current - goal) / 0.5);
}

// ---------- Hilfen ----------
export function uid() {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}

export function isoDate(d = new Date()) {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
}

export function weekDates(offset = 0, from = new Date()) {
  const d = new Date(from);
  const day = (d.getDay() + 6) % 7; // Montag = 0
  d.setDate(d.getDate() - day + offset * 7);
  return Array.from({ length: 7 }, (_, i) => { const x = new Date(d); x.setDate(d.getDate() + i); return isoDate(x); });
}

export { KCAL_PER_PIECE };
