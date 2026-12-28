// Reine Logik ohne DOM: Vorrat, Rezepte, Einkaufsliste, Preise, Coach.
// Läuft im Browser und in Node (Tests: `node --test tests/`).
import { CATALOG, RECIPES, KCAL_PER_PIECE, PIECE_GRAMS, PROTEIN, MEAT, ANIMAL, STORES, SEASON, CUISINES, RECIPE_CUISINE } from './data.js';

export const STORE_KEYS = Object.keys(STORES);

const norm = (s) => String(s || '').toLowerCase().normalize('NFC').replace(/\(.*?\)/g, '').replace(/[^a-zäöüß0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

/** Einzahl/Mehrzahl angleichen: "Karotte" und "Karotten" werden gleich behandelt. */
const stemWord = (w) => (w.length > 4 ? w.replace(/(en|n|e|s)$/, '') : w);
const stemPhrase = (x) => x.split(' ').map(stemWord).join(' ');
const KEYS = new Map();
const keysOf = (p) => { if (!KEYS.has(p)) KEYS.set(p, [p.name, ...(p.alias || []), ...(p.variants || [])].map(norm).filter(Boolean)); return KEYS.get(p); };

/**
 * Findet den Katalog-Artikel zu einem frei geschriebenen Namen (oder null).
 * Bewusst streng: "Gewürzgurken" ist keine Gurke, "Mehl" kein Paniermehl, "Frischkäse" kein Reibekäse.
 * Treffer gibt es nur bei gleichem Namen (auch Einzahl/Mehrzahl) oder wenn der Katalogname als ganzes Wort vorkommt ("Nudeln Penne", "Bio Karotten").
 */
export function findProduct(name) {
  const n = norm(name);
  if (!n) return null;
  let hit = CATALOG.find((p) => keysOf(p).includes(n));
  if (hit) return hit;
  const sn = stemPhrase(n);
  hit = CATALOG.find((p) => keysOf(p).some((k) => stemPhrase(k) === sn));
  if (hit) return hit;
  const words = sn.split(' ');
  let best = null, bestLen = 0;
  for (const p of CATALOG) {
    for (const k of keysOf(p)) {
      if (k.length < 4 || k.length <= bestLen) continue;
      if (stemPhrase(k).split(' ').every((w) => words.includes(w))) { best = p; bestLen = k.length; }
    }
  }
  return best;
}

// Sorten (Feldsalat, Rucola, Spaghetti …) behalten ihren Namen, gelten für Rezepte aber als ihr Katalog-Artikel.
export const productOf = (name) => CATALOG.find((p) => p.name === name) || CATALOG.find((p) => p.variants?.includes(name)) || null;
/** Katalog-Artikel, für den ein Vorratsname in Rezepten zählt ("Feldsalat" -> "Blattsalat"). */
export const kindOf = (name) => productOf(name)?.name || name;

/** Name, unter dem ein frei geschriebener Artikel gespeichert wird: Sorte bleibt Sorte, sonst Katalogname. */
export function canonicalName(raw) {
  const clean = String(raw || '').replace(/[:;,|]+$/, '').trim();
  const p = findProduct(clean);
  if (!p) return clean;
  const n = stemPhrase(norm(clean)), words = n.split(' ');
  const v = (p.variants || []).find((x) => { const k = stemPhrase(norm(x)); return k === n || k.split(' ').every((w) => words.includes(w)); });
  return v || p.name;
}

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
  try { return JSON.parse(t.slice(start, t.lastIndexOf(t[start] === '[' ? ']' : '}') + 1)); } catch { /* evtl. abgeschnitten */ }
  // Abgeschnittene oder kommentierte Antwort: alle vollständigen Einträge retten
  const objs = (t.match(/\{[^{}]*\}/g) || []).map((o) => { try { return JSON.parse(o); } catch { return null; } }).filter((o) => o && (o.name || o.produkt || o.artikel));
  return objs.length ? objs : null;
}

// Gewicht je Stück für Obst und Gemüse, das in Gramm geführt wird ("drei Tomaten", "eine Zwiebel")
const COUNT_GRAMS = { Tomaten: 100, Zwiebeln: 100, Karotten: 80, Kartoffeln: 150, 'Äpfel': 150, Zucchini: 250, Bananen: 120, Brokkoli: 400, Champignons: 20, Knoblauch: 50, Zitronen: 100, Avocado: 200 };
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
    // "Nudeln 2" -> 2 Packungen, "Nudeln 500" -> 500 g, "drei Tomaten" -> 3 Stück à ~100 g
    const n = Number(String(rawQty).replace(',', '.'));
    qty = n <= 10 ? n * (COUNT_GRAMS[p.name] || p.pack) : n;
  } else if (p && p.unit === 'Stk' && /^(g|gr|gramm|kg|kilo|ml|l|liter)$/.test(unit)) {
    // Gewicht bei Stück-Artikeln ("Gurke 300 g"): in Stück umrechnen statt 300 Stück einzutragen
    qty = Math.max(1, Math.round(toBase(rawQty, unit, p) / (PIECE_GRAMS[p.name] || Infinity)));
  } else {
    qty = toBase(rawQty, unit, p);
    // Unplausibel viele Stück: das war ziemlich sicher eine Gramm-Angabe
    if (p && p.unit === 'Stk' && qty > 60) qty = Math.max(1, Math.round(qty / (PIECE_GRAMS[p.name] || Infinity)));
  }
  return { name: p ? canonicalName(name) : capitalize(name), qty: Math.max(0, qty), unit: p ? p.unit : (unit.startsWith('g') ? 'g' : unit.startsWith('m') ? 'ml' : 'Stk'), known: !!p };
}
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------- Spracheingabe ----------
const NUM_WORDS = {
  ein: 1, eine: 1, einen: 1, einem: 1, einer: 1, eins: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10,
  elf: 11, zwölf: 12, fünfzehn: 15, zwanzig: 20, dreißig: 30, fünfzig: 50, hundert: 100, anderthalb: 1.5, eineinhalb: 1.5, zweieinhalb: 2.5, dutzend: 12,
};
const HALF = /^(halb|halbe|halber|halbes|halben)$/;
const UNIT_WORDS = {
  g: 'g', gr: 'g', gramm: 'g', kg: 'kg', kilo: 'kg', kilogramm: 'kg', pfund: 'pfund', ml: 'ml', milliliter: 'ml', l: 'l', liter: 'l',
  stk: 'stk', stück: 'stk', stücke: 'stk',
  packung: 'packung', packungen: 'packung', päckchen: 'packung', pack: 'packung', paket: 'packung', pakete: 'packung', dose: 'packung', dosen: 'packung',
  flasche: 'packung', flaschen: 'packung', becher: 'packung', glas: 'packung', gläser: 'packung', tüte: 'packung', tüten: 'packung', beutel: 'packung',
  netz: 'packung', schale: 'packung', schalen: 'packung', bund: 'packung', kopf: 'packung', tafel: 'packung', tafeln: 'packung', karton: 'packung',
};
const FILLER = new Set(('ich wir habe haben hab hätte hätten da ist sind noch auch es gibt im in der die das den dem des kühlschrank vorratsschrank gefrierfach gefrierschrank ' +
  'tiefkühler tiefkühlfach keller schrank vorrat regal außerdem dann ungefähr circa ca etwa so ähm äh also vom von an zu hause zuhause daheim liegen liegt steht stehen drin ' +
  'übrig bisschen etwas wenig ne nen mal bitte genau okay ok ja und sowie plus dazu weiter weitere weiteres angebrochen angebrochene angebrochenen offen offene offenen fast').split(' '));

function exactProduct(name) {
  const n = norm(name);
  return n ? CATALOG.find((p) => norm(p.name) === n || (p.alias || []).some((a) => norm(a) === n)) || null : null;
}

/**
 * Frei gesprochenen Text in Vorrats-Einträge umwandeln, z. B.
 *   "Ich habe 500 Gramm Nudeln, sechs Eier, zwei Packungen Reis und Milch"
 * Funktioniert auch ohne Kommas (Diktat liefert oft keine) und mit Mengen hinter dem Namen ("Nudeln 500 Gramm").
 */
