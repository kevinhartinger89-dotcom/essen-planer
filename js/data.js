// Stammdaten: Produkte, Schätzpreise und Rezepte.
// PREISE SIND SCHÄTZUNGEN (Stand Dez. 2026, aus typischen Prospekt-/Regalpreisen),
// keine Live-Preise. Sie lassen sich in der App unter Einstellungen > Preise anpassen.

export const STORES = {
  edeka: { name: 'Edeka', color: '#FFD400', text: '#1d3f8f' },
  penny: { name: 'Penny', color: '#CD1719', text: '#fff' },
  netto: { name: 'Netto', color: '#FFE500', text: '#d3001c' },
};

// unit: g | ml | Stk  ·  pack: Packungsgröße  ·  p: Preis je Packung [Edeka, Penny, Netto]
export const CATALOG = [
  { name: 'Hähnchenbrust', cat: 'Fleisch & Fisch', unit: 'g', pack: 1000, p: [9.99, 8.49, 8.49], emoji: '🍗', kcal100: 110 },
  { name: 'Hähnchenschenkel', cat: 'Fleisch & Fisch', unit: 'g', pack: 1000, p: [4.99, 3.99, 3.99], emoji: '🍗', kcal100: 180 },
  { name: 'Chicken Nuggets', cat: 'Tiefkühl', unit: 'g', pack: 750, p: [4.49, 3.49, 3.49], emoji: '🍗', kcal100: 250, alias: ['nuggets', 'hähnchen nuggets'] },
  { name: 'Rinderhackfleisch', cat: 'Fleisch & Fisch', unit: 'g', pack: 500, p: [4.99, 4.29, 4.29], emoji: '🥩', kcal100: 220, alias: ['hackfleisch', 'rinderhack', 'hack'] },
  { name: 'Lachs (TK)', cat: 'Tiefkühl', unit: 'g', pack: 250, p: [4.99, 3.99, 3.99], emoji: '🐟', kcal100: 200, alias: ['lachs', 'lachsfilet'] },
  { name: 'Nudeln', cat: 'Trocken', unit: 'g', pack: 500, p: [1.29, 0.89, 0.89], emoji: '🍝', kcal100: 355, alias: ['spaghetti', 'penne', 'fusilli', 'pasta', 'makkaroni'] },
  { name: 'Vollkornnudeln', cat: 'Trocken', unit: 'g', pack: 500, p: [1.49, 1.19, 1.19], emoji: '🍝', kcal100: 340 },
  { name: 'Reis', cat: 'Trocken', unit: 'g', pack: 1000, p: [2.29, 1.79, 1.79], emoji: '🍚', kcal100: 350, alias: ['basmatireis', 'langkornreis'] },
  { name: 'Haferflocken', cat: 'Trocken', unit: 'g', pack: 500, p: [0.99, 0.69, 0.69], emoji: '🥣', kcal100: 370 },
  { name: 'Rote Linsen', cat: 'Trocken', unit: 'g', pack: 500, p: [1.99, 1.49, 1.49], emoji: '🫘', kcal100: 340, alias: ['linsen'] },
  { name: 'Paniermehl', cat: 'Trocken', unit: 'g', pack: 400, p: [1.29, 0.79, 0.79], emoji: '🍞', kcal100: 360, alias: ['semmelbrösel'] },
  { name: 'Gemüsebrühe', cat: 'Trocken', unit: 'g', pack: 150, p: [1.49, 0.99, 0.99], emoji: '🧂', kcal100: 200, alias: ['brühe'] },
  { name: 'Passierte Tomaten', cat: 'Konserven', unit: 'g', pack: 500, p: [0.99, 0.69, 0.69], emoji: '🍅', kcal100: 30, alias: ['tomatensauce', 'passata', 'tomaten passiert'] },
  { name: 'Tomatenmark', cat: 'Konserven', unit: 'g', pack: 200, p: [0.99, 0.65, 0.65], emoji: '🍅', kcal100: 90 },
  { name: 'Kichererbsen', cat: 'Konserven', unit: 'g', pack: 400, p: [1.19, 0.79, 0.79], emoji: '🫘', kcal100: 120 },
  { name: 'Mais', cat: 'Konserven', unit: 'g', pack: 300, p: [1.19, 0.89, 0.89], emoji: '🌽', kcal100: 80 },
  { name: 'Kokosmilch', cat: 'Konserven', unit: 'ml', pack: 400, p: [1.79, 1.29, 1.29], emoji: '🥥', kcal100: 170 },
  { name: 'Olivenöl', cat: 'Trocken', unit: 'ml', pack: 500, p: [5.99, 4.99, 4.99], emoji: '🫒', kcal100: 820, alias: ['öl', 'rapsöl'] },
  { name: 'Kartoffeln', cat: 'Obst & Gemüse', unit: 'g', pack: 2500, p: [3.49, 2.79, 2.69], emoji: '🥔', kcal100: 75 },
  { name: 'Zwiebeln', cat: 'Obst & Gemüse', unit: 'g', pack: 1000, p: [1.49, 1.19, 1.19], emoji: '🧅', kcal100: 30, alias: ['zwiebel'] },
  { name: 'Knoblauch', cat: 'Obst & Gemüse', unit: 'Stk', pack: 3, p: [0.99, 0.89, 0.89], emoji: '🧄', kcal100: 0 },
  { name: 'Karotten', cat: 'Obst & Gemüse', unit: 'g', pack: 1000, p: [1.29, 0.99, 0.99], emoji: '🥕', kcal100: 36, alias: ['möhren', 'karotte', 'möhre'] },
  { name: 'Zucchini', cat: 'Obst & Gemüse', unit: 'g', pack: 500, p: [1.49, 1.29, 1.29], emoji: '🥒', kcal100: 20 },
  { name: 'Paprika', cat: 'Obst & Gemüse', unit: 'Stk', pack: 3, p: [2.49, 1.99, 1.99], emoji: '🫑', kcal100: 0 },
  { name: 'Brokkoli', cat: 'Obst & Gemüse', unit: 'g', pack: 500, p: [1.79, 1.49, 1.49], emoji: '🥦', kcal100: 35 },
  { name: 'Gurke', cat: 'Obst & Gemüse', unit: 'Stk', pack: 1, p: [0.79, 0.59, 0.59], emoji: '🥒', kcal100: 0 },
  { name: 'Bananen', cat: 'Obst & Gemüse', unit: 'g', pack: 1000, p: [1.99, 1.49, 1.49], emoji: '🍌', kcal100: 90, alias: ['banane'] },
  { name: 'Äpfel', cat: 'Obst & Gemüse', unit: 'g', pack: 1000, p: [2.49, 1.99, 1.99], emoji: '🍎', kcal100: 55, alias: ['apfel'] },
  { name: 'Erbsen (TK)', cat: 'Tiefkühl', unit: 'g', pack: 1000, p: [1.99, 1.49, 1.49], emoji: '🫛', kcal100: 80, alias: ['erbsen'] },
  { name: 'Spinat (TK)', cat: 'Tiefkühl', unit: 'g', pack: 750, p: [1.79, 1.29, 1.29], emoji: '🥬', kcal100: 25, alias: ['spinat'] },
  { name: 'Eier', cat: 'Kühlregal', unit: 'Stk', pack: 10, p: [2.99, 2.49, 2.49], emoji: '🥚', kcal100: 0, alias: ['ei'] },
  { name: 'Milch', cat: 'Kühlregal', unit: 'ml', pack: 1000, p: [1.19, 0.99, 0.99], emoji: '🥛', kcal100: 48 },
  { name: 'Magerquark', cat: 'Kühlregal', unit: 'g', pack: 500, p: [1.29, 0.99, 0.99], emoji: '🥛', kcal100: 68, alias: ['quark'] },
  { name: 'Naturjoghurt', cat: 'Kühlregal', unit: 'g', pack: 500, p: [1.19, 0.79, 0.79], emoji: '🥛', kcal100: 65, alias: ['joghurt'] },
  { name: 'Reibekäse', cat: 'Kühlregal', unit: 'g', pack: 200, p: [2.29, 1.79, 1.79], emoji: '🧀', kcal100: 300, alias: ['käse', 'gouda'] },
  { name: 'Vollkornbrot', cat: 'Brot', unit: 'g', pack: 500, p: [1.99, 1.49, 1.49], emoji: '🍞', kcal100: 220, alias: ['brot'] },
  { name: 'Vollkorn-Wraps', cat: 'Brot', unit: 'Stk', pack: 6, p: [2.29, 1.79, 1.79], emoji: '🌯', kcal100: 0, alias: ['wraps', 'tortilla'] },
];

