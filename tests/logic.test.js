import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { RECIPES, CATALOG } from '../js/data.js';

test('alle Rezept-Zutaten sind im Katalog, kein Schwein', () => {
  for (const r of RECIPES) {
    for (const [name] of r.ing) assert.ok(L.productOf(name), `${r.id}: ${name} fehlt im Katalog`);
    assert.ok(!/schwein|speck|schinken|salami/i.test(JSON.stringify(r)), r.id);
  }
  assert.ok(!CATALOG.some((p) => /schwein|speck|schinken/i.test(p.name)));
});

test('Liste parsen: Text und JSON', () => {
  const a = L.parseInventoryText('- Nudeln 500 g\nEier: 6\nHähnchenbrust, 1 kg\n2 l Milch\nSpaghetti\nSenf 1');
  assert.deepEqual(a.map((x) => [x.name, x.qty, x.unit]), [['Nudeln', 500, 'g'], ['Eier', 6, 'Stk'], ['Hähnchenbrust', 1000, 'g'], ['Milch', 2000, 'ml'], ['Spaghetti', 500, 'g'], ['Senf', 1, 'Stk']]);
  const b = L.parseInventoryText('Hier:\n```json\n[{"name":"Karotten","menge":300,"einheit":"g"},{"name":"Eier","menge":4,"einheit":"Stk"}]\n```');
  assert.deepEqual(b.map((x) => [x.name, x.qty]), [['Karotten', 300], ['Eier', 4]]);
  assert.equal(L.parseInventoryText('Nudeln 2')[0].qty, 1000); // 2 Packungen
});

test('Rezept kochen zieht Vorrat ab und meldet Leeres', () => {
  const r = L.recipeById('nudeln-tomate-versteckt');
  let pantry = L.addToPantry([], [{ name: 'Vollkornnudeln', qty: 250 }, { name: 'Passierte Tomaten', qty: 500 }, { name: 'Karotten', qty: 1000 }]);
  const m = L.recipeMatch(r, pantry, 2.5);
  assert.ok(m.score > 0.4 && m.score < 1);
  assert.ok(m.missing.some((x) => x.name === 'Zucchini'));
  const res = L.consumeRecipe(pantry, r, 2.5);
  assert.equal(L.pantryQty(res.pantry, 'Vollkornnudeln'), 25);
  assert.equal(L.pantryQty(res.pantry, 'Passierte Tomaten'), 125);
  assert.ok(res.emptied.some((e) => e.name === 'Vollkornnudeln'));
  assert.ok(!res.emptied.some((e) => e.name === 'Karotten'));
});

test('günstigster Laden und Packungen', () => {
  const list = L.mergeShopping([], [{ name: 'Hähnchenbrust', qty: 1200 }, { name: 'Kartoffeln', qty: 500 }, { name: 'Senf', qty: 1 }]);
  const plan = L.cheapestPlan(list, { favorite: 'penny' });
  assert.equal(L.packsFor('Hähnchenbrust', 1200), 2);
  assert.equal(plan.byStore.penny.items[0].name, 'Hähnchenbrust');
  assert.equal(plan.byStore.netto.items[0].name, 'Kartoffeln');
  assert.equal(plan.unknown.length, 1);
  assert.ok(Math.abs(plan.total - (2 * 8.49 + 2.69)) < 0.001);
  assert.ok(plan.saving > 0);
  const o = L.cheapestPlan(list, { overrides: { Kartoffeln: { edeka: 1 } } });
  assert.equal(o.byStore.edeka.items[0].name, 'Kartoffeln');
});

test('Coach: Kalorienziel', () => {
  const t = L.calorieTarget({ sex: 'm', age: 37, height: 180, weight: 95, activity: 1.4 });
  assert.equal(t.bmr, 1895);
  assert.equal(t.target, 2150);
  assert.equal(L.calorieTarget({ sex: 'w', age: 35, height: 160, weight: 55, activity: 1.2 }).target, 1200);
  assert.equal(L.goalProgress(95, 90, 85), 0.5);
  assert.equal(L.weeksToGoal(90, 85), 10);
  assert.equal(L.weekDates(0, new Date('2026-12-05T10:00')).join(), '2026-11-30,2026-12-01,2026-12-02,2026-12-03,2026-12-04,2026-12-05,2026-12-06');
});