export function parseSpokenInventory(text) {
  const raw = String(text || '').replace(/(\d)[.,](\d)/g, '$1§$2').replace(/(\d)\s*(?=[a-zäöüA-ZÄÖÜ])/g, '$1 ');
  if (!raw.trim()) return [];
  const hasCaps = /[a-zäöüß]/.test(raw) && /(^|\s)[A-ZÄÖÜ]/.test(raw.slice(1));
  const toks = raw.replace(/[,;.!?\n:]+/g, ' | ').replace(/\s+(und|sowie|plus|außerdem|dann)\s+/gi, ' | ').split(/\s+/).filter(Boolean);
  const numOf = (t) => {
    const l = t.toLowerCase();
    if (/^\d+(§\d+)?$/.test(l)) return Number(l.replace('§', '.'));
    return Object.prototype.hasOwnProperty.call(NUM_WORDS, l) ? NUM_WORDS[l] : null;
  };
  const unitOfTok = (t) => UNIT_WORDS[t.toLowerCase().replace(/\.$/, '')] || null;
  const items = [];
  let cur = { qty: null, unit: null, words: [] };
  const emit = (words, qty, unit) => {
    if (unit === 'pfund') { qty = (qty ?? 1) * 500; unit = 'g'; }
    const it = normalizeItem(words.join(' '), qty, unit);
    if (it) items.push(it);
  };
  const flush = () => {
    const w = cur.words;
    if (w.length && exactProduct(w.join(' '))) emit(w, cur.qty, cur.unit);
    else if (w.length) {
      // Mehrere Lebensmittel ohne Trennwort ("butter passierte tomaten"): an bekannten Namen auftrennen
      const parts = [];
      let pending = [];
      for (let a = 0; a < w.length;) {
        let hit = 0;
        for (let b = w.length; b > a; b--) if (exactProduct(w.slice(a, b).join(' '))) { hit = b; break; }
        if (hit) {
          // Beschreibende Wörter davor ("griechischer Joghurt") gehören zum Lebensmittel, eigene Hauptwörter nicht
          if (pending.length && !(hasCaps && pending.every((x) => /^[a-zäöüß]/.test(x)))) parts.push(pending);
          pending = [];
          parts.push(w.slice(a, hit));
          a = hit;
        } else { pending.push(w[a]); a++; }
      }
      if (pending.length) { if (parts.length && hasCaps && pending.every((x) => /^[a-zäöüß]/.test(x))) parts[parts.length - 1].push(...pending); else parts.push(pending); }
      parts.forEach((words, k) => emit(words, k === 0 ? cur.qty : null, k === 0 ? cur.unit : null));
    }
    cur = { qty: null, unit: null, words: [] };
  };
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i], l = t.toLowerCase();
    if (t === '|') { flush(); continue; }
    if (HALF.test(l) && !cur.words.length) { cur.qty = cur.qty == null || cur.qty === 1 ? 0.5 : cur.qty + 0.5; continue; }
    const n = numOf(t);
    if (n != null) {
      if (cur.words.length) {
        // "Nudeln 500 Gramm": Menge hinter dem Namen, wenn danach der Eintrag endet
        const u = toks[i + 1] ? unitOfTok(toks[i + 1]) : null;
        const after = toks[i + (u ? 2 : 1)];
        if (cur.qty == null && (after === undefined || after === '|')) { cur.qty = n; cur.unit = u; if (u) i++; flush(); continue; }
        flush();
      }
      cur.qty = n;
      continue;
    }
    const u = unitOfTok(t);
    if (u && !cur.words.length && cur.unit == null) { if (cur.qty == null) cur.qty = 1; cur.unit = u; continue; }
    if (FILLER.has(l)) continue;
    if (cur.words.length) {
      const joined = cur.words.join(' ');
      const together = exactProduct(`${joined} ${t}`);
      const isNoun = hasCaps ? /^[A-ZÄÖÜ]/.test(t) && cur.words.some((w) => /^[A-ZÄÖÜ]/.test(w)) : !!(exactProduct(t) || exactProduct(joined));
      if (!together && isNoun) flush();
    }
    cur.words.push(t);
  }
  flush();
  // gleiche Artikel zusammenfassen
  const out = [];
  for (const it of items) { const ex = out.find((o) => o.name === it.name); if (ex) ex.qty += it.qty; else out.push(it); }
  return out;
}

// ---------- Vorrat ----------
export function pantryQty(pantry, name) {
  return pantry.filter((i) => i.name === name || kindOf(i.name) === name).reduce((s, i) => s + i.qty, 0);
}

// ---------- Frische: was neu ist oder bald verdirbt, kommt zuerst ----------
/** Haltbarkeit in Tagen nach dem Einkauf (grobe Richtwerte, Kühlschrank). Nicht gelistet = lange haltbar. */
export const SHELF = {
  Blattsalat: 3, Hähnchenbrust: 2, Hähnchenschenkel: 2, Putenbrust: 2, Rinderhackfleisch: 1, 'Rindfleisch (Steak)': 3, Geflügelwiener: 7,
  Champignons: 4, Brokkoli: 4, Tomaten: 6, Gurke: 6, Zucchini: 7, Paprika: 7, Bananen: 5, Karotten: 14, Äpfel: 21,
  Milch: 5, Naturjoghurt: 7, Magerquark: 7, Feta: 7, Spätzle: 10, 'Gemüse-Maultaschen': 10, Schupfnudeln: 10, Tofu: 7, Hummus: 5, Falafel: 5, Eier: 14,
};
const DAY = 864e5;
/** Für jeden Vorratsartikel: neu (in den letzten 24 Stunden dazugekommen) und Tage bis er verdirbt. */
export function freshness(item, now = Date.now(), pantry = null) {
  const since = item.touched || item.added || 0;
  // Große Bestandsaufnahme (6+ Artikel innerhalb von 2 Minuten, z. B. Kühlschrank-Foto) zählt nicht als "neu"
  const bulk = pantry && pantry.filter((x) => Math.abs((x.touched || x.added || 0) - since) < 12e4).length >= 6;
  const shelf = SHELF[kindOf(item.name)];
  const left = shelf && item.added ? Math.round(shelf - (now - item.added) / DAY) : null;
  return { isNew: !!since && !bulk && now - since < DAY, left };
}
/** Bonus für ein Rezept: nutzt es Neues oder bald Verderbliches? Liefert auch, welche Artikel. */
export function freshBoost(r, pantry, now = Date.now()) {
  let boost = 0; const uses = [];
  for (const [n] of r.ing) {
    const items = pantry.filter((i) => i.name === n || kindOf(i.name) === n);
    for (const it of items) {
      const f = freshness(it, now, pantry);
      const b = (f.isNew ? 0.12 : 0) + (f.left != null && f.left <= 2 ? 0.18 : 0);
      if (b > 0) { boost += b; uses.push(it.name); break; }
    }
  }
  return { boost, uses };
}

/**
 * 4 Schritte voraus: die nächsten freien Mahlzeiten (Mittag/Abend) mit passenden Gerichten füllen.
 * focus = Namen, die unbedingt vorkommen sollen (z. B. gerade eingetragen).
 */
export function nextMeals({ pantry, plan, servings, focus = [], count = 4, now = new Date(), recent = [], avoid = [] }) {
  const slots = [];
  for (let d = 0; slots.length < count && d < 7; d++) {
    const day = new Date(now.getTime() + d * DAY); const date = isoDate(day);
    for (const slot of ['Mittag', 'Abend']) {
      if (d === 0 && ((slot === 'Mittag' && now.getHours() >= 14) || now.getHours() >= 20)) continue;
      if (plan.some((e) => e.date === date && e.slot === slot)) continue;
      if (slots.length < count) slots.push({ date, slot });
    }
  }
  const kinds = focus.map(kindOf);
  const ranked = rankRecipes(pantry, servings, { meal: 'Hauptgericht', recent })
    .filter((x) => !avoid.includes(x.recipe.id))
    .map((x) => ({ ...x, hits: x.recipe.ing.filter(([n]) => kinds.includes(kindOf(n))).length }))
    .sort((a, b) => (b.hits > 0) - (a.hits > 0) || b.rank - a.rank);
  const used = new Set(), out = [], per = {};
  // Jeder neue Artikel höchstens zweimal, danach geht es mit dem Rest des Vorrats weiter
  const open = (x) => x.recipe.ing.some(([n]) => kinds.includes(kindOf(n)) && (per[kindOf(n)] || 0) < 2);
  for (const s of slots) {
    // Abwechslung: nicht zweimal hintereinander dasselbe (z. B. Nuggets nach Nuggets)
    const ok = (x) => !used.has(x.recipe.id) && (s.slot === 'Abend' || x.recipe.time <= 30) && x.recipe.emoji !== out[out.length - 1]?.recipe.emoji;
    const pick = ranked.find((x) => ok(x) && open(x)) || ranked.find((x) => ok(x) && !x.hits) || ranked.find(ok);
    if (!pick) break;
    used.add(pick.recipe.id);
    for (const [n] of pick.recipe.ing) if (kinds.includes(kindOf(n))) per[kindOf(n)] = (per[kindOf(n)] || 0) + 1;
    out.push({ ...s, ...pick, uses: [...new Set(pick.recipe.ing.map(([n]) => kindOf(n)).filter((k) => kinds.includes(k)).map((k) => focus.find((f) => kindOf(f) === k)))] });
  }
  return { meals: out, covered: kinds.filter((k) => out.some((m) => m.recipe.ing.some(([n]) => kindOf(n) === k))) };
}

/**
 * Vorher-Nachher: Vergleicht den Vorrat mit dem, was auf neuen Fotos erkannt wurde.
 * added = neu, changed = Menge anders (before/qty), same = unverändert, gone = im Vorrat, aber nicht mehr gesehen.
 */
export function pantryDiff(pantry, items) {
  const out = { added: [], changed: [], same: [], gone: [] };
  const seen = new Set();
  for (const it of items) {
    seen.add(it.name);
    const before = pantryQty(pantry, it.name);
    if (!pantry.some((p) => p.name === it.name)) out.added.push(it);
    else if (Math.abs(before - it.qty) > Math.max(before, it.qty) * 0.1) out.changed.push({ ...it, before });
    else out.same.push({ ...it, before });
  }
  out.gone = pantry.filter((p) => !seen.has(p.name));
  return out;
}