// Ungefähre kcal je Stück für Stück-Artikel
export const KCAL_PER_PIECE = { Eier: 80, Paprika: 40, Knoblauch: 4, Gurke: 20, 'Vollkorn-Wraps': 180 };

// Mengen je 1 Portion (Erwachsener). kcal = Schätzung je Erwachsenen-Portion.
// kid: true = das Kind isst es so (Nudeln, Nuggets, Tomatensauce, Suppe).
// img: Suchbegriff für Inspirationsbilder (TheMealDB), imgFallback: Hauptzutat.
export const RECIPES = [
  {
    id: 'nudeln-tomate-versteckt', name: 'Nudeln mit Tomatensauce & verstecktem Gemüse', kcal: 450, time: 25, kid: true, meal: 'Hauptgericht',
    img: 'Arrabiata', imgFallback: 'Penne_Rigate', emoji: '🍝',
    kidTip: 'Gemüse fein pürieren, dann sieht die Sauce aus wie immer.',
    ing: [['Vollkornnudeln', 90], ['Passierte Tomaten', 150], ['Karotten', 50], ['Zucchini', 50], ['Zwiebeln', 30], ['Olivenöl', 5]],
    steps: ['Zwiebel, Karotte und Zucchini fein würfeln und in Öl 5 Minuten andünsten.', 'Passierte Tomaten dazu, 10 Minuten köcheln, salzen und fein pürieren.', 'Nudeln nach Packung kochen und mit der Sauce mischen.'],
  },
  {
    id: 'ofen-nuggets', name: 'Knusprige Ofen-Nuggets mit Kartoffelspalten', kcal: 480, time: 35, kid: true, meal: 'Hauptgericht',
    img: 'Chicken Parmentier', imgFallback: 'Chicken_Breast', emoji: '🍗',
    kidTip: 'Wie gekaufte Nuggets, nur mit viel weniger Fett. Tomatensauce zum Dippen.',
    ing: [['Hähnchenbrust', 150], ['Paniermehl', 25], ['Eier', 0.5], ['Kartoffeln', 200], ['Olivenöl', 5]],
    steps: ['Ofen auf 220 °C (Umluft 200 °C) vorheizen.', 'Kartoffeln in Spalten schneiden, mit Öl und Salz aufs Blech.', 'Hähnchen in Stücke schneiden, durch verquirltes Ei und Paniermehl ziehen.', 'Alles 20–25 Minuten backen, einmal wenden.'],
  },
  {
    id: 'gemuesesuppe', name: 'Bunte Gemüsesuppe mit Buchstabennudeln', kcal: 260, time: 30, kid: true, meal: 'Suppe',
    img: 'Vegetable Soup', imgFallback: 'Carrots', emoji: '🥣',
    kidTip: 'Mit Buchstabennudeln wird es zum Spiel.',
    ing: [['Karotten', 80], ['Kartoffeln', 100], ['Zucchini', 60], ['Erbsen (TK)', 40], ['Nudeln', 30], ['Gemüsebrühe', 5], ['Zwiebeln', 30]],
    steps: ['Gemüse klein würfeln.', 'Zwiebel kurz andünsten, Gemüse und 400 ml Wasser je Portion mit Brühe dazugeben.', '15 Minuten köcheln, Nudeln und Erbsen dazu und weitere 8 Minuten garen.'],
  },
  {
    id: 'haehnchen-reis-pfanne', name: 'Hähnchen-Reis-Pfanne mit Paprika & Brokkoli', kcal: 480, time: 30, kid: false, meal: 'Hauptgericht',
    img: 'Chicken Handi', imgFallback: 'Chicken_Breast', emoji: '🍛',
    kidTip: 'Für das Kind: Reis und Hähnchen pur mit etwas Tomatensauce.',
    ing: [['Hähnchenbrust', 150], ['Reis', 70], ['Paprika', 0.5], ['Brokkoli', 100], ['Olivenöl', 5]],
    steps: ['Reis nach Packung kochen.', 'Hähnchen in Streifen braten, herausnehmen.', 'Paprika und Brokkoli 5 Minuten braten, Hähnchen und Reis unterheben, würzen.'],
  },
  {
    id: 'haehnchen-wraps', name: 'Hähnchen-Wraps mit Joghurt-Dip', kcal: 430, time: 20, kid: false, meal: 'Hauptgericht',
    img: 'Wrap', imgFallback: 'Chicken', emoji: '🌯',
    kidTip: 'Für das Kind: Wrap nur mit Hähnchen und Mais.',
    ing: [['Hähnchenbrust', 120], ['Vollkorn-Wraps', 1], ['Paprika', 0.5], ['Mais', 30], ['Naturjoghurt', 50], ['Gurke', 0.25]],
    steps: ['Hähnchen in Streifen scharf anbraten, würzen.', 'Paprika und Gurke in Streifen schneiden.', 'Joghurt mit Salz, Pfeffer und etwas Knoblauch verrühren.', 'Wraps kurz erwärmen, füllen und rollen.'],
  },
  {
    id: 'tomatensuppe', name: 'Cremige Tomatensuppe mit Brot', kcal: 300, time: 20, kid: true, meal: 'Suppe',
    img: 'Tomato Soup', imgFallback: 'Tomatoes', emoji: '🍅',
    kidTip: 'Mit ein paar Nudeln in der Suppe isst das Kind mit.',
    ing: [['Passierte Tomaten', 250], ['Zwiebeln', 30], ['Karotten', 50], ['Gemüsebrühe', 5], ['Milch', 30], ['Vollkornbrot', 50]],
    steps: ['Zwiebel und Karotte würfeln und andünsten.', 'Tomaten und 150 ml Wasser mit Brühe dazu, 12 Minuten köcheln.', 'Pürieren, Milch einrühren, mit Brot servieren.'],
  },
  {
    id: 'linsen-dal', name: 'Rote-Linsen-Dal mit Reis', kcal: 470, time: 30, kid: false, meal: 'Hauptgericht',
    img: 'Dal', imgFallback: 'Red_Lentils', emoji: '🍲',
    kidTip: 'Mild würzen. Viele Kinder mögen es wie eine dicke Suppe.',
    ing: [['Rote Linsen', 60], ['Kokosmilch', 50], ['Passierte Tomaten', 100], ['Zwiebeln', 30], ['Reis', 50]],
    steps: ['Zwiebel andünsten, mit Curry würzen.', 'Linsen, Tomaten, Kokosmilch und 200 ml Wasser je Portion dazu.', '15 Minuten köcheln, dazu Reis.'],
  },
  {
    id: 'bolognese-rind', name: 'Rinder-Bolognese mit viel Gemüse', kcal: 560, time: 35, kid: true, meal: 'Hauptgericht',
    img: 'Spaghetti Bolognese', imgFallback: 'Minced_Beef', emoji: '🍝',
    kidTip: 'Klassiker: Nudeln mit Tomatensauce, nur mit Hack.',
    ing: [['Rinderhackfleisch', 100], ['Nudeln', 90], ['Passierte Tomaten', 150], ['Karotten', 50], ['Zwiebeln', 30]],
    steps: ['Hack krümelig braten, Zwiebel und fein geraspelte Karotte dazu.', 'Tomaten dazu, 15 Minuten köcheln, würzen.', 'Mit Nudeln servieren.'],
  },
  {
    id: 'ofen-haehnchen-gemuese', name: 'Hähnchenschenkel mit Ofengemüse', kcal: 520, time: 50, kid: false, meal: 'Hauptgericht',
    img: 'Roast Chicken', imgFallback: 'Chicken_Legs', emoji: '🍗',
    kidTip: 'Fleisch vom Knochen lösen, mit Kartoffeln servieren.',
    ing: [['Hähnchenschenkel', 250], ['Kartoffeln', 200], ['Karotten', 100], ['Zucchini', 100], ['Olivenöl', 5]],
    steps: ['Ofen auf 200 °C vorheizen.', 'Gemüse grob schneiden, mit Öl, Salz und Paprikapulver mischen.', 'Schenkel würzen und aufs Gemüse legen, 40–45 Minuten backen.'],
  },
  {
    id: 'omelett-spinat', name: 'Spinat-Käse-Omelett mit Vollkornbrot', kcal: 380, time: 15, kid: false, meal: 'Hauptgericht',
    img: 'Omelette', imgFallback: 'Eggs', emoji: '🍳',
    kidTip: 'Für das Kind: Omelett ohne Spinat, in Streifen geschnitten.',
    ing: [['Eier', 2], ['Spinat (TK)', 100], ['Reibekäse', 20], ['Vollkornbrot', 50]],
    steps: ['Spinat auftauen und gut ausdrücken.', 'Eier verquirlen, würzen, Spinat unterheben.', 'In der Pfanne stocken lassen, Käse darüber, zusammenklappen.'],
  },
  {
    id: 'lachs-reis-brokkoli', name: 'Lachs mit Reis & Brokkoli', kcal: 500, time: 25, kid: false, meal: 'Hauptgericht',
    img: 'Salmon', imgFallback: 'Salmon', emoji: '🐟',
    kidTip: 'Für das Kind: Reis mit Tomatensauce und Brokkoli-„Bäumchen“.',
    ing: [['Lachs (TK)', 125], ['Reis', 60], ['Brokkoli', 150]],
    steps: ['Reis kochen.', 'Lachs bei 200 °C 15–18 Minuten im Ofen garen.', 'Brokkoli 5 Minuten dämpfen, alles mit Zitrone servieren.'],
  },
  {
    id: 'haehnchen-nudelsuppe', name: 'Hähnchen-Nudelsuppe', kcal: 300, time: 35, kid: true, meal: 'Suppe',
    img: 'Chicken Noodle', imgFallback: 'Chicken', emoji: '🍜',
    kidTip: 'Sieht aus wie Gemüsesuppe, macht aber satter.',
    ing: [['Hähnchenbrust', 80], ['Nudeln', 30], ['Karotten', 80], ['Erbsen (TK)', 30], ['Gemüsebrühe', 5], ['Zwiebeln', 30]],
    steps: ['Hähnchen in Brühe (400 ml je Portion) 15 Minuten garen, herausnehmen und zerzupfen.', 'Karotten und Zwiebel in die Brühe, 10 Minuten köcheln.', 'Nudeln und Erbsen dazu, 8 Minuten garen, Hähnchen zurück in den Topf.'],
  },
  {
    id: 'kichererbsen-curry', name: 'Kichererbsen-Spinat-Curry', kcal: 480, time: 25, kid: false, meal: 'Hauptgericht',
    img: 'Chickpea', imgFallback: 'Chickpeas', emoji: '🍛',
    kidTip: 'Für das Kind: Reis mit milder Tomatensauce.',
    ing: [['Kichererbsen', 130], ['Kokosmilch', 50], ['Spinat (TK)', 80], ['Passierte Tomaten', 100], ['Reis', 50], ['Zwiebeln', 30]],
    steps: ['Zwiebel andünsten, Curry und Kreuzkümmel kurz mitrösten.', 'Tomaten, Kokosmilch und abgespülte Kichererbsen dazu, 10 Minuten köcheln.', 'Spinat unterheben, mit Reis servieren.'],
  },
  {
    id: 'nudeln-haehnchen-erbsen', name: 'Nudeln mit Hähnchen & Erbsen-Rahm (leicht)', kcal: 540, time: 25, kid: true, meal: 'Hauptgericht',
    img: 'Chicken Alfredo', imgFallback: 'Chicken_Breast', emoji: '🍝',
    kidTip: 'Für das Kind ohne Erbsen, falls es die aussortiert.',
    ing: [['Nudeln', 80], ['Hähnchenbrust', 100], ['Erbsen (TK)', 60], ['Milch', 80], ['Reibekäse', 15]],
    steps: ['Nudeln kochen.', 'Hähnchenwürfel anbraten, Erbsen dazu.', 'Milch angießen, Käse einrühren, kurz einköcheln und mit den Nudeln mischen.'],
  },
  {
    id: 'overnight-oats', name: 'Overnight Oats mit Banane', kcal: 350, time: 5, kid: true, meal: 'Frühstück',
    img: 'Porridge', imgFallback: 'Oats', emoji: '🥣',
    kidTip: 'Mit Banane süß genug, ohne Zucker.',
    ing: [['Haferflocken', 50], ['Milch', 150], ['Bananen', 60], ['Naturjoghurt', 50]],
    steps: ['Haferflocken, Milch und Joghurt im Glas mischen.', 'Über Nacht in den Kühlschrank stellen.', 'Morgens Banane darauf schneiden.'],
  },
  {
    id: 'quark-apfel', name: 'Apfel-Quark mit Haferflocken', kcal: 250, time: 5, kid: true, meal: 'Frühstück',
    img: 'Apple', imgFallback: 'Apple', emoji: '🍎',
    kidTip: 'Apfel reiben statt schneiden.',
    ing: [['Magerquark', 150], ['Äpfel', 100], ['Haferflocken', 20]],
    steps: ['Quark mit einem Schuss Milch cremig rühren.', 'Apfel reiben oder würfeln, unterheben.', 'Haferflocken darüberstreuen, mit Zimt würzen.'],
  },
];