test('Plan: fehlende Zutaten', () => {
  const plan = [{ recipeId: 'ofen-nuggets', servings: 2, cooked: false }, { recipeId: 'ofen-nuggets', servings: 2, cooked: true }];
  const miss = L.missingForPlan(plan, L.addToPantry([], [{ name: 'Hähnchenbrust', qty: 100 }]));
  assert.equal(miss.find((x) => x.name === 'Hähnchenbrust').qty, 200);
});

test('Spracheingabe: frei gesprochene Liste wird erkannt', () => {
  const by = (t) => Object.fromEntries(L.parseSpokenInventory(t).map((i) => [i.name, i.qty]));
  assert.deepEqual(by('Ich habe 500 Gramm Nudeln, sechs Eier, zwei Packungen Reis und Milch'), { Nudeln: 500, Eier: 6, Reis: 2000, Milch: 1000 });
  // Diktat ohne Kommas
  assert.deepEqual(by('wir haben noch 500 Gramm Nudeln sechs Eier Milch Butter und ein halbes Kilo Hackfleisch'), { Nudeln: 500, Eier: 6, Milch: 1000, Butter: 250, Rinderhackfleisch: 500 });
  // Menge hinter dem Namen, alles klein getippt
  assert.deepEqual(by('nudeln 500 gramm, eier 6, passierte tomaten 2 dosen'), { Nudeln: 500, Eier: 6, 'Passierte Tomaten': 1000 });
  assert.deepEqual(by('nudeln reis butter passierte tomaten'), { Nudeln: 500, Reis: 1000, Butter: 250, 'Passierte Tomaten': 500 });
  assert.deepEqual(by('ein Pfund Butter und 1,5 kg Kartoffeln'), { Butter: 500, Kartoffeln: 1500 });
  assert.deepEqual(L.parseSpokenInventory('ähm also'), []);
});

test('Zuordnung ist streng, Gewicht bei Stück-Artikeln wird umgerechnet', () => {
  const name = (n) => L.findProduct(n)?.name || null;
  assert.equal(name('Gewürzgurken'), null);
  assert.equal(name('Speisestärke'), null);
  assert.equal(name('Weizenmehl'), 'Mehl');
  assert.equal(name('Frischkäse'), null);
  assert.equal(name('Kokosmilch') === 'Milch', false);
  assert.equal(name('Salatgurke'), 'Gurke');
  assert.equal(name('Nudeln Penne'), 'Nudeln');
  assert.equal(name('Bio Karotten'), 'Karotten');
  assert.equal(name('Karotte'), 'Karotten');
  const by = Object.fromEntries(L.parseInventoryText('[{"name":"Gurke","menge":300,"einheit":"g"},{"name":"Gewürzgurken","menge":300,"einheit":"g"},{"name":"Eier","menge":6,"einheit":"Stk"}]').map((i) => [i.name, `${i.qty} ${i.unit}`]));
  assert.deepEqual(by, { Gurke: '1 Stk', Gewürzgurken: '300 g', Eier: '6 Stk' });
  assert.equal(L.sanitizePantry([{ name: 'Gurke', qty: 301, unit: 'Stk' }])[0].qty, 1);
  assert.equal(L.sanitizePantry([{ name: 'Eier', qty: 10, unit: 'Stk' }])[0].qty, 10);
});

test('Vorher-Nachher: neu, geändert, unverändert, nicht mehr gesehen', () => {
  const pantry = [{ id: 'a', name: 'Nudeln', qty: 500, unit: 'g' }, { id: 'b', name: 'Eier', qty: 6, unit: 'Stk' }, { id: 'c', name: 'Milch', qty: 1000, unit: 'ml' }];
  const seen = [{ name: 'Nudeln', qty: 250, unit: 'g' }, { name: 'Eier', qty: 6, unit: 'Stk' }, { name: 'Butter', qty: 250, unit: 'g' }];
  const d = L.pantryDiff(pantry, seen);
  assert.deepEqual(d.added.map((x) => x.name), ['Butter']);
  assert.deepEqual(d.changed.map((x) => [x.name, x.before, x.qty]), [['Nudeln', 500, 250]]);
  assert.deepEqual(d.same.map((x) => x.name), ['Eier']);
  assert.deepEqual(d.gone.map((x) => x.name), ['Milch']);
  const next = L.applyPantryDiff(pantry, { add: d.added, set: d.changed, remove: ['Milch'] });
  assert.deepEqual(Object.fromEntries(next.map((i) => [i.name, i.qty])), { Nudeln: 250, Eier: 6, Butter: 250 });
});