/** Ergebnis des Vergleichs anwenden. remove = Namen, die aus dem Vorrat verschwinden sollen. */
export function applyPantryDiff(pantry, { add = [], set = [], remove = [] }) {
  const gone = new Set(remove);
  const out = pantry.filter((p) => !gone.has(p.name)).map((p) => ({ ...p }));
  for (const it of set) {
    const rows = out.filter((p) => p.name === it.name);
    if (!rows.length) continue;
    rows[0].qty = it.qty;
    for (const extra of rows.slice(1)) out.splice(out.indexOf(extra), 1);
  }
  return addToPantry(out, add);
}

/** Alte Fehleinträge reparieren: Stück-Artikel mit Gramm-Zahlen ("Gurke 301 Stk") in echte Stückzahlen umrechnen. */
export function sanitizePantry(pantry) {
  return (pantry || []).map((i) => {
    const p = productOf(i.name);
    return p && p.unit === 'Stk' && i.qty > 60 ? { ...i, qty: Math.max(1, Math.round(i.qty / (PIECE_GRAMS[p.name] || Infinity))) } : i;
  });
}

export function addToPantry(pantry, items, mode = 'add') {
  const out = mode === 'replace' ? [] : pantry.map((i) => ({ ...i }));
  for (const it of items) {
    const ex = out.find((i) => i.name === it.name);
    if (ex) { ex.qty += it.qty; ex.touched = Date.now(); } else out.push({ id: uid(), name: it.name, qty: it.qty, unit: it.unit || unitOf(it.name), added: Date.now() });
  }
  return out;
}

// ---------- Rezepte ----------
/** Eigenschaften für die Filter: vegetarisch, vegan, Eiweiß je Portion (Schätzung), viel Eiweiß, One-Pot. */
export function recipeTags(r) {
  const names = r.ing.map(([n]) => n);
  const veggie = !names.some((n) => MEAT.includes(n));
  const vegan = veggie && !names.some((n) => ANIMAL.includes(n));
  const protein = Math.round(r.ing.reduce((sum, [n, q]) => sum + (PROTEIN[n] || 0) * (unitOf(n) === 'Stk' ? q : q / 100), 0));
  return { veggie, vegan, protein, highProtein: protein >= (r.meal === 'Frühstück' ? 20 : 30), onepot: !!r.onepot, salad: !!r.salad, quick: r.time <= 20, reheat: !!r.reheat, fastfood: !!r.fastfood };
}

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

/** Saison: wie viele frische Zutaten gerade regional Saison haben. */
export function seasonFit(r, month = new Date().getMonth() + 1) {
  const fresh = r.ing.map(([n]) => n).filter((n) => SEASON[n]);
  const out = fresh.filter((n) => !SEASON[n].includes(month));
  return { fresh: fresh.length, out, ok: fresh.length >= 2 && !out.length };
}

// ---------- Küchen-Vorlieben ----------
let LIKES = [];
/** Lieblingsküchen der Familie (IDs aus CUISINES). Gilt für alle Ranglisten, bis sie neu gesetzt werden. */
// No-Gos der Familie ("Fisch, Pilze"): solche Rezepte schlägt die App nicht mehr vor.
const NOGO_WORDS = { fisch: ['fisch', 'lachs', 'thunfisch', 'kabeljau', 'seelachs', 'garnele', 'forelle', 'hering', 'sardine'], meeresfruechte: ['garnele', 'muschel', 'tintenfisch'], rind: ['rind', 'beef'], pilze: ['pilz', 'champignon', 'shiitake', 'steinpilz'], scharf: ['chili', 'jalape', 'sambal', 'harissa', 'scharf'], nuesse: ['nuss', 'mandel', 'erdnuss', 'cashew', 'pistazie'], schwein: ['schwein', 'speck', 'schinken', 'salami', 'chorizo'], gefluegel: ['hähnchen', 'haehnchen', 'pute', 'huhn', 'chicken'], ei: ['ei ', 'eier'], milch: ['milch', 'käse', 'kaese', 'sahne', 'joghurt', 'quark', 'butter'], gluten: ['nudel', 'spaghetti', 'brot', 'mehl', 'spätzle', 'maultasche', 'couscous', 'bulgur'] };
let NOGO = [];
const nogoKey = (w) => w.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z]/g, '');
export function setDislikes(text = '') {
  NOGO = String(text || '').split(/[,;\n]+/).map((w) => w.trim()).filter((w) => w.length >= 3).flatMap((w) => NOGO_WORDS[nogoKey(w)] || NOGO_WORDS[nogoKey(w).replace(/e?n$/, '')] || [w.toLowerCase()]);
}
export const isNoGo = (r) => NOGO.length > 0 && [r.name, ...(r.ing || []).map(([n]) => n)].some((t) => { const x = ` ${String(t).toLowerCase()} `; return NOGO.some((w) => x.includes(w.endsWith(' ') ? ` ${w}` : w)); });

export function setCuisineLikes(list = []) { LIKES = (list || []).filter((id) => CUISINES.some((c) => c.id === id)); }
export const cuisineLikes = () => LIKES;
export const cuisineLabel = (id) => CUISINES.find((c) => c.id === id)?.label || id;

/** Zu welchen Küchen gehört ein Rezept? Feste Zuordnung + Angabe von Claude + Merkmale (vegetarisch, Salat, Suppe …). */
export function cuisinesOf(r) {
  const t = recipeTags(r);
  const out = new Set([...(RECIPE_CUISINE[r.id] || []), ...(r.cuisines || [])]);
  if (r.swabian) out.add('schwaebisch');
  if (t.veggie && r.meal !== 'Frühstück') out.add('vegetarisch');
  if (t.vegan && r.meal !== 'Frühstück') out.add('vegan');
  if (t.salad) out.add('salate');
  if (r.meal === 'Suppe' || (r.onepot && /suppe|topf|eintopf/i.test(r.name))) out.add('suppen');
  if (r.fastfood && t.vegan) out.add('fastfood');
  if (r.kid && r.meal !== 'Frühstück') out.add('kinder');
  return [...out];
}

// ---- Wischen wie bei Tinder: rechts = mögen wir, links = gerade nicht. Die App lernt daraus. ----
let SWIPES = [], PROFILE = {};
/** Merkmale eines Rezepts, aus denen der Geschmack gelernt wird. */
export function traitsOf(r) {
  const t = recipeTags(r);
  const main = r.ing.find(([n]) => MEAT.includes(n))?.[0];
  return [t.vegan ? 'vegan' : t.veggie ? 'veggie' : 'fleisch', t.highProtein && 'eiweiss', t.salad && 'salat', r.fastfood && 'fastfood', t.quick && 'schnell', r.onepot && 'onepot', r.kid && 'kind', r.meal === 'Suppe' && 'suppe', main && `z:${main}`, ...cuisinesOf(r).map((c) => `k:${c}`)].filter(Boolean);
}
/** Geschmacksprofil: je Merkmal −1 (wird weggewischt) bis +1 (wird gemocht). Nur die letzte Entscheidung je Rezept zählt. */
export function tasteProfile(swipes = []) {
  const last = {};
  for (const s of swipes) last[s.id] = s;
  const w = {};
  for (const s of Object.values(last)) {
    const r = recipeById(s.id);
    if (!r) continue;
    for (const t of traitsOf(r)) { w[t] ||= [0, 0]; w[t][s.yes ? 0 : 1]++; }
  }
  return Object.fromEntries(Object.entries(w).map(([t, [y, n]]) => [t, (y - n) / (y + n + 2)]));
}
export function setSwipes(list = []) { SWIPES = Array.isArray(list) ? list : []; PROFILE = tasteProfile(SWIPES); }
export const swipeProfile = () => PROFILE;
/** Bonus/Malus fürs Ranking aus dem Wischen. Links gewischt = 30 Tage deutlich weiter hinten. */
export function swipeBoost(r, swipes = SWIPES, profile = PROFILE, now = Date.now()) {
  let b = traitsOf(r).reduce((s, t) => s + (profile[t] || 0), 0) * 0.05;
  const s = [...swipes].reverse().find((x) => x.id === r.id);
  if (s && !s.yes && now - s.at < 30 * 864e5) b -= 0.5;
  else if (s?.yes) b += 0.04;
  return Math.max(-0.6, Math.min(0.25, b));
}
/** Nächste Karten zum Wischen: noch nie (oder vor über 30 Tagen) gewischt, gut gerankt, etwas gemischt. */
export function swipeDeck(ranked, swipes = SWIPES, n = 12, now = Date.now()) {
  const recent = new Set(swipes.filter((s) => now - s.at < 30 * 864e5).map((s) => s.id));
  const fresh = ranked.filter((x) => !recent.has(x.recipe.id));
  // Abwechslung: abwechselnd aus der oberen und mittleren Hälfte ziehen
  const top = fresh.slice(0, Math.ceil(fresh.length / 2)), mid = fresh.slice(Math.ceil(fresh.length / 2));
  const out = [];
  while (out.length < n && (top.length || mid.length)) { if (top.length) out.push(top.shift()); else out.push(mid.shift()); if (out.length % 3 === 0 && mid.length) out.push(mid.shift()); }
  return out.slice(0, n);
}

/** Bonus fürs Ranking: passt das Rezept zu den Lieblingsküchen? Unabhängig von Kalorien/Abnehmen. */
export function cuisineBoost(r, likes = LIKES) {
  if (!likes.length) return 0;
  const hits = cuisinesOf(r).filter((c) => likes.includes(c)).length;
  return hits ? 0.15 + Math.min(hits - 1, 2) * 0.03 : 0;
}