export const COACH_TIPS = [
  'Ein großes Glas Wasser vor jeder Mahlzeit macht schneller satt.',
  'Die Hälfte vom Teller Gemüse, ein Viertel Eiweiß, ein Viertel Beilage.',
  'Langsam essen: Das Sättigungsgefühl kommt erst nach etwa 20 Minuten.',
  'Eiweiß hält lange satt. Hähnchen, Quark, Eier und Linsen sind günstig und gut.',
  'Abends nicht hungrig einkaufen gehen. Mit Liste kauft man weniger Süßes.',
  'Ein Spaziergang nach dem Essen von 15 Minuten zählt schon.',
  'Süße Getränke sind versteckte Kalorien. Wasser mit Zitrone oder Tee ist besser.',
  'Gemeinsam mit dem Kind essen: Ihr seid das Vorbild für neues Gemüse.',
  'Einmal kochen, zweimal essen: Reste sind das schnellste gesunde Mittagessen.',
  'Wiegt euch einmal pro Woche zur gleichen Zeit, nicht täglich.',
  '0,5 kg pro Woche abnehmen ist ein gutes, dauerhaftes Tempo.',
  'Öl abmessen statt schütten: Ein Esslöffel hat rund 90 kcal.',
  'Snacks vorbereiten: Gurke, Paprika, Apfel oder Quark statt Chips.',
  'Genug Schlaf hilft beim Abnehmen. Müdigkeit macht Heißhunger.',
];