test('Filter: vegetarisch, vegan, viel Eiweiß, One-Pot; kein Fleisch am Knochen', () => {
  const tag = (id) => L.recipeTags(L.recipeById(id));
  assert.equal(tag('chili-sin-carne').vegan, true);
  assert.equal(tag('chili-sin-carne').onepot, true);
  assert.equal(tag('kaesspaetzle-leicht').veggie, true);
  assert.equal(tag('kaesspaetzle-leicht').vegan, false);
  assert.equal(tag('haehnchen-reis-pfanne').veggie, false);
  assert.equal(tag('linsen-bolognese').vegan, true);
  assert.equal(tag('puten-geschnetzeltes').highProtein, true);
  assert.ok(!RECIPES.some((r) => /wings|schenkel|keule|rind|hack/i.test(JSON.stringify(r.ing)) && !['chili-con-carne', 'zwiebelrostbraten-spaetzle'].includes(r.id)), 'Rind nur mager und ausdrücklich gewünscht (Chili, Rostbraten aus Hüftsteak)');
  assert.ok(RECIPES.filter((r) => r.salad).length >= 3);
  assert.ok(RECIPES.filter((r) => L.recipeTags(r).vegan).length >= 6);
});

test('Clever kochen: mittags schnell oder Reste, Kind jeden Tag dabei, abwechslungsreich', () => {
  const days = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'];
  const plan = L.autoPlan({ days, servings: 3, clever: true });
  assert.equal(plan.length, 14);
  for (const d of days) {
    const day = plan.filter((e) => e.date === d);
    assert.ok(day.some((e) => L.recipeById(e.recipeId).kid), `Kind isst ${d} mit`);
    const lunch = day.find((e) => e.slot === 'Mittag');
    assert.ok(lunch.leftover || L.recipeById(lunch.recipeId).time <= 20, `Mittag ${d} schnell oder Reste`);
  }
  const doubles = plan.filter((e) => e.double);
  assert.ok(doubles.length >= 3);
  for (const e of doubles) {
    assert.ok(L.recipeById(e.recipeId).reheat);
    assert.equal(e.servings, 6);
    const i = days.indexOf(e.date);
    const lo = plan.find((x) => x.date === days[i + 1] && x.slot === 'Mittag');
    assert.ok(lo.leftover && lo.recipeId === e.recipeId);
  }
  const cooked = plan.filter((e) => !e.leftover).map((e) => e.recipeId);
  assert.equal(new Set(cooked).size, cooked.length, 'kein Gericht doppelt gekocht');
  assert.ok(cooked.some((id) => L.recipeById(id).salad), 'Salat dabei');
  assert.ok(cooked.some((id) => L.recipeById(id).fastfood), 'Fast Food dabei');
  // Reste brauchen keine Zutaten
  const need = L.missingForPlan(plan, []);
  const onlyCooked = L.missingForPlan(plan.filter((e) => !e.leftover), []);
  assert.deepEqual(need, onlyCooked);
});

test('Neue Gerichte: veganer Burger und Falafel vegan, Maultaschen vegetarisch und kindertauglich', () => {
  assert.ok(L.recipeTags(L.recipeById('veggie-burger')).vegan);
  assert.ok(L.recipeTags(L.recipeById('falafel-wrap')).vegan);
  const m = L.recipeById('maultaschen-bruehe');
  assert.ok(L.recipeTags(m).veggie && !L.recipeTags(m).vegan && m.kid && m.reheat);
  assert.equal(L.findProduct('vegetarische Maultaschen')?.name, 'Gemüse-Maultaschen');
  assert.equal(L.findProduct('Burger Buns')?.name, 'Burgerbrötchen');
});