export function rankRecipes(pantry, servings, { meal, kidOnly, recent = [], favs = [], month = new Date().getMonth() + 1, now = Date.now(), likes = LIKES, cheat = false } = {}) {
  return RECIPES
    .filter((r) => !!r.cheat === !!cheat && !isNoGo(r))
    .filter((r) => (!meal || r.meal === meal || (meal === 'Hauptgericht' && r.meal === 'Suppe')) && (!kidOnly || r.kid))
    .map((r) => {
      const m = recipeMatch(r, pantry, servings);
      const penalty = recent.filter((x) => x === r.id).length * 0.35;
      // Wunsch der Familie: weniger Fleisch, lieber eiweißreich, vegetarisch oder Salat
      const t = recipeTags(r);
      const taste = (t.veggie ? 0.04 : 0) + (t.highProtein ? 0.03 : 0) + (t.salad ? 0.02 : 0);
      const sf = seasonFit(r, month);
      const fb = freshBoost(r, pantry, now);
      return { recipe: r, ...m, season: sf.ok, fresh: fb.uses, rank: m.score - penalty + fb.boost - sf.out.length * 0.05 + (sf.ok ? 0.03 : 0) + (r.kid ? 0.05 : 0) + (r.fav ? 0.06 : 0) + (favs.includes(r.id) ? 0.15 : 0) + taste + cuisineBoost(r, likes) + swipeBoost(r) - r.kcal / 20000 };
    })
    .sort((a, b) => b.rank - a.rank);
}

/** Rezept gekocht: Zutaten abziehen. Liefert neuen Vorrat und Artikel, die leer/knapp wurden. */
export function consumeRecipe(pantry, recipe, servings) {
  let out = pantry.map((i) => ({ ...i }));
  const emptied = [];
  for (const [name, q] of recipe.ing) {
    let need = needQty(name, q, servings);
    for (const item of out.filter((i) => i.name === name || kindOf(i.name) === name)) {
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
/** Zutaten eines Plan-Eintrags, mit Ersatz (z. B. Hähnchenbrust statt Putenbrust). */
export const ingOf = (r, e) => (e?.swap ? withSwap(r, e.swap).ing : r.ing);

/** kcal einer Zutatenmenge (pro Portion). */
export function ingKcal(name, q) {
  const p = productOf(name);
  if (!p) return 0;
  if (unitOf(name) === 'Stk') return (KCAL_PER_PIECE[p.name] || (p.kcal100 && PIECE_GRAMS[p.name] ? p.kcal100 * PIECE_GRAMS[p.name] / 100 : 0)) * q;
  return (p.kcal100 || 0) * q / 100;
}

/** Menge beim Tausch umrechnen (Stück ↔ Gramm über das Stückgewicht). */
export function swapQty(orig, alt, q) {
  const a = unitOf(orig), b = unitOf(alt);
  if (a === b || (a !== 'Stk' && b !== 'Stk')) return q;
  if (a === 'Stk') { const g = PIECE_GRAMS[kindOf(orig)]; return g ? Math.round(q * g) : q; }
  const g = PIECE_GRAMS[kindOf(alt)]; return g ? Math.max(0.25, Math.round(q / g * 4) / 4) : 1;
}

/**
 * Rezept mit ausgetauschten Zutaten: swap = { 'Falafel': 'Kichererbsen' }, '' = weglassen.
 * Passt Zutaten, Mengen, Schritte und Kalorien an.
 */
export function withSwap(r, swap) {
  if (!r || !swap || !Object.keys(swap).length) return r;
  let kcal = r.kcal || 0;
  const ing = [], notes = [];
  for (const [n, q] of r.ing) {
    if (!(n in swap)) { ing.push([n, q]); continue; }
    const alt = swap[n];
    kcal -= ingKcal(n, q);
    if (!alt) { notes.push(`Ohne ${n}.`); continue; }
    const q2 = swapQty(n, alt, q);
    kcal += ingKcal(alt, q2);
    ing.push([alt, q2]);
    const tip = SWAPS[n]?.tips?.[alt];
    if (tip) notes.push(tip);
  }
  const rep = (t) => Object.entries(swap).reduce((x, [o, a]) => (a ? x.split(o).join(a) : x), t);
  // Hat der Ersatz eine eigene Zubereitung, ersetzt sie den ersten Schritt mit der alten Zutat
  const steps = [...r.steps];
  for (const [o, a] of Object.entries(swap)) {
    const tip = a && SWAPS[o]?.tips?.[a];
    const i = tip ? steps.findIndex((x) => x.includes(o)) : -1;
    if (i >= 0) { steps[i] = tip; notes.splice(notes.indexOf(tip), 1); }
  }
  return { ...r, name: rep(r.name), ing, kcal: Math.max(0, Math.round(kcal / 10) * 10), steps: [...notes, ...steps.map(rep)], device: r.device ? rep(r.device) : r.device, kidTip: r.kidTip ? rep(r.kidTip) : r.kidTip, swapped: swap };
}

/** Alternativen für eine Zutat: Vorrat zuerst, dann bekannte Ersatzstoffe. */
export function altsFor(r, name, pantry) {
  const p = productOf(name), sw = SWAPS[name] || {};
  const inRecipe = new Set(r.ing.map(([n]) => kindOf(n)));
  const fresh = ['Fleisch & Fisch', 'Obst & Gemüse', 'Tiefkühl'];
  const fromPantry = p && fresh.includes(p.cat) ? pantry.filter((x) => x.qty > 0 && productOf(x.name)?.cat === p.cat).map((x) => kindOf(x.name)) : [];
  const names = [...new Set([...(sw.alt || []), ...fromPantry])].filter((n) => n !== kindOf(name) && !inRecipe.has(n));
  return { optional: !!sw.opt, alts: names.map((n) => ({ name: n, have: pantryQty(pantry, n), tip: sw.tips?.[n] || '' })).sort((a, b) => (b.have > 0) - (a.have > 0)) };
}

export function missingForPlan(plan, pantry) {
  const need = {}, uses = {};
  for (const e of plan.filter((x) => !x.cooked && !x.leftover && x.wish?.status !== 'pending')) { // Kinderwunsch erst nach Bestätigung
    const r = recipeById(e.recipeId);
    if (!r) continue;
    for (const [name, q] of ingOf(r, e)) { need[name] = (need[name] || 0) + needQty(name, q, e.servings); (uses[name] ||= new Set()).add(r.id); }
  }
  return Object.entries(need)
    .map(([name, q]) => ({ name, qty: q - pantryQty(pantry, name), for: [...uses[name]] }))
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
    if (ex) { ex.qty = source === 'sum' ? ex.qty + it.qty : Math.max(ex.qty, it.qty); if (it.for?.length) ex.for = [...new Set([...(ex.for || []), ...it.for])]; }
    else out.push({ id: uid(), name: it.name, qty: it.qty, unit: it.unit || unitOf(it.name), checked: false, source: source === 'sum' ? 'plan' : source, ...(it.for?.length ? { for: [...it.for] } : {}) });
  }
  return out;
}

/** Gültiges Angebot für Artikel und Laden (läuft noch und beginnt spätestens in `ahead` Tagen). Günstigstes zuerst. */
export function activeOffer(name, store, offers, day = isoDate(), ahead = 3) {
  const list = offers?.items || [];
  const horizon = isoDate(new Date(new Date(day + 'T12:00:00').getTime() + ahead * 864e5));
  return list
    .filter((o) => o.name === name && o.store === store && o.price > 0 && (!o.until || o.until >= day) && (!o.from || o.from <= horizon))
    .sort((x, y) => x.price - y.price)[0] || null;
}

/**
 * Was kostet ein Gericht? Anteil der verbrauchten Menge (nicht ganze Packungen), je Zutat im günstigsten Laden.
 * Liefert { total, perPortion, known } – known = Anteil der Zutaten mit Preis (0..1). Schätzung, außer eigene Preise.
 */
export function recipeCost(recipe, servings = 2.5, { overrides = {}, enabled = STORE_KEYS, ing = null } = {}) {
  let total = 0, n = 0;
  const list = ing || recipe.ing;
  for (const [name, q] of list) {
    const p = productOf(kindOf(name));
    if (!p || !p.pack) continue;
    const per = Math.min(...enabled.map((s) => overrides[p.name]?.[s] ?? basePrice(p, s)).filter((x) => x != null));
    if (!isFinite(per)) continue;
    total += per / p.pack * q * servings; n++;
  }
  const portions = Math.max(1, servings);
  return { total: Math.round(total * 100) / 100, perPortion: Math.round(total / portions * 100) / 100, known: list.length ? n / list.length : 0 };
}

export function priceFor(name, store, qty, overrides = {}, offers = null, day = isoDate()) {
  const p = productOf(name);
  const o = offers ? activeOffer(name, store, offers, day) : null;
  if (o) return o.price * (p ? packsFor(name, qty) : 1);
  if (!p) return null;
  const per = overrides[name]?.[store] ?? basePrice(p, store);
  return per * packsFor(name, qty);
}

/** Referenzpreis je Laden. Aldi hat keine eigene Spalte: Schätzung = Penny-Preis (gleiche Preisstufe), echte Preise kommen aus Angeboten oder vom Kassenzettel. */
export function basePrice(p, store) {
  const v = p.p[STORE_KEYS.indexOf(store)];
  if (v != null) return v;
  if (store === 'aldi') return p.p[1];
  return null;
}

/** Ziel: möglichst nur ein Laden. Zwei Läden nur, wenn das gegenüber dem günstigsten Einzelladen mehr als `twoIf` (20 %) spart. */
export function chooseStores(list, { overrides = {}, enabled = STORE_KEYS, offers = null, day = isoDate(), twoIf = 0.2, favorite = 'penny' } = {}) {
  const stores = enabled.length ? enabled : STORE_KEYS;
  const open = list.filter((i) => !i.checked);
  const price = {}; // name -> {store: €}
  for (const it of open) {
    const row = Object.fromEntries(stores.map((s) => [s, priceFor(it.name, s, it.qty, overrides, offers, day)]).filter(([, v]) => v != null));
    const vals = Object.values(row);
    if (!vals.length) continue;
    // fehlt ein Preis in einem Laden (z. B. nur dort ein Angebot gefunden), dort den teuersten bekannten Preis annehmen
    const worst = Math.max(...vals);
    price[it.id || it.name] = Object.fromEntries(stores.map((s) => [s, row[s] ?? worst]));
  }
  const rows = Object.values(price);
  const sum = (set) => rows.reduce((a, r) => a + Math.min(...set.map((s) => r[s])), 0);
  const single = stores.map((s) => [s, sum([s])]).sort((a, b) => a[1] - b[1] || (b[0] === favorite) - (a[0] === favorite));
  if (!single.length) return { stores: [], single: [], total: 0, two: null };
  const [best, bestSum] = single[0];
  let two = null;
  for (let i = 0; i < stores.length; i++) for (let j = i + 1; j < stores.length; j++) {
    const t = sum([stores[i], stores[j]]);
    if (!two || t < two.total) two = { stores: [stores[i], stores[j]], total: t };
  }
  const gain = two && bestSum > 0 ? (bestSum - two.total) / bestSum : 0;
  const useTwo = two && gain > twoIf;
  return { stores: useTwo ? two.stores : [best], total: useTwo ? two.total : bestSum, single, two: two && { ...two, gain }, best, bestSum };
}

/** Je Artikel günstigsten Laden wählen (Angebote zuerst); bei Gleichstand den Lieblingsladen. */
export function cheapestPlan(list, { favorite = 'penny', overrides = {}, enabled = STORE_KEYS, offers = null, day = isoDate(), oneStore = false } = {}) {
  let stores = enabled.length ? enabled : STORE_KEYS;
  const choice = oneStore ? chooseStores(list, { overrides, enabled: stores, offers, day, favorite }) : null;
  if (choice?.stores.length) stores = choice.stores;
  const byStore = Object.fromEntries(stores.map((s) => [s, { items: [], total: 0, offers: 0 }]));
  const unknown = [];
  let total = 0, worst = 0, offerCount = 0;
  for (const it of list.filter((i) => !i.checked)) {
    const prices = stores.map((s) => [s, priceFor(it.name, s, it.qty, overrides, offers, day)]).filter(([, v]) => v != null);
    if (!prices.length) { unknown.push(it); continue; }
    const min = Math.min(...prices.map(([, v]) => v));
    const cands = prices.filter(([, v]) => Math.abs(v - min) < 0.005).map(([s]) => s);
    const store = cands.includes(favorite) ? favorite : cands[0];
    const offer = offers ? activeOffer(it.name, store, offers, day) : null;
    byStore[store].items.push({ ...it, store, price: min, packs: packsFor(it.name, it.qty), offer });
    byStore[store].total += min;
    if (offer) { byStore[store].offers++; offerCount++; }
    total += min;
    worst += Math.max(...prices.map(([, v]) => v));
  }
  // Single-Store-Summen zum Vergleich ("alles bei X")
  const single = choice ? Object.fromEntries(choice.single) : Object.fromEntries(stores.map((s) => [s, list.filter((i) => !i.checked).reduce((a, i) => a + (priceFor(i.name, s, i.qty, overrides, offers, day) ?? 0), 0)]));
  // Reihenfolge der Läden: wo am meisten gekauft wird, zuerst
  const order = stores.filter((s) => byStore[s].items.length).sort((a, b) => byStore[b].total - byStore[a].total);
  return { byStore, unknown, total, saving: worst - total, single, order, offerCount, choice };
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

/** Abwechslung beim automatischen Planen: diese Arten kommen reihum dran. */
export const MIX = ['kid', 'veggie', 'salad', 'protein', 'fastfood', 'kid', 'veggie'];
export function mixOf(r) {
  const t = recipeTags(r);
  return { kid: r.kid, veggie: t.veggie && !t.salad, salad: t.salad, protein: t.highProtein, fastfood: !!r.fastfood }; 
}

// ---------- Cheat Day ----------
/** Ist das Datum (JJJJ-MM-TT) der Cheat Day? cheatDay = Wochentag 0 (So) … 6 (Sa), null/'' = keiner. */
export function isCheatDay(date, cheatDay) {
  if (cheatDay === null || cheatDay === undefined || cheatDay === '') return false;
  return new Date(date + 'T12:00').getDay() === Number(cheatDay);
}
const READY_RE = /pizza|pommes|nugget|lasagne|fertig|burger|baguette|kroketten|schnitzel|frühlingsroll|döner|currywurst|chips|flammkuchen|fischstäbchen|ravioli|tortellini|instant|nudelsnack|5 minuten|eis\b|cordon/i;
/** Fertigprodukte im Vorrat (z. B. eine Tiefkühlpizza einer Marke), passend für den Cheat Day. */
export function readyMeals(pantry) {
  return pantry.filter((i) => READY_RE.test(i.name) && !['Pizzatomaten', 'Passierte Tomaten', 'Flammkuchenteig'].includes(kindOf(i.name)));
}
/** Ein Fertigprodukt als einfaches "Rezept", damit es eingeplant und beim Kochen vom Vorrat abgezogen werden kann. */
export function readyRecipe(item, servings = 2) {
  const p = productOf(kindOf(item.name));
  const unit = p?.unit || item.unit || 'Stk';
  const per = unit === 'Stk' ? 1 / Math.max(1, servings) : Math.round((item.qty || 300) / Math.max(1, servings));
  const kcal = p && unit !== 'Stk' && p.kcal100 ? Math.round(per * p.kcal100 / 100) : 650;
  const slug = norm(item.name).replace(/ /g, '-').slice(0, 30) || 'fertig';
  return { id: `fertig-${slug}`, cheat: true, ready: true, name: item.name, emoji: p?.emoji || (/pizza/i.test(item.name) ? '🍕' : /pommes/i.test(item.name) ? '🍟' : '🍽️'), kcal, time: 15, kid: true, meal: 'Hauptgericht',
    ing: [[item.name, per]], steps: ['Nach Packungsangabe zubereiten.', 'Cheat Day: genießen, heute wird nicht gezählt.'], custom: true, created: Date.now() };
}

/**
 * Wochenplan automatisch füllen.
 * clever: mittags schnell (bis 20 Min.), jeden zweiten Abend doppelt kochen
 * und am nächsten Mittag die Reste aufwärmen.
 * Jeden Tag mindestens ein Gericht, das das Kind isst.
 */
export function autoPlan({ days, taken = [], pantry = [], servings = 2, recent = [], clever = true, start = 0, favs = [], avoid = [], cheatDay = null }) {
  let pool = pantry.map((i) => ({ ...i }));
  const out = [];
  const used = taken.filter((e) => days.includes(e.date)).map((e) => e.recipeId);
  const at = (d, slot) => out.find((e) => e.date === d && e.slot === slot) || taken.find((e) => e.date === d && e.slot === slot);
  const isSoup = (id) => recipeById(id)?.meal === 'Suppe';
  const maxSoups = Math.max(1, Math.floor(days.length / 2));
  let turn = start;
  days.forEach((d, di) => {
    for (const slot of ['Mittag', 'Abend']) {
      if (at(d, slot)) continue;
      const prev = di > 0 ? at(days[di - 1], 'Abend') : null;
      if (clever && slot === 'Mittag' && prev?.double) {
        out.push({ date: d, slot, recipeId: prev.recipeId, servings, leftover: true });
        continue;
      }
      // Cheat Day: abends etwas Fertiges, am liebsten, was schon im Vorrat liegt
      if (slot === 'Abend' && isCheatDay(d, cheatDay)) {
        const c = rankRecipes(pool, servings, { cheat: true, recent: [...recent, ...used] }).filter((x) => !avoid.includes(x.recipe.id))[0];
        if (c) { used.push(c.recipe.id); pool = consumeRecipe(pool, c.recipe, servings).pantry; out.push({ date: d, slot, recipeId: c.recipe.id, servings, cheat: true }); continue; }
      }
      const next = days[di + 1];
      const double = clever && slot === 'Abend' && di % 2 === 0 && next && !at(next, 'Mittag') && !isCheatDay(next, cheatDay);
      const lunch = at(d, 'Mittag');
      const kidDone = lunch && recipeById(lunch.recipeId)?.kid;
      const soupsFull = used.filter(isSoup).length >= maxSoups;
      const ranked = rankRecipes(pool, servings, { meal: 'Hauptgericht', recent: [...recent, ...used], favs })
        .filter((x) => !(soupsFull && x.recipe.meal === 'Suppe') && !avoid.includes(x.recipe.id));
      const fresh = ranked.filter((x) => !used.includes(x.recipe.id));
      const fits = (r) => (slot === 'Mittag'
        ? (clever ? r.time <= 20 : r.kid)
        : r.kcal <= 560 && (!double || r.reheat) && (kidDone || r.kid));
      const want = MIX[turn % MIX.length];
      const pick = fresh.find((x) => fits(x.recipe) && (mixOf(x.recipe)[want] || favs.includes(x.recipe.id)))
        || fresh.find((x) => fits(x.recipe))
        || fresh.find((x) => (slot === 'Abend' && double ? x.recipe.reheat : true))
        || ranked[0];
      if (!pick) continue;
      if (mixOf(pick.recipe)[want]) turn++; // sonst bleibt die Art für das nächste Gericht dran
      const sv = double ? servings * 2 : servings;
      used.push(pick.recipe.id);
      pool = consumeRecipe(pool, pick.recipe, sv).pantry;
      out.push({ date: d, slot, recipeId: pick.recipe.id, servings: sv, ...(double ? { double: true } : {}) });
    }
  });
  return out;
}

/**
 * Improvisieren: Was kann man weglassen, was ersetzen?
 * opt: Gericht klappt auch ohne. alt: Ersatz, falls im Vorrat.
 */
export const SWAPS = {
  'Mais': { opt: true }, 'Champignons': { opt: true, alt: ['Zucchini', 'Paprika'] }, 'Blattsalat': { opt: true }, 'Reibekäse': { opt: true },
  'Vollkornbrot': { opt: true }, 'Zwiebeln': { opt: true }, 'Knoblauch': { opt: true }, 'Tomaten': { opt: true }, 'Gurke': { opt: true },
  'Spinat (TK)': { opt: true, alt: ['Brokkoli', 'Erbsen (TK)'] }, 'Erbsen (TK)': { opt: true, alt: ['Mais', 'Brokkoli'] },
  'Paprika': { opt: true, alt: ['Zucchini', 'Karotten'] }, 'Zucchini': { opt: true, alt: ['Paprika', 'Karotten', 'Brokkoli'] },
  'Karotten': { alt: ['Zucchini', 'Paprika'] }, 'Brokkoli': { alt: ['Zucchini', 'Erbsen (TK)', 'Spinat (TK)'] },
  'Kidneybohnen': { alt: ['Weiße Bohnen', 'Kichererbsen'] }, 'Weiße Bohnen': { alt: ['Kidneybohnen', 'Kichererbsen'] }, 'Kichererbsen': { alt: ['Weiße Bohnen', 'Kidneybohnen'] },
  'Rote Linsen': { alt: ['Tellerlinsen'] }, 'Tellerlinsen': { alt: ['Rote Linsen'] },
  'Vollkornnudeln': { alt: ['Nudeln'] }, 'Nudeln': { alt: ['Vollkornnudeln'] }, 'Reis': { alt: ['Nudeln', 'Vollkornnudeln'] },
  'Hähnchenbrust': { alt: ['Putenbrust', 'Tofu'] }, 'Putenbrust': { alt: ['Hähnchenbrust', 'Tofu'] }, 'Rinderhackfleisch': { alt: ['Rote Linsen', 'Tellerlinsen'] },
  'Naturjoghurt': { alt: ['Magerquark'] }, 'Magerquark': { alt: ['Naturjoghurt'] }, 'Feta': { alt: ['Reibekäse'] }, 'Kokosmilch': { alt: ['Naturjoghurt'] },
  'Falafel': { alt: ['Kichererbsen', 'Vegane Burger-Patties', 'Tofu', 'Hähnchenbrust'], tips: {
    'Kichererbsen': 'Kichererbsen abgießen, trocken tupfen, mit etwas Öl, Kreuzkümmel und Paprika würzen und im Airfryer bei 200 °C ca. 12 Min. knusprig rösten.',
    'Tofu': 'Tofu ausdrücken, würfeln, mit etwas Speisestärke und Gewürzen im Airfryer bei 200 °C ca. 15 Min. knusprig backen.',
    'Vegane Burger-Patties': 'Patties nach Packung braten und in Streifen schneiden.',
    'Hähnchenbrust': 'Hähnchenbrust in Streifen schneiden, würzen und in der Pfanne ca. 6–8 Min. durchbraten.' } },
  'Vegane Burger-Patties': { alt: ['Falafel', 'Tofu'] }, 'Tofu': { alt: ['Kichererbsen', 'Hähnchenbrust'] },
  'Spätzle': { alt: ['Schupfnudeln', 'Vollkornnudeln'] }, 'Schupfnudeln': { alt: ['Spätzle', 'Kartoffeln'] }, 'Kartoffeln': { alt: ['Reis', 'Vollkornnudeln'] },
  'Hähnchenschenkel': { alt: ['Hähnchenbrust', 'Putenbrust'] }, 'Lachs (TK)': { alt: ['Hähnchenbrust', 'Tofu'] },
  'Schmand': { alt: ['Crème fraîche', 'Naturjoghurt'] }, 'Crème fraîche': { alt: ['Schmand', 'Naturjoghurt'] },
  'Burgerbrötchen': { alt: ['Vollkornbrot', 'Vollkorn-Wraps'] }, 'Vollkorn-Wraps': { alt: ['Vollkornbrot'] }, 'Hummus': { opt: true, alt: ['Naturjoghurt'] },
};

/** Fehlende Zutaten eines Gerichts mit Tipp: weglassen oder Ersatz aus dem Vorrat. */
export function improvise(recipe, pantry, servings) {
  return recipeMatch(recipe, pantry, servings).missing.map((m) => {
    const sw = SWAPS[m.name] || {};
    // Ersatz nur vorschlagen, wenn ungefähr genug davon im Vorrat ist und er nicht schon im Rezept steckt
    const enough = (a) => pantryQty(pantry, a) >= (unitOf(a) === unitOf(m.name) ? m.need * 0.6 : 1e-9) && pantryQty(pantry, a) > 0;
    const alt = (sw.alt || []).find((a) => !recipe.ing.some(([n]) => n === a) && enough(a)) || null;
    return { name: m.name, qty: m.need - m.have, optional: !!sw.opt, alt };
  });
}

/**
 * Was noch auf die Einkaufsliste muss, damit alle geplanten (nicht gekochten) Gerichte reichen.
 * Berücksichtigt, was schon auf der Liste steht. names: nur diese Zutaten.
 */
export function shoppingDelta(plan, pantry, shopping, names = null) {
  const onList = {};
  for (const i of shopping.filter((x) => !x.checked)) onList[i.name] = (onList[i.name] || 0) + i.qty;
  return missingForPlan(plan, pantry)
    .filter((x) => !names || names.includes(x.name))
    .map((x) => ({ name: x.name, qty: x.qty - (onList[x.name] || 0), unit: x.unit, for: x.for }))
    .filter((x) => x.qty > 1e-9);
}

/** Reihenfolge im Laden: so läuft man typischerweise durch den Markt. */
export const AISLES = ['Obst & Gemüse', 'Brot', 'Trocken', 'Konserven', 'Fleisch & Fisch', 'Kühlregal', 'Tiefkühl', 'Sonstiges'];
const aisleOf = (name) => productOf(name)?.cat || 'Sonstiges';
/** order = eigener Laufweg der Familie (je Laden einstellbar), sonst der typische. */
export function byAisle(items, order = AISLES) {
  const ord = order?.length ? order : AISLES;
  const rank = (it) => { const i = ord.indexOf(aisleOf(it.name)); return i < 0 ? ord.length : i; };
  return [...items].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'de'));
}
export function aisleGroups(items, order = AISLES) {
  const groups = new Map();
  for (const it of byAisle(items, order)) { const c = aisleOf(it.name); if (!groups.has(c)) groups.set(c, []); groups.get(c).push(it); }
  return [...groups.entries()];
}

// ---------- Eigene Rezepte (von Claude geschrieben, in der Familie gespeichert) ----------
/** Eigene Rezepte in die gemeinsame Rezeptliste aufnehmen (ersetzt frühere). */
export function setCustomRecipes(list = []) {
  for (let i = RECIPES.length - 1; i >= 0; i--) if (RECIPES[i].custom) RECIPES.splice(i, 1);
  for (const r of list) if (r && r.id && Array.isArray(r.ing) && r.ing.length) RECIPES.push({ ...r, custom: true });
}

/** Claude-Antwort in Rezepte umwandeln. Nur Zutaten aus dem Katalog bleiben (sonst kann nichts abgeglichen werden). */
export function parseCustomRecipes(json, now = Date.now()) {
  return (json?.rezepte || []).map((x, i) => {
    const ing = (x.zutaten || []).map(([n, q]) => { const p = findProduct(n); return p && Number(q) > 0 ? [canonicalName(n), Math.round(Number(q) * 100) / 100] : null; }).filter(Boolean);
    if (!x.name || ing.length < 2) return null;
    const merged = Object.values(ing.reduce((a, [n, q]) => { a[n] = [n, (a[n]?.[1] || 0) + q]; return a; }, {}));
    return {
      id: `eigen-${now.toString(36)}-${i}`, name: String(x.name).slice(0, 80), emoji: String(x.emoji || '🍽️').slice(0, 4),
      kcal: Math.round(Number(x.kcal) || 500), time: Math.round(Number(x.zeit_min) || 30), kid: !!x.kind, reheat: !!x.vorkochen, meal: 'Hauptgericht',
      ing: merged, steps: (x.schritte || []).map(String).slice(0, 10), kidTip: x.kind_tipp ? String(x.kind_tipp) : '', custom: true, created: now,
      cuisines: (Array.isArray(x.kueche) ? x.kueche : [x.kueche]).map((c) => String(c || '').toLowerCase().trim()).filter((c) => CUISINES.some((k) => k.id === c)).slice(0, 3),
    };
  }).filter(Boolean);
}

/** Katalog als Liste für den Auftrag an Claude ("Hähnchenbrust (g)"). */
export const catalogForPrompt = () => CATALOG.map((p) => `${p.name} (${p.unit === 'Stk' ? 'Stück' : p.unit})`).join(', ');

// ---------- Einkauf abschließen / Kassenzettel ----------
/** Kassenzettel-Zeilen in Vorratsartikel umwandeln. Liefert auch den Stückpreis je Packung für "bestätigte Preise". */
/** Packungsgröße in g/ml aus "150g", "1,5 l", "0,5kg" … */
export function packSize(...texts) {
  for (const t of texts) {
    if (typeof t === 'number' && t > 0) return t;
    const m = /(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l)\b/i.exec(String(t || ''));
    if (m) { const v = Number(m[1].replace(',', '.')); const u = m[2].toLowerCase(); return u === 'kg' || u === 'l' ? v * 1000 : v; }
  }
  return null;
}

const EMOJI_WORDS = [[/schmand|sahne|cr[eè]me|quark|joghurt|milch|kefir|skyr/, '🥛'], [/pizza/, '🍕'], [/apfel|äpfel|apfelmark/, '🍎'], [/locken|chips|flips|cracker|salzstangen|brezel/, '🥨'],
  [/bier|desperados|radler|pils/, '🍺'], [/wein|sekt|prosecco/, '🍷'], [/saft|limo|cola|wasser|schorle/, '🧃'], [/schoko|keks|riegel|gummi|bonbon|süß/, '🍫'], [/\beis\b|eiscreme/, '🍨'],
  [/brot|brötchen|toast|baguette/, '🍞'], [/käse/, '🧀'], [/wurst|schinken|salami/, '🥓'], [/hähnchen|pute|huhn|chicken/, '🍗'], [/fisch|lachs|thunfisch/, '🐟'], [/\bei(er)?\b/, '🥚'],
  [/kaffee/, '☕'], [/tee\b/, '🍵'], [/nudel|pasta|spaghetti/, '🍝'], [/reis\b/, '🍚'], [/kartoffel|pommes/, '🥔'], [/tomate/, '🍅'], [/banane/, '🍌'], [/salat/, '🥬'], [/tuch|papier|spül|seife|shampoo|waschmittel/, '🧴']];
/** Symbol für einen Artikel: Katalog, sonst nach Stichwort, sonst Einkaufswagen. */
export function emojiFor(name) {
  const p = productOf(name); if (p?.emoji) return p.emoji;
  const n = String(name || '').toLowerCase();
  for (const [re, e] of EMOJI_WORDS) if (re.test(n)) return e;
  return '🛒';
}

export function receiptItems(json) {
  const store = STORE_KEYS.includes(json?.laden) ? json.laden : null;
  const items = (json?.artikel || []).map((a) => {
    const raw = String(a.name || a.bon || '').trim(); if (!raw) return null;
    let p = findProduct(raw);
    const n = Number(a.menge) || 1, u = String(a.einheit || '').toLowerCase();
    // Eigenes Produkt statt Grundzutat: Claude sagt "basis": false (z. B. Joghurt mit der Ecke),
    // oder die Bechergröße auf dem Bon passt nicht zum Katalogartikel (150 g statt 500 g).
    const exact = p && keysOf(p).includes(norm(raw));
    const size = packSize(a.packung, a.bon, raw);
    if (p && !exact && a.basis === false) p = null;
    if (p && size && p.unit !== 'Stk' && (size / p.pack < 0.6 || size / p.pack > 1.7)) p = null;
    const name = p ? canonicalName(raw) : raw.charAt(0).toUpperCase() + raw.slice(1);
    let qty, packs;
    if (p && p.unit !== 'Stk' && (u === 'g' || u === 'ml') && n > 20) { qty = n; packs = qty / p.pack; }
    else if (p) { packs = n; qty = n * p.pack; }
    else { qty = n; packs = n; }
    const total = Number(a.preis_gesamt) || (Number(a.preis_stueck) || 0) * n;
    const perPack = p && total > 0 && packs > 0 ? Math.round((total / Math.max(1, Math.round(packs))) * 100) / 100 : null;
    const save = Math.max(0, Math.round((Number(a.rabatt) || 0) * 100) / 100);
    return { name, qty: Math.round(qty * 100) / 100, unit: p ? p.unit : (u === 'g' || u === 'ml' ? u : 'Stk'), price: total || null, perPack, packs: Math.max(1, Math.round(packs)), save, known: !!p, bon: a.bon || '' };
  }).filter(Boolean);
  return { store, date: json?.datum || null, items };
}

// ---------- Sparbericht ----------
/** Günstigster Preis je Grundeinheit (g, ml oder Stk) über die aktiven Läden. */
export function unitPrice(name, { overrides = {}, enabled = STORE_KEYS, mode = 'auto', own = {} } = {}) {
  if (mode === 'off') return null;
  // Eigener Preis der Familie (Euro für eine Menge) geht immer vor
  const o = own[kindOf(name)] || own[name];
  if (o && o.eur > 0 && o.qty > 0) return o.eur / o.qty;
  const p = productOf(kindOf(name));
  if (!p || !p.pack) return null;
  // "Selbst ergänzen": nur bestätigte Preise vom Kassenzettel bzw. selbst eingetragene, keine Referenz
  const per = Math.min(...enabled.map((s) => overrides[p.name]?.[s] ?? (mode === 'manual' ? null : basePrice(p, s))).filter((x) => x != null));
  return isFinite(per) ? per / p.pack : null;
}
/** Wert einer Menge in Euro (Schätzung über den günstigsten Laden). */
export const valueOf = (name, qty, opts) => { const u = unitPrice(name, opts); return u == null ? 0 : Math.round(u * qty * 100) / 100; };

const ymOf = (d) => String(d || '').slice(0, 7);
export function monthShift(ym, n) { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }
export const monthName = (ym, withYear = false) => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('de-DE', withYear ? { month: 'long', year: 'numeric' } : { month: 'long' }); };