test('Improvisieren und Mengen über mehrere Gerichte zusammenrechnen', () => {
  const chili = L.recipeById('chili-con-carne');
  const pantry = [{ name: 'Weiße Bohnen', qty: 800, unit: 'g' }, { name: 'Zwiebeln', qty: 1000, unit: 'g' }];
  const tips = Object.fromEntries(L.improvise(chili, pantry, 3).map((x) => [x.name, x]));
  assert.equal(tips['Kidneybohnen'].alt, 'Weiße Bohnen');
  assert.ok(tips['Mais'].optional);
  assert.ok(!tips['Zwiebeln'], 'Zwiebeln sind da');
  assert.ok(!tips['Rinderhackfleisch'].optional);
  // Zwei Gerichte mit Kidneybohnen: Liste wächst mit
  const plan = [{ recipeId: 'chili-con-carne', servings: 3 }, { recipeId: 'chili-sin-carne', servings: 3 }];
  const d1 = L.shoppingDelta(plan.slice(0, 1), [], []);
  let list = L.mergeShopping([], d1, 'sum');
  assert.equal(list.find((i) => i.name === 'Kidneybohnen').qty, 300);
  const d2 = L.shoppingDelta(plan, [], list);
  assert.equal(d2.find((i) => i.name === 'Kidneybohnen').qty, 375);
  list = L.mergeShopping(list, d2, 'sum');
  assert.equal(list.find((i) => i.name === 'Kidneybohnen').qty, 675);
  assert.equal(L.shoppingDelta(plan, [], list).length, 0, 'nichts doppelt');
});

test('Einkaufsliste nach Gängen, Lieblingsgerichte und Abgelehntes beim Planen', () => {
  const sorted = L.byAisle([{ name: 'Erbsen (TK)' }, { name: 'Milch' }, { name: 'Karotten' }, { name: 'Nudeln' }]).map((x) => x.name);
  assert.deepEqual(sorted, ['Karotten', 'Nudeln', 'Milch', 'Erbsen (TK)']);
  const days = ['2026-12-07', '2026-12-08', '2026-12-09'];
  const plan = L.autoPlan({ days, servings: 3, avoid: ['wrap-pizza', 'gemuesesuppe'], favs: ['falafel-wrap'] });
  assert.ok(!plan.some((e) => ['wrap-pizza', 'gemuesesuppe'].includes(e.recipeId)));
  assert.ok(plan.some((e) => e.recipeId === 'falafel-wrap'));
});