/**
 * Ersparnis durch Angebote laut Kassenzettel: Rabattzeilen (save) zählen genau,
 * sonst Differenz zum üblichen Ladenpreis, wenn mindestens 8 % darunter.
 */
export function offerSavings(priceLog = []) {
  const out = [];
  for (const x of priceLog) {
    if (x.src !== 'bon' || !(x.price > 0)) continue;
    const n = x.n || 1;
    const p = productOf(kindOf(x.name));
    const ref = p ? basePrice(p, x.store) : null;
    let eur = 0, how = '';
    if (x.save > 0) { eur = x.save; how = 'rabatt'; }
    else if (ref && x.price <= ref * 0.92) { eur = (ref - x.price) * n; how = 'preis'; }
    if (eur >= 0.05) out.push({ date: x.date, name: x.name, store: x.store, paid: x.price, ref: x.save > 0 ? Math.round((x.price + x.save / n) * 100) / 100 : ref, n, eur: Math.round(eur * 100) / 100, how });
  }
  return out;
}

/**
 * Monatsbericht: Angebote (Kassenzettel), Gerettet (Bald-Verderbliches verbraucht),
 * Weggeworfen und „weniger weggeworfen als im Vormonat“.
 */
export function savingsReport({ priceLog = [], saveLog = [] } = {}, ym, months = 6) {
  const offers = offerSavings(priceLog);
  const sum = (a) => Math.round(a.reduce((t, x) => t + (x.eur || 0), 0) * 100) / 100;
  const at = (m) => {
    const offer = offers.filter((x) => ymOf(x.date) === m);
    const rescue = saveLog.filter((x) => x.kind === 'rescue' && ymOf(x.date) === m);
    const waste = saveLog.filter((x) => x.kind === 'waste' && ymOf(x.date) === m);
    return { ym: m, offer, rescue, waste, offerEur: sum(offer), rescueEur: sum(rescue), wasteEur: sum(waste) };
  };
  const cur = at(ym), prev = at(monthShift(ym, -1));
  const hasPrev = prev.offer.length + prev.rescue.length + prev.waste.length > 0;
  const lessWaste = hasPrev ? Math.max(0, Math.round((prev.wasteEur - cur.wasteEur) * 100) / 100) : 0;
  const total = Math.round((cur.offerEur + cur.rescueEur + lessWaste) * 100) / 100;
  const hist = [];
  for (let i = months - 1; i >= 0; i--) {
    const m = monthShift(ym, -i), a = at(m), b = at(monthShift(m, -1));
    const lw = b.offer.length + b.rescue.length + b.waste.length ? Math.max(0, b.wasteEur - a.wasteEur) : 0;
    hist.push({ ym: m, total: Math.round((a.offerEur + a.rescueEur + lw) * 100) / 100, waste: a.wasteEur });
  }
  const year = ym.slice(0, 4);
  const yearTotal = Math.round([...Array(12)].map((_, i) => `${year}-${String(i + 1).padStart(2, '0')}`).filter((m) => m <= ym)
    .reduce((t, m) => { const a = at(m), b = at(monthShift(m, -1)); return t + a.offerEur + a.rescueEur + (b.offer.length + b.rescue.length + b.waste.length ? Math.max(0, b.wasteEur - a.wasteEur) : 0); }, 0) * 100) / 100;
  // Was landet öfter im Müll? (über alle Monate)
  const wasteCount = {};
  for (const x of saveLog.filter((y) => y.kind === 'waste')) { const k = kindOf(x.name); wasteCount[k] = (wasteCount[k] || 0) + 1; }
  const oftenWasted = Object.entries(wasteCount).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ name, n }));
  const empty = !cur.offer.length && !cur.rescue.length && !cur.waste.length;
  return { ym, total, offerEur: cur.offerEur, rescueEur: cur.rescueEur, wasteEur: cur.wasteEur, prevWasteEur: prev.wasteEur, hasPrev, lessWaste,
    offers: [...cur.offer].sort((a, b) => b.eur - a.eur), rescued: [...cur.rescue].sort((a, b) => b.eur - a.eur), wasted: [...cur.waste].sort((a, b) => b.eur - a.eur),
    hist, yearTotal, oftenWasted, empty };
}

/** Beim Verbrauchen: was davon wäre bald verdorben? Liefert Einträge fürs Spar-Logbuch. */
export function rescuedFrom(pantry, used, { now = Date.now(), opts, recipeId = null, date = isoDate() } = {}) {
  const out = [];
  for (const [name, q] of used) {
    let left = q;
    const items = pantry.filter((i) => (i.name === name || kindOf(i.name) === kindOf(name)) && i.qty > 0)
      .map((i) => ({ i, f: freshness(i, now).left })).sort((a, b) => (a.f ?? 999) - (b.f ?? 999));
    for (const { i, f } of items) {
      if (left <= 0) break;
      const take = Math.min(left, i.qty); left -= take;
      if (f != null && f <= 2) { const eur = valueOf(i.name, take, opts); if (eur >= 0.05) out.push({ id: uid(), kind: 'rescue', date, name: i.name, qty: Math.round(take * 10) / 10, unit: i.unit || unitOf(i.name), eur, recipeId, left: f }); }
    }
  }
  return out;
}

// ---------- Kochmodus ----------
/** Zeiten in einem Schritt finden: „10 Minuten“, „20–25 Min“, „1 Std“, „30 Sek“. Nimmt bei Spannen die längere Zeit. */
export function stepTimers(text) {
  const out = [];
  const re = /(\d+(?:[,.]\d+)?)(?:\s*(?:[–-]|bis)\s*(\d+(?:[,.]\d+)?))?\s*(Sekunden|Sek\.?|Minuten|Min\.?|Stunden|Stunde|Std\.?)(?![a-zäöü])/gi;
  let m;
  while ((m = re.exec(text))) {
    const a = Number(m[1].replace(',', '.')), b = m[2] ? Number(m[2].replace(',', '.')) : null;
    const u = m[3].toLowerCase();
    const f = u.startsWith('s') && !u.startsWith('st') ? 1 : u.startsWith('st') ? 3600 : 60;
    const sec = Math.round((b || a) * f);
    if (sec < 10 || sec > 6 * 3600) continue;
    const before = text.slice(0, m.index).split(/[,.;]/).pop().trim();
    const after = text.slice(m.index + m[0].length).split(/[,.;]/)[0].trim();
    const verb = (after.split(' ').find((w) => /(en|ern|eln)$/.test(w) && w.length > 4) || before.split(' ').reverse().find((w) => /(en|ern|eln)$/.test(w) && w.length > 4) || '').replace(/[^a-zäöüß]/gi, '');
    out.push({ sec, text: m[0].replace(/\s+/g, ' '), label: verb ? verb.charAt(0).toUpperCase() + verb.slice(1) : 'Timer' });
  }
  return out;
}
/** Welche Zutaten nennt ein Schritt? Mit Menge für die Portionen. */
export function stepIngredients(text, ing, servings) {
  const t = norm(text);
  return ing.filter(([name]) => {
    const p = productOf(name);
    const keys = [name, ...(p?.alias || [])].map(norm).filter((k) => k.length > 2);
    return keys.some((k) => t.includes(k) || t.includes(stemPhrase(k)) || (k.includes(' ') ? false : t.split(' ').some((w) => w.length > 3 && stemWord(w) === stemWord(k))));
  }).map(([name, q]) => ({ name, qty: needQty(name, q, servings), unit: unitOf(name) }));
}