test('App-Version und Service-Worker-Version stimmen überein', async () => {
  const { readFileSync } = await import('node:fs');
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8').match(/APP_VERSION = '([^']+)'/)[1];
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8').match(/VERSION = '([^']+)'/)[1];
  assert.equal(app, sw);
});

test('Sorten behalten ihren Namen, zählen aber für Rezepte; Neues kommt zuerst', () => {
  assert.equal(L.canonicalName('Bio Feldsalat'), 'Feldsalat');
  assert.equal(L.kindOf('Feldsalat'), 'Blattsalat');
  assert.equal(L.canonicalName('Salat'), 'Blattsalat');
  const now = Date.now();
  const pantry = [{ name: 'Feldsalat', qty: 150, unit: 'g', added: now - 36e5 }, { name: 'Eier', qty: 6, unit: 'Stk', added: now - 9e8 }];
  assert.equal(L.pantryQty(pantry, 'Blattsalat'), 150);
  const { meals, covered } = L.nextMeals({ pantry, plan: [], servings: 2, focus: ['Feldsalat'], now: new Date('2026-12-05T10:00') });
  assert.equal(meals.length, 4);
  assert.deepEqual(covered, ['Blattsalat']);
  assert.ok(meals[0].uses.includes('Feldsalat'));
  assert.ok(meals.filter((m) => m.uses.length).length <= 2, 'eine Packung reicht nicht für 4 Salat-Mahlzeiten');
  assert.equal(new Set(meals.map((m) => m.recipe.id)).size, 4);
});

test('Bon: Joghurt mit der Ecke wird kein Naturjoghurt, Symbole passen', () => {
  const r = L.receiptItems({ laden: 'penny', artikel: [
    { bon: 'Müller Ecke 150g', name: 'Joghurt mit der Ecke', menge: 4, einheit: 'Stk', preis_gesamt: 1.32, packung: '150 g', basis: false },
    { bon: 'JOG.M.D.ECKE', name: 'Joghurt', menge: 2, einheit: 'Stk', preis_gesamt: 0.66, packung: '150 g' },
    { bon: 'NATURJOGHURT3,5%', name: 'Naturjoghurt', menge: 1, einheit: 'Stk', preis_gesamt: 0.89, packung: '500 g', basis: true }] });
  assert.equal(r.items[0].name, 'Joghurt mit der Ecke'); assert.equal(r.items[0].qty, 4); assert.equal(r.items[0].unit, 'Stk');
  assert.equal(r.items[1].unit, 'Stk'); assert.equal(r.items[1].qty, 2);
  assert.equal(r.items[2].unit, 'g'); assert.equal(r.items[2].qty, 500);
  assert.equal(L.emojiFor('Desperados Bier'), '🍺'); assert.equal(L.emojiFor('Wagner Pizza'), '🍕'); assert.equal(L.emojiFor('Schmand 24%'), '🥛');
  assert.equal(L.emojiFor('Erdnusslocken'), '🥨'); assert.equal(L.emojiFor('Apfelmark'), '🍎'); assert.equal(L.emojiFor('Basmatireis'), '🍚');
});

test('Küchen-Vorlieben heben passende Rezepte nach oben', () => {
  const r = L.recipeById('linsen-spaetzle');
  assert.ok(L.cuisinesOf(r).includes('schwaebisch'));
  assert.equal(L.cuisineBoost(r, []), 0);
  assert.ok(L.cuisineBoost(r, ['schwaebisch']) > 0);
  const top = L.rankRecipes([], 2.5, { meal: 'Hauptgericht', likes: ['mexikanisch'] }).slice(0, 3).map((x) => x.recipe.id);
  assert.ok(top.some((id) => L.cuisinesOf(L.recipeById(id)).includes('mexikanisch')));
  const parsed = L.parseCustomRecipes({ rezepte: [{ name: 'Test', kueche: ['italienisch', 'quatsch'], zutaten: [['Nudeln', 100], ['Passierte Tomaten', 100]] }] });
  assert.deepEqual(parsed[0].cuisines, ['italienisch']);
});

test('Cheat Day: abends etwas Fertiges, sonst nie in den Vorschlägen', () => {
  assert.ok(!L.rankRecipes([], 2.5).some((x) => x.recipe.cheat));
  const days = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'];
  const plan = L.autoPlan({ days, pantry: [{ id: 'a', name: 'Wagner Pizza', qty: 1, unit: 'Stk' }], servings: 2.5, cheatDay: 6 });
  const sat = plan.find((e) => e.date === '2026-12-12' && e.slot === 'Abend');
  assert.ok(sat.cheat && L.recipeById(sat.recipeId).cheat);
  assert.ok(!plan.some((e) => e.date !== '2026-12-12' && L.recipeById(e.recipeId).cheat));
  assert.ok(!plan.find((e) => e.date === '2026-12-13' && e.slot === 'Mittag')?.leftover || !plan.find((e) => e.date === '2026-12-12' && e.slot === 'Abend').double);
  const ready = L.readyMeals([{ id: 'a', name: 'Wagner Pizza', qty: 1, unit: 'Stk' }, { id: 'b', name: 'Passierte Tomaten', qty: 500, unit: 'g' }]);
  assert.deepEqual(ready.map((i) => i.name), ['Wagner Pizza']);
  const rr = L.readyRecipe(ready[0], 2.5);
  assert.equal(L.needQty(rr.ing[0][0], rr.ing[0][1], 2.5), 1);
});

test('Kosten pro Portion: Anteil, nicht ganze Packungen', () => {
  const r = L.recipeById('linsen-spaetzle');
  const c = L.recipeCost(r, 2.5);
  assert.ok(c.perPortion > 0.3 && c.perPortion < 5, String(c.perPortion));
  assert.ok(c.known > 0.8);
  const cheaper = L.recipeCost(r, 2.5, { overrides: Object.fromEntries(r.ing.map(([n]) => [n, { penny: 0.01, netto: 0.01, edeka: 0.01 }])) });
  assert.ok(cheaper.total < c.total);
});

test('Zutat tauschen: Falafel → Kichererbsen passt Rezept an', () => {
  const r = L.recipeById('falafel-wrap');
  const s = L.withSwap(r, { Falafel: 'Kichererbsen' });
  assert.ok(s.ing.some(([n]) => n === 'Kichererbsen') && !s.ing.some(([n]) => n === 'Falafel'));
  assert.ok(s.kcal < r.kcal);
  assert.ok(s.steps[0].includes('Airfryer') && !s.steps.join(' ').includes('Falafel'));
  assert.ok(!L.withSwap(r, { Hummus: '' }).ing.some(([n]) => n === 'Hummus'));
  const a = L.altsFor(r, 'Falafel', [{ name: 'Tofu', qty: 400 }]);
  assert.equal(a.alts[0].name, 'Tofu');
  assert.deepEqual(L.ingOf(r, { swap: { Falafel: 'Tofu' } }).find(([n]) => n === 'Tofu'), ['Tofu', 100]);
});

test('Wischen: links gewischt rutscht nach hinten, Geschmack wird gelernt', () => {
  const now = Date.now();
  L.setSwipes([]);
  const id = L.rankRecipes([], 2, { meal: 'Hauptgericht' })[0].recipe.id;
  const rank = () => L.rankRecipes([], 2, { meal: 'Hauptgericht' }).findIndex((x) => x.recipe.id === id);
  L.setSwipes([]); const before = rank();
  L.setSwipes([{ id, yes: false, at: now }]); const after = rank();
  assert.ok(after > before);
  const p = L.tasteProfile([{ id: 'haehnchen-wraps', yes: true, at: now }]);
  assert.ok(Object.values(p).some((v) => v > 0));
  assert.ok(!L.swipeDeck(L.rankRecipes([], 2, {}), [{ id, yes: false, at: now }], 50).some((x) => x.recipe.id === id));
  L.setSwipes([]);
});

test('Sparbericht: Rabatt, Preis unter Normalpreis, Gerettet, Weggeworfen', () => {
  const ref = CATALOG.find((p) => p.name === 'Gurke').p[1];
  const priceLog = [
    { name: 'Gurke', store: 'penny', price: Math.round(ref * 0.5 * 100) / 100, date: '2026-12-02', src: 'bon', n: 2 },
    { name: 'Milch', store: 'penny', price: 0.99, date: '2026-12-03', src: 'bon', save: 0.4 },
    { name: 'Milch', store: 'penny', price: 0.5, date: '2026-12-03', src: 'hand' }, // Handpreis zählt nicht
  ];
  const saveLog = [
    { kind: 'rescue', date: '2026-12-04', name: 'Champignons', eur: 1.2 },
    { kind: 'waste', date: '2026-12-05', name: 'Blattsalat', eur: 1 },
    { kind: 'waste', date: '2026-11-10', name: 'Blattsalat', eur: 3 },
  ];
  const r = L.savingsReport({ priceLog, saveLog }, '2026-12');
  assert.equal(r.offers.length, 2);
  assert.equal(r.offers.find((x) => x.name === 'Milch').eur, 0.4);
  assert.ok(Math.abs(r.offers.find((x) => x.name === 'Gurke').eur - (ref - Math.round(ref * 0.5 * 100) / 100) * 2) < 0.02);
  assert.equal(r.rescueEur, 1.2);
  assert.equal(r.wasteEur, 1);
  assert.equal(r.lessWaste, 2);
  assert.ok(Math.abs(r.total - (r.offerEur + 1.2 + 2)) < 0.01);
  assert.equal(r.hist.length, 6);
  assert.equal(r.hist[5].ym, '2026-12');
  assert.deepEqual(r.oftenWasted, [{ name: 'Blattsalat', n: 2 }]);
  assert.equal(L.monthShift('2026-01', -1), '2025-12');
  assert.ok(L.savingsReport({}, '2026-12').empty);
});

test('Gerettet: nur was bald verdirbt', () => {
  const now = Date.parse('2026-12-05T12:00:00');
  const pantry = [{ id: 'a', name: 'Champignons', qty: 250, unit: 'g', added: now - 3 * 864e5 }, { id: 'b', name: 'Nudeln', qty: 500, unit: 'g', added: now - 30 * 864e5 }];
  const out = L.rescuedFrom(pantry, [['Champignons', 200], ['Nudeln', 250]], { now, date: '2026-12-05' });
  assert.equal(out.length, 1);
  assert.equal(out[0].name, 'Champignons');
  assert.equal(out[0].qty, 200);
  assert.ok(out[0].eur > 0);
});

test('Kochmodus: Zeiten und Zutaten im Schritt', () => {
  assert.deepEqual(L.stepTimers('Zwiebel andünsten, passierte Tomaten dazu, 10 Minuten köcheln, salzen.').map((t) => [t.sec, t.label]), [[600, 'Köcheln']]);
  assert.equal(L.stepTimers('Alles 20–25 Minuten backen, einmal wenden.')[0].sec, 1500);
  assert.equal(L.stepTimers('1 Std ziehen lassen')[0].sec, 3600);
  assert.equal(L.stepTimers('30 Sek. mixen')[0].sec, 30);
  assert.equal(L.stepTimers('Ofen auf 220 °C vorheizen.').length, 0);
  const ing = L.stepIngredients('Zwiebel fein würfeln und in Öl andünsten, passierte Tomaten dazu.', [['Zwiebeln', 0.5], ['Passierte Tomaten', 200], ['Nudeln', 100]], 2);
  assert.deepEqual(ing.map((x) => x.name), ['Zwiebeln', 'Passierte Tomaten']);
});

test('Nicknames: anstößige und reservierte Namen werden abgelehnt, normale nicht', () => {
  for (const n of ['f1ck3r', 'h1tl3r', 'f.u.c.k', 'hurensohn', 'admin', 'essensplaner_team']) assert.ok(L.badName(n), n);
  for (const n of ['kochfamilie_w', 'klasse.kueche', 'torpedo_koch', 'grapefruit', 'shiitake.fan', 'sussex_kocht', 'dickerkoch', 'opferlamm']) assert.equal(L.badName(n), '', n);
});

test('Ansagen: Stückzahl bei Gemüse in Gramm wird je Stück gerechnet', () => {
  const it = L.parseSpokenInventory('drei Tomaten, eine Zwiebel, zwei Gurken und 500 Gramm Nudeln');
  const q = Object.fromEntries(it.map((x) => [x.name, x.qty]));
  assert.equal(q.Tomaten, 300); assert.equal(q.Zwiebeln, 100); assert.equal(q.Gurke, 2); assert.equal(q.Nudeln, 500);
});

test('v60: ein Laden, zwei nur ab 20 % Ersparnis; Aldi hat Schätzpreis', async () => {
  const L = await import('../js/logic.js');
  assert.ok(L.STORE_KEYS.includes('aldi'));
  const p = L.productOf('Nudeln');
  assert.equal(L.basePrice(p, 'aldi'), p.p[1]);
  const list = [{ id: 'a', name: 'Nudeln', qty: 500 }, { id: 'b', name: 'Gurke', qty: 1 }];
  const one = L.chooseStores(list, {});
  assert.equal(one.stores.length, 1);
  // großes Angebot nur bei Edeka für Nudeln, kleines Teil -> trotzdem ein Laden, wenn < 20 %
  const day = L.isoDate();
  const offers = { items: [{ name: 'Nudeln', store: 'edeka', price: 0.01, from: day, until: day }] };
  const big = [{ id: 'a', name: 'Nudeln', qty: 5000 }, { id: 'b', name: 'Hähnchenbrust', qty: 200 }];
  const c = L.chooseStores(big, { offers, day });
  if (c.two.gain > 0.2) assert.equal(c.stores.length, 2); else assert.equal(c.stores.length, 1);
  const plan = L.cheapestPlan(big, { offers, day, oneStore: true });
  assert.ok(plan.order.length <= 2 && plan.choice);
});