// ---------------- Nicknames: keine anstößigen oder irreführenden Namen ----------------
// Wortstämme (werden auch innerhalb längerer Namen erkannt). Bewusst nur eindeutige Stämme, damit z. B. "klasse" frei bleibt.
export const BAD_NAME_STEMS = ['fick', 'fuck', 'fotze', 'votze', 'hure', 'nutte', 'wichs', 'wixx', 'wixer', 'wichser', 'arschloch', 'schlampe', 'missgeburt', 'spast', 'behindert', 'neger', 'nigger', 'nigga', 'kanake', 'zigeuner', 'schwuchtel', 'tunte', 'faggot', 'tranny', 'hitler', 'nazi', 'heilhitl', 'siegheil', 'sieg.heil', 'ss88', 'hh88', 'adolf', 'reich3', 'drittesreich', 'judensau', 'kinderfick', 'paedo', 'porno', 'porn', 'penis', 'pimmel', 'schwanz', 'muschi', 'titten', 'vagina', 'dildo', 'sperma', 'blowjob', 'cumshot', 'bitch', 'cunt', 'pussy', 'whore', 'slut', 'retard', 'vergewalt', 'raping', 'mongol0id', 'spasti', 'kokain', 'cocaine', 'heroin', 'scheisse', 'shit', 'kacke', 'pisser', 'bastard', 'drecksau', 'hurensohn', 'toetet', 'sex'];
// Ganze Namen, die nach offizieller Stelle aussehen
export const RESERVED_NAMES = ['admin', 'administrator', 'support', 'moderator', 'mod', 'team', 'essensplaner', 'claude', 'anthropic', 'official', 'offiziell', 'system', 'root', 'wir'];
const ALLOW_INSIDE = ['essex', 'sussex', 'sextett', 'sexta', 'shiitake', 'shitake'];
/** Liefert einen Grund (Text), wenn der Name nicht geht, sonst ''. */
export function badName(raw = '') {
  const low = String(raw).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
  const leet = low.replace(/0/g, 'o').replace(/1|!|\|/g, 'i').replace(/3/g, 'e').replace(/4|@/g, 'a').replace(/5|\$/g, 's').replace(/7/g, 't').replace(/8/g, 'b');
  const flat = leet.replace(/[^a-z]/g, '');
  const keepDigits = low.replace(/[^a-z0-9]/g, '');
  if (RESERVED_NAMES.includes(low.replace(/[^a-z0-9]/g, '')) || /^(admin|support|moderator|essensplaner|claude)[._]?/.test(low)) return 'Dieser Name ist für das Team reserviert.';
  const hay = [flat, keepDigits, flat.replace(/(.)\1+/g, '$1')];
  for (const st of BAD_NAME_STEMS) {
    const s = st.replace(/[^a-z0-9]/g, '');
    if (hay.some((h) => h.includes(s)) && !ALLOW_INSIDE.some((ok) => hay.some((h) => h.includes(ok)) && ok.includes(s))) return 'Bitte einen freundlichen Namen ohne anstößige Wörter wählen.';
  }
  return '';
}

/** Wochenübersicht: je Tag kcal und Eiweiß pro Person (Mittag + Abend), Kosten für alle Portionen. */
export function weekSummary(days, plan, { overrides = {}, enabled = STORE_KEYS } = {}) {
  const per = days.map((d) => {
    const es = plan.filter((e) => e.date === d && !e.leftover && recipeById(e.recipeId));
    let kcal = 0, protein = 0, cost = 0, veggie = 0;
    for (const e of es) {
      const r = recipeById(e.recipeId);
      const t = recipeTags(r);
      kcal += r.kcal || 0; protein += t.protein; if (t.veggie) veggie++;
      cost += recipeCost(r, e.servings || 2.5, { overrides, enabled, ing: ingOf(r, e) }).total;
    }
    return { date: d, meals: es.length, kcal: Math.round(kcal), protein: Math.round(protein), cost: Math.round(cost * 100) / 100, veggie };
  });
  const withMeals = per.filter((x) => x.meals);
  const sum = (k) => per.reduce((a, x) => a + x[k], 0);
  const avg = (k) => (withMeals.length ? Math.round(withMeals.reduce((a, x) => a + x[k], 0) / withMeals.length) : 0);
  return { days: per, meals: sum('meals'), cost: Math.round(sum('cost') * 100) / 100, kcalAvg: avg('kcal'), proteinAvg: avg('protein'), veggie: sum('veggie') };
}
