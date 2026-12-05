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
  { name: 'Hähnchenbrust', cat: 'Fleisch & Fisch', unit: 'g', pack: 1000, p: [9.99, 8.49, 8.49], emoji: '🍗', kcal100: 110, alias: ['hähnchenbrustfilet', 'hähnchenfilet', 'hähnchen', 'hühnerbrust', 'hähnchenschnitzel', 'hähnchenfleisch'] },
  { name: 'Hähnchenschenkel', cat: 'Fleisch & Fisch', unit: 'g', pack: 1000, p: [4.99, 3.99, 3.99], emoji: '🍗', kcal100: 180 },
  { name: 'Putenbrust', cat: 'Fleisch & Fisch', unit: 'g', pack: 500, p: [5.99, 4.99, 4.99], emoji: '🍗', kcal100: 105, alias: ['pute', 'putenschnitzel', 'putenfleisch'] },
  { name: 'Rindfleisch (Steak)', variants: ['Rinderfilet', 'Hüftsteak'], cat: 'Fleisch & Fisch', unit: 'g', pack: 400, p: [9.99, 7.99, 7.99], emoji: '🥩', kcal100: 130, alias: ['rinderfilet', 'rindersteak', 'rindfleisch', 'steak', 'hüftsteak'] },
  { name: 'Geflügelwiener', cat: 'Kühlregal', unit: 'g', pack: 200, p: [1.99, 1.49, 1.49], emoji: '🌭', kcal100: 200, alias: ['putenwiener', 'geflügelwürstchen', 'wiener'] },
  { name: 'Chicken Nuggets', cat: 'Tiefkühl', unit: 'g', pack: 750, p: [4.49, 3.49, 3.49], emoji: '🍗', kcal100: 250, alias: ['nuggets', 'hähnchen nuggets'] },
  { name: 'Rinderhackfleisch', cat: 'Fleisch & Fisch', unit: 'g', pack: 500, p: [4.99, 4.29, 4.29], emoji: '🥩', kcal100: 220, alias: ['hackfleisch', 'rinderhack', 'hack'] },
  { name: 'Lachs (TK)', cat: 'Tiefkühl', unit: 'g', pack: 250, p: [4.99, 3.99, 3.99], emoji: '🐟', kcal100: 200, alias: ['lachs', 'lachsfilet'] },
  { name: 'Nudeln', variants: ['Spaghetti', 'Penne', 'Fusilli', 'Farfalle', 'Bandnudeln'], cat: 'Trocken', unit: 'g', pack: 500, p: [1.29, 0.89, 0.89], emoji: '🍝', kcal100: 355, alias: ['spaghetti', 'penne', 'fusilli', 'pasta', 'makkaroni', 'farfalle', 'tagliatelle', 'rigatoni', 'bandnudeln', 'spirelli', 'hörnchennudeln', 'spiralnudeln', 'linguine', 'tortiglioni'] },
  { name: 'Vollkornnudeln', cat: 'Trocken', unit: 'g', pack: 500, p: [1.49, 1.19, 1.19], emoji: '🍝', kcal100: 340 },
  { name: 'Spätzle', cat: 'Kühlregal', unit: 'g', pack: 500, p: [1.99, 1.49, 1.49], emoji: '🍝', kcal100: 160, alias: ['eierspätzle', 'knöpfle'] },
  { name: 'Tellerlinsen', cat: 'Trocken', unit: 'g', pack: 500, p: [1.79, 1.29, 1.29], emoji: '🫘', kcal100: 330, alias: ['braune linsen', 'linsen braun'] },
  { name: 'Reis', cat: 'Trocken', unit: 'g', pack: 1000, p: [2.29, 1.79, 1.79], emoji: '🍚', kcal100: 350, alias: ['basmatireis', 'langkornreis', 'jasminreis', 'basmati', 'parboiled reis'] },
  { name: 'Haferflocken', cat: 'Trocken', unit: 'g', pack: 500, p: [0.99, 0.69, 0.69], emoji: '🥣', kcal100: 370 },
  { name: 'Rote Linsen', cat: 'Trocken', unit: 'g', pack: 500, p: [1.99, 1.49, 1.49], emoji: '🫘', kcal100: 340, alias: ['linsen'] },
  { name: 'Paniermehl', cat: 'Trocken', unit: 'g', pack: 400, p: [1.29, 0.79, 0.79], emoji: '🍞', kcal100: 360, alias: ['semmelbrösel'] },
  { name: 'Gemüsebrühe', cat: 'Trocken', unit: 'g', pack: 150, p: [1.49, 0.99, 0.99], emoji: '🧂', kcal100: 200, alias: ['brühe'] },
  { name: 'Passierte Tomaten', cat: 'Konserven', unit: 'g', pack: 500, p: [0.99, 0.69, 0.69], emoji: '🍅', kcal100: 30, alias: ['tomatensauce', 'passata', 'tomaten passiert'] },
  { name: 'Tomatenmark', cat: 'Konserven', unit: 'g', pack: 200, p: [0.99, 0.65, 0.65], emoji: '🍅', kcal100: 90 },
  { name: 'Kichererbsen', cat: 'Konserven', unit: 'g', pack: 400, p: [1.19, 0.79, 0.79], emoji: '🫘', kcal100: 120 },
  { name: 'Kidneybohnen', cat: 'Konserven', unit: 'g', pack: 400, p: [0.99, 0.69, 0.69], emoji: '🫘', kcal100: 105, alias: ['kidney bohnen', 'rote bohnen'] },
  { name: 'Weiße Bohnen', cat: 'Konserven', unit: 'g', pack: 400, p: [0.99, 0.69, 0.69], emoji: '🫘', kcal100: 95, alias: ['cannellini bohnen', 'weisse bohnen'] },
  { name: 'Mais', cat: 'Konserven', unit: 'g', pack: 300, p: [1.19, 0.89, 0.89], emoji: '🌽', kcal100: 80 },
  { name: 'Kokosmilch', cat: 'Konserven', unit: 'ml', pack: 400, p: [1.79, 1.29, 1.29], emoji: '🥥', kcal100: 170 },
  { name: 'Olivenöl', cat: 'Trocken', unit: 'ml', pack: 500, p: [5.99, 4.99, 4.99], emoji: '🫒', kcal100: 820, alias: ['öl', 'rapsöl'] },
  { name: 'Kartoffeln', cat: 'Obst & Gemüse', unit: 'g', pack: 2500, p: [3.49, 2.79, 2.69], emoji: '🥔', kcal100: 75, alias: ['speisekartoffeln', 'kartoffel'] },
  { name: 'Zwiebeln', cat: 'Obst & Gemüse', unit: 'g', pack: 1000, p: [1.49, 1.19, 1.19], emoji: '🧅', kcal100: 30, alias: ['zwiebel', 'speisezwiebeln', 'gemüsezwiebel', 'rote zwiebeln'] },
  { name: 'Knoblauch', cat: 'Obst & Gemüse', unit: 'Stk', pack: 3, p: [0.99, 0.89, 0.89], emoji: '🧄', kcal100: 0 },
  { name: 'Karotten', cat: 'Obst & Gemüse', unit: 'g', pack: 1000, p: [1.29, 0.99, 0.99], emoji: '🥕', kcal100: 36, alias: ['möhren', 'karotte', 'möhre'] },
  { name: 'Zucchini', cat: 'Obst & Gemüse', unit: 'g', pack: 500, p: [1.49, 1.29, 1.29], emoji: '🥒', kcal100: 20 },
  { name: 'Paprika', variants: ['Spitzpaprika'], cat: 'Obst & Gemüse', unit: 'Stk', pack: 3, p: [2.49, 1.99, 1.99], emoji: '🫑', kcal100: 0, alias: ['paprikaschote', 'paprikaschoten', 'spitzpaprika'] },
  { name: 'Champignons', variants: ['Braune Champignons'], cat: 'Obst & Gemüse', unit: 'g', pack: 400, p: [1.99, 1.69, 1.69], emoji: '🍄', kcal100: 22, alias: ['pilze', 'champignon'] },
  { name: 'Brokkoli', cat: 'Obst & Gemüse', unit: 'g', pack: 500, p: [1.79, 1.49, 1.49], emoji: '🥦', kcal100: 35 },
  { name: 'Gurke', cat: 'Obst & Gemüse', unit: 'Stk', pack: 1, p: [0.79, 0.66, 0.66], emoji: '🥒', kcal100: 0, alias: ['salatgurke', 'schlangengurke', 'gurken', 'minigurke'] },
  { name: 'Blattsalat', variants: ['Feldsalat', 'Rucola', 'Eisbergsalat', 'Romanasalat', 'Kopfsalat', 'Lollo Rosso'], cat: 'Obst & Gemüse', unit: 'g', pack: 150, p: [1.29, 0.99, 0.99], emoji: '🥬', kcal100: 15, alias: ['salat', 'salat mix', 'eisbergsalat', 'romanasalat', 'kopfsalat', 'feldsalat', 'rucola', 'salatherzen', 'pflücksalat'] },
  { name: 'Tomaten', variants: ['Cherrytomaten', 'Rispentomaten', 'Strauchtomaten'], cat: 'Obst & Gemüse', unit: 'g', pack: 500, p: [1.99, 1.49, 1.49], emoji: '🍅', kcal100: 18, alias: ['tomate', 'cherrytomaten', 'rispentomaten', 'cocktailtomaten', 'strauchtomaten'] },
  { name: 'Bananen', cat: 'Obst & Gemüse', unit: 'g', pack: 1000, p: [1.99, 1.49, 1.49], emoji: '🍌', kcal100: 90, alias: ['banane'] },
  { name: 'Äpfel', variants: ['Elstar', 'Braeburn', 'Jonagold', 'Gala'], cat: 'Obst & Gemüse', unit: 'g', pack: 1000, p: [2.49, 1.99, 1.99], emoji: '🍎', kcal100: 55, alias: ['apfel'] },
  { name: 'Erbsen (TK)', cat: 'Tiefkühl', unit: 'g', pack: 1000, p: [1.99, 1.49, 1.49], emoji: '🫛', kcal100: 80, alias: ['erbsen'] },
  { name: 'Tiefkühlpizza', cat: 'Tiefkühl', unit: 'Stk', pack: 1, p: [2.79, 1.99, 1.99], emoji: '🍕', kcal100: 0, alias: ['fertigpizza', 'tk pizza', 'steinofenpizza', 'pizza tiefgekühlt'] },
  { name: 'Pommes (TK)', cat: 'Tiefkühl', unit: 'g', pack: 750, p: [2.29, 1.79, 1.79], emoji: '🍟', kcal100: 150, alias: ['pommes', 'pommes frites', 'ofenpommes', 'backofen pommes'] },
  { name: 'Spinat (TK)', cat: 'Tiefkühl', unit: 'g', pack: 750, p: [1.79, 1.29, 1.29], emoji: '🥬', kcal100: 25, alias: ['spinat'] },
  { name: 'Eier', cat: 'Kühlregal', unit: 'Stk', pack: 10, p: [2.99, 2.49, 2.49], emoji: '🥚', kcal100: 0, alias: ['ei', 'hühnereier', 'bioeier'] },
  { name: 'Milch', cat: 'Kühlregal', unit: 'ml', pack: 1000, p: [1.19, 0.99, 0.99], emoji: '🥛', kcal100: 48, alias: ['vollmilch', 'frischmilch', 'hmilch', 'haltbare milch', 'fettarme milch'] },
  { name: 'Butter', cat: 'Kühlregal', unit: 'g', pack: 250, p: [2.29, 1.99, 1.99], emoji: '🧈', kcal100: 740, alias: ['süßrahmbutter', 'markenbutter', 'streichzarte butter'] },
  { name: 'Schmand', cat: 'Kühlregal', unit: 'g', pack: 200, p: [0.99, 0.79, 0.79], emoji: '🥛', kcal100: 240, alias: ['saure sahne', 'sauerrahm', 'schmand 24%', 'fr. schmand'] },
  { name: 'Crème fraîche', cat: 'Kühlregal', unit: 'g', pack: 200, p: [1.29, 0.99, 0.99], emoji: '🥛', kcal100: 290, alias: ['creme fraiche', 'crème fraiche', 'creme fraîche'] },
  { name: 'Flammkuchenteig', cat: 'Kühlregal', unit: 'Stk', pack: 1, p: [1.79, 1.29, 1.29], emoji: '🫓', kcal100: 300, alias: ['flammkuchen teig', 'flammkuchenboden', 'flammkuchen-teig'] },
  { name: 'Magerquark', cat: 'Kühlregal', unit: 'g', pack: 500, p: [1.29, 0.99, 0.99], emoji: '🥛', kcal100: 68, alias: ['quark'] },
  { name: 'Tofu', cat: 'Kühlregal', unit: 'g', pack: 400, p: [2.29, 1.79, 1.79], emoji: '🧊', kcal100: 125, alias: ['naturtofu', 'tofu natur', 'räuchertofu'] },
  { name: 'Naturjoghurt', cat: 'Kühlregal', unit: 'g', pack: 500, p: [1.19, 0.79, 0.79], emoji: '🥛', kcal100: 65, alias: ['joghurt'] },
  { name: 'Reibekäse', variants: ['Gouda', 'Emmentaler', 'Bergkäse', 'Mozzarella gerieben'], cat: 'Kühlregal', unit: 'g', pack: 200, p: [2.29, 1.79, 1.79], emoji: '🧀', kcal100: 300, alias: ['käse', 'gouda', 'streukäse', 'emmentaler', 'geriebener käse', 'käse gerieben'] },
  { name: 'Feta', cat: 'Kühlregal', unit: 'g', pack: 200, p: [1.99, 1.49, 1.49], emoji: '🧀', kcal100: 265, alias: ['hirtenkäse', 'schafskäse', 'feta käse'] },
  { name: 'Vollkornbrot', cat: 'Brot', unit: 'g', pack: 500, p: [1.99, 1.49, 1.49], emoji: '🍞', kcal100: 220, alias: ['brot'] },
  { name: 'Vollkorn-Wraps', cat: 'Brot', unit: 'Stk', pack: 6, p: [2.29, 1.79, 1.79], emoji: '🌯', kcal100: 0, alias: ['wraps', 'tortilla'] },
  { name: 'Burgerbrötchen', cat: 'Brot', unit: 'Stk', pack: 4, p: [1.49, 0.99, 0.99], emoji: '🍔', kcal100: 0, alias: ['burger buns', 'burgerbuns', 'buns', 'hamburgerbrötchen', 'burger brötchen'] },
  { name: 'Vegane Burger-Patties', cat: 'Kühlregal', unit: 'Stk', pack: 2, p: [2.99, 2.49, 2.49], emoji: '🌱', kcal100: 0, alias: ['veggie patties', 'vegane patties', 'veggie burger', 'vegane burger', 'burger patties vegan', 'veganer burger'] },
  { name: 'Falafel', cat: 'Kühlregal', unit: 'g', pack: 200, p: [2.49, 1.99, 1.99], emoji: '🧆', kcal100: 230, alias: ['falafelbällchen', 'falafel bällchen'] },
  { name: 'Hummus', cat: 'Kühlregal', unit: 'g', pack: 200, p: [1.99, 1.49, 1.49], emoji: '🫘', kcal100: 300, alias: ['humus', 'hummus natur', 'kichererbsenpüree'] },
  { name: 'Gemüse-Maultaschen', cat: 'Kühlregal', unit: 'g', pack: 360, p: [2.49, 1.99, 1.99], emoji: '🥟', kcal100: 200, alias: ['vegetarische maultaschen', 'maultaschen vegetarisch', 'gemüsemaultaschen', 'veggie maultaschen'] },
  { name: 'Bratensoße', cat: 'Trocken', unit: 'g', pack: 34, p: [0.99, 0.69, 0.69], emoji: '🥫', kcal100: 350, alias: ['bratensauce', 'soßenpulver', 'braune soße', 'soße zu braten'] },
  { name: 'Schupfnudeln', cat: 'Kühlregal', unit: 'g', pack: 500, p: [1.99, 1.49, 1.49], emoji: '🥔', kcal100: 170, alias: ['bubespitzle', 'fingernudeln'] },
  { name: 'Sauerkraut', cat: 'Konserven', unit: 'g', pack: 520, p: [1.29, 0.89, 0.89], emoji: '🥬', kcal100: 20, alias: ['weinsauerkraut'] },
  { name: 'Mehl', cat: 'Trocken', unit: 'g', pack: 1000, p: [0.89, 0.69, 0.69], emoji: '🌾', kcal100: 340, alias: ['weizenmehl', 'mehl type 405'] },
];

// Ungefähre kcal je Stück für Stück-Artikel
// Eiweiß in Gramm je 100 g/ml (bei Stück-Artikeln je Stück). Übliche Nährwerte, gerundet.
export const PROTEIN = {
  'Hähnchenbrust': 23, 'Hähnchenschenkel': 18, 'Putenbrust': 24, 'Rindfleisch (Steak)': 22, 'Geflügelwiener': 13, 'Chicken Nuggets': 14, 'Rinderhackfleisch': 20, 'Lachs (TK)': 20,
  'Nudeln': 12, 'Vollkornnudeln': 13, 'Spätzle': 6, 'Tellerlinsen': 24, 'Reis': 7, 'Haferflocken': 13, 'Rote Linsen': 25, 'Paniermehl': 10, 'Gemüsebrühe': 5,
  'Passierte Tomaten': 1.5, 'Tomatenmark': 4.5, 'Kichererbsen': 7, 'Kidneybohnen': 8, 'Weiße Bohnen': 7, 'Mais': 3, 'Kokosmilch': 1.5, 'Olivenöl': 0,
  'Kartoffeln': 2, 'Zwiebeln': 1.2, 'Knoblauch': 0.3, 'Karotten': 1, 'Zucchini': 1.5, 'Paprika': 1.5, 'Champignons': 3, 'Brokkoli': 3, 'Gurke': 2.5, 'Bananen': 1, 'Äpfel': 0.3,
  'Erbsen (TK)': 6, 'Spinat (TK)': 2.5, 'Eier': 7, 'Milch': 3.4, 'Butter': 0.7, 'Magerquark': 12, 'Tofu': 14, 'Naturjoghurt': 4, 'Reibekäse': 25, 'Feta': 16, 'Blattsalat': 1.3, 'Tomaten': 1, 'Vollkornbrot': 7, 'Vollkorn-Wraps': 5, 'Burgerbrötchen': 5, 'Vegane Burger-Patties': 18, 'Falafel': 7, 'Hummus': 7, 'Schmand': 3, 'Crème fraîche': 2.5, 'Flammkuchenteig': 8, 'Gemüse-Maultaschen': 7,
};
// Für die Filter "vegetarisch" und "vegan"
export const MEAT = ['Hähnchenbrust', 'Hähnchenschenkel', 'Putenbrust', 'Rindfleisch (Steak)', 'Geflügelwiener', 'Chicken Nuggets', 'Rinderhackfleisch', 'Lachs (TK)'];
export const ANIMAL = ['Eier', 'Milch', 'Butter', 'Magerquark', 'Naturjoghurt', 'Reibekäse', 'Feta', 'Spätzle', 'Gemüse-Maultaschen', 'Schupfnudeln'];

// Ungefähres Gewicht je Stück in Gramm, zum Umrechnen von Gewichtsangaben bei Stück-Artikeln.
export const PIECE_GRAMS = { Tiefkühlpizza: 350, Flammkuchenteig: 260, Eier: 60, Paprika: 160, Knoblauch: 5, Gurke: 400, 'Vollkorn-Wraps': 60, Burgerbrötchen: 60, 'Vegane Burger-Patties': 113 };
export const KCAL_PER_PIECE = { Tiefkühlpizza: 850, Flammkuchenteig: 780, Eier: 80, Paprika: 40, Knoblauch: 4, Gurke: 20, 'Vollkorn-Wraps': 180, Burgerbrötchen: 160, 'Vegane Burger-Patties': 230 };

// Mengen je 1 Portion (Erwachsener). kcal = Schätzung je Erwachsenen-Portion.
// fav: true = Lieblingsgericht der Familie (wird etwas bevorzugt).
// kid: true = das Kind isst es so (Nudeln, Nuggets, Tomatensauce, Suppe).
// photo: fest ausgesuchtes, von Hand geprüftes Bild zum Gericht (Inspiration, nicht das exakte Rezept).
// credit: Bildnachweis (wird unter Einstellungen > Bildnachweise angezeigt, bei Wikimedia Pflicht).
export const RECIPES = [
  {
    id: 'nudeln-tomate-versteckt', reheat: true, name: 'Nudeln mit Tomatensauce & Gemüse', kcal: 450, time: 25, kid: true, meal: 'Hauptgericht',
    photo: 'https://www.themealdb.com/images/media/meals/ustsqw1468250014.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🍝',
    kidTip: 'Nichts verstecken: pure Tomatensauce zu den Nudeln, dazu 2–3 Gemüsestücke zum Probieren auf einem Extra-Tellerchen. Ohne Druck.',
    device: 'Thermomix: Zwiebel 5 Sek./Stufe 5, mit Öl 3 Min./120 °C andünsten, Tomaten dazu 10 Min./100 °C/Stufe 1.',
    ing: [['Vollkornnudeln', 90], ['Passierte Tomaten', 150], ['Karotten', 50], ['Zucchini', 50], ['Zwiebeln', 30], ['Olivenöl', 5]],
    steps: ['Zwiebel fein würfeln und in Öl andünsten, passierte Tomaten dazu, 10 Minuten köcheln, salzen.', 'Für das Kind jetzt eine Portion pure Sauce abnehmen.', 'Karotte und Zucchini klein würfeln, in der restlichen Sauce 8 Minuten mitgaren.', 'Nudeln nach Packung kochen und mit der Sauce servieren.'],
  },
  {
    id: 'ofen-nuggets', name: 'Knusprige Ofen-Nuggets mit Kartoffelspalten', kcal: 480, time: 35, kid: true, meal: 'Hauptgericht',
    photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/78/Papas_fritas_caseras_y_nuggets_de_pollo_en_platos_con_papel_madera.jpg/960px-Papas_fritas_caseras_y_nuggets_de_pollo_en_platos_con_papel_madera.jpg', credit: { by: 'Horacio Cambeiro', license: 'CC BY-SA 3.0', url: 'https://commons.wikimedia.org/wiki/File:Papas_fritas_caseras_y_nuggets_de_pollo_en_platos_con_papel_madera.jpg' }, emoji: '🍗',
    kidTip: 'Wie gekaufte Nuggets, nur mit viel weniger Fett. Tomatensauce zum Dippen, ein paar Gurkensticks daneben.',
    device: 'Airfryer: Nuggets 12 Minuten bei 200 °C, Kartoffelspalten 18 Minuten bei 190 °C, je einmal schütteln.',
    ing: [['Hähnchenbrust', 150], ['Paniermehl', 25], ['Eier', 0.5], ['Kartoffeln', 200], ['Olivenöl', 5]],
    steps: ['Ofen auf 220 °C (Umluft 200 °C) vorheizen.', 'Kartoffeln in Spalten schneiden, mit Öl und Salz aufs Blech.', 'Hähnchen in Stücke schneiden, durch verquirltes Ei und Paniermehl ziehen.', 'Alles 20–25 Minuten backen, einmal wenden.'],
  },
  {
    id: 'gemuesesuppe', reheat: true, name: 'Bunte Gemüsesuppe mit Buchstabennudeln', kcal: 260, time: 30, onepot: true, kid: true, meal: 'Suppe',
    photo: 'https://www.themealdb.com/images/media/meals/rqtxvr1511792990.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🥣',
    kidTip: 'Mit Buchstabennudeln wird es zum Spiel. Lasst sie das Gemüse selbst in den Topf werfen.',
    device: 'Thermomix: Gemüse in Stücken mit Wasser und Brühe 18 Min./100 °C/Linkslauf/Stufe 1, Nudeln die letzten 8 Minuten dazu.',
    ing: [['Karotten', 80], ['Kartoffeln', 100], ['Zucchini', 60], ['Erbsen (TK)', 40], ['Nudeln', 30], ['Gemüsebrühe', 5], ['Zwiebeln', 30]],
    steps: ['Gemüse klein würfeln.', 'Zwiebel kurz andünsten, Gemüse und 400 ml Wasser je Portion mit Brühe dazugeben.', '15 Minuten köcheln, Nudeln und Erbsen dazu und weitere 8 Minuten garen.'],
  },
  {
    id: 'haehnchen-reis-pfanne', reheat: true, name: 'Hähnchen-Reis-Pfanne mit Paprika & Brokkoli', kcal: 480, time: 30, kid: false, meal: 'Hauptgericht',
    photo: 'https://www.themealdb.com/images/media/meals/wuyd2h1765655837.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🍛',
    kidTip: 'Für das Kind: Reis und Hähnchen pur mit etwas Tomatensauce.',
    ing: [['Hähnchenbrust', 150], ['Reis', 70], ['Paprika', 0.5], ['Brokkoli', 100], ['Olivenöl', 5]],
    steps: ['Reis nach Packung kochen.', 'Hähnchen in Streifen braten, herausnehmen.', 'Paprika und Brokkoli 5 Minuten braten, Hähnchen und Reis unterheben, würzen.'],
  },
  {
    id: 'haehnchen-wraps', name: 'Hähnchen-Wraps mit Joghurt-Dip', kcal: 430, time: 20, kid: false, meal: 'Hauptgericht',
    photo: 'https://www.themealdb.com/images/media/meals/hcg6l91763596970.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🌯',
    kidTip: 'Für das Kind: Wrap nur mit Hähnchen und Mais.',
    ing: [['Hähnchenbrust', 120], ['Vollkorn-Wraps', 1], ['Paprika', 0.5], ['Mais', 30], ['Naturjoghurt', 50], ['Gurke', 0.25]],
    steps: ['Hähnchen in Streifen scharf anbraten, würzen.', 'Paprika und Gurke in Streifen schneiden.', 'Joghurt mit Salz, Pfeffer und etwas Knoblauch verrühren.', 'Wraps kurz erwärmen, füllen und rollen.'],
  },
  {
    id: 'tomatensuppe', reheat: true, name: 'Cremige Tomatensuppe mit Brot', kcal: 300, time: 20, onepot: true, kid: true, meal: 'Suppe',
    photo: 'https://www.themealdb.com/images/media/meals/stpuws1511191310.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🍅',
    kidTip: 'Mit ein paar Nudeln in der Suppe isst das Kind mit.',
    device: 'Thermomix: alles 15 Min./100 °C/Stufe 1 garen, dann 30 Sek./Stufe 8 pürieren.',
    ing: [['Passierte Tomaten', 250], ['Zwiebeln', 30], ['Karotten', 50], ['Gemüsebrühe', 5], ['Milch', 30], ['Vollkornbrot', 50]],
    steps: ['Zwiebel und Karotte würfeln und andünsten.', 'Tomaten und 150 ml Wasser mit Brühe dazu, 12 Minuten köcheln.', 'Pürieren, Milch einrühren, mit Brot servieren.'],
  },
  {
    id: 'linsen-dal', reheat: true, name: 'Rote-Linsen-Dal mit Reis', kcal: 470, time: 30, kid: false, meal: 'Hauptgericht',
    photo: 'https://www.themealdb.com/images/media/meals/wuxrtu1483564410.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🍲',
    kidTip: 'Mild würzen. Viele Kinder mögen es wie eine dicke Suppe.',
    ing: [['Rote Linsen', 60], ['Kokosmilch', 50], ['Passierte Tomaten', 100], ['Zwiebeln', 30], ['Reis', 50]],
    steps: ['Zwiebel andünsten, mit Curry würzen.', 'Linsen, Tomaten, Kokosmilch und 200 ml Wasser je Portion dazu.', '15 Minuten köcheln, dazu Reis.'],
  },
  {
    id: 'linsen-bolognese', reheat: true, name: 'Linsen-Bolognese mit Nudeln', kcal: 560, time: 30, kid: true, meal: 'Hauptgericht',
    photo: 'https://www.themealdb.com/images/media/meals/sutysw1468247559.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🍝',
    kidTip: 'Sieht aus wie Nudeln mit Tomatensauce. Die Linsen sind weich und fallen kaum auf, aber sag ihr ruhig, was drin ist.',
    device: 'Thermomix: Zwiebel und Karotte 5 Sek./Stufe 5, 3 Min./120 °C, Linsen, Tomaten und 150 ml Wasser dazu, 15 Min./100 °C/Linkslauf/Stufe 1.',
    ing: [['Rote Linsen', 60], ['Nudeln', 70], ['Passierte Tomaten', 150], ['Karotten', 50], ['Zwiebeln', 30], ['Olivenöl', 5]],
    steps: ['Zwiebel und fein geraspelte Karotte in Öl andünsten.', 'Rote Linsen, passierte Tomaten und 150 ml Wasser je Portion dazugeben, 15 Minuten köcheln, kräftig würzen.', 'Nudeln kochen und mit der Sauce servieren. Schmeckt wie Bolognese, hat aber viel Eiweiß und kaum Fett.'],
  },
  {
    id: 'omelett-spinat', name: 'Spinat-Käse-Omelett mit Vollkornbrot', kcal: 380, time: 15, kid: false, meal: 'Hauptgericht',
    photo: 'https://www.themealdb.com/images/media/meals/yvpuuy1511797244.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🍳',
    kidTip: 'Für das Kind: Omelett ohne Spinat, in Streifen geschnitten.',
    ing: [['Eier', 2], ['Spinat (TK)', 100], ['Reibekäse', 20], ['Vollkornbrot', 50]],
    steps: ['Spinat auftauen und gut ausdrücken.', 'Eier verquirlen, würzen, Spinat unterheben.', 'In der Pfanne stocken lassen, Käse darüber, zusammenklappen.'],
  },
  {
    id: 'lachs-reis-brokkoli', name: 'Lachs mit Reis & Brokkoli', kcal: 500, time: 25, kid: false, meal: 'Hauptgericht',
    photo: 'https://www.themealdb.com/images/media/meals/xxyupu1468262513.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🐟',
    kidTip: 'Für das Kind: Reis mit Tomatensauce und Brokkoli-„Bäumchen“.',
    ing: [['Lachs (TK)', 125], ['Reis', 60], ['Brokkoli', 150]],
    steps: ['Reis kochen.', 'Lachs bei 200 °C 15–18 Minuten im Ofen garen.', 'Brokkoli 5 Minuten dämpfen, alles mit Zitrone servieren.'],
  },
  {
    id: 'haehnchen-nudelsuppe', reheat: true, name: 'Hähnchen-Nudelsuppe', kcal: 300, time: 35, onepot: true, kid: true, meal: 'Suppe',
    photo: 'https://www.themealdb.com/images/media/meals/lx1kkj1593349302.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🍜',
    kidTip: 'Sieht aus wie Gemüsesuppe, macht aber satter.',
    ing: [['Hähnchenbrust', 80], ['Nudeln', 30], ['Karotten', 80], ['Erbsen (TK)', 30], ['Gemüsebrühe', 5], ['Zwiebeln', 30]],
    steps: ['Hähnchen in Brühe (400 ml je Portion) 15 Minuten garen, herausnehmen und zerzupfen.', 'Karotten und Zwiebel in die Brühe, 10 Minuten köcheln.', 'Nudeln und Erbsen dazu, 8 Minuten garen, Hähnchen zurück in den Topf.'],
  },
  {
    id: 'kichererbsen-curry', reheat: true, name: 'Kichererbsen-Spinat-Curry', kcal: 480, time: 25, kid: false, meal: 'Hauptgericht',
    photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d3/A_Complete_thali_offering_delicacy_of_Chole_%28Chickpea_curry%29%2C_served_alongside_Puri_%26_Steamed_rice_01.jpg/960px-A_Complete_thali_offering_delicacy_of_Chole_%28Chickpea_curry%29%2C_served_alongside_Puri_%26_Steamed_rice_01.jpg', credit: { by: 'ShouTripath2907', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:A_Complete_thali_offering_delicacy_of_Chole_(Chickpea_curry),_served_alongside_Puri_%26_Steamed_rice_01.jpg' }, emoji: '🍛',
    kidTip: 'Für das Kind: Reis mit milder Tomatensauce.',
    ing: [['Kichererbsen', 130], ['Kokosmilch', 50], ['Spinat (TK)', 80], ['Passierte Tomaten', 100], ['Reis', 50], ['Zwiebeln', 30]],
    steps: ['Zwiebel andünsten, Curry und Kreuzkümmel kurz mitrösten.', 'Tomaten, Kokosmilch und abgespülte Kichererbsen dazu, 10 Minuten köcheln.', 'Spinat unterheben, mit Reis servieren.'],
  },
  {
    id: 'nudeln-haehnchen-erbsen', name: 'Nudeln mit Hähnchen & Erbsen-Rahm (leicht)', kcal: 540, time: 25, kid: true, meal: 'Hauptgericht',
    photo: 'https://www.themealdb.com/images/media/meals/syqypv1486981727.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🍝',
    kidTip: 'Für das Kind ohne Erbsen, falls es die aussortiert.',
    ing: [['Nudeln', 80], ['Hähnchenbrust', 100], ['Erbsen (TK)', 60], ['Milch', 80], ['Reibekäse', 15]],
    steps: ['Nudeln kochen.', 'Hähnchenwürfel anbraten, Erbsen dazu.', 'Milch angießen, Käse einrühren, kurz einköcheln und mit den Nudeln mischen.'],
  },
  {
    id: 'linsen-spaetzle', swabian: true, reheat: true, fav: true, name: 'Linsen mit Spätzle (leicht, mit Geflügelwienern)', kcal: 530, time: 40, kid: true, meal: 'Hauptgericht',
    photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d5/Linsen_Spaetzle_20060212.jpg/960px-Linsen_Spaetzle_20060212.jpg', credit: { by: 'K. + B. Jähne', license: 'CC BY-SA 3.0', url: 'https://commons.wikimedia.org/wiki/File:Linsen_Spaetzle_20060212.jpg' }, emoji: '🫘',
    kidTip: 'Spätzle sind wie Nudeln: für das Kind pur mit etwas Sauce, ein Löffel Linsen zum Probieren daneben.',
    device: 'Thermomix: Zwiebel und Karotte 5 Sek./Stufe 5, andünsten, Linsen mit 350 ml Wasser je Portion 30 Min./100 °C/Linkslauf/Stufe 1.',
    ing: [['Tellerlinsen', 70], ['Spätzle', 100], ['Geflügelwiener', 50], ['Karotten', 50], ['Zwiebeln', 30], ['Gemüsebrühe', 5]],
    steps: ['Zwiebel und Karotte fein würfeln und andünsten.', 'Linsen mit 350 ml Wasser je Portion und Brühe dazu, 30 Minuten weich köcheln.', 'Mit einem Schuss Essig, Salz und Pfeffer abschmecken, Wiener in Scheiben darin erwärmen.', 'Spätzle in der Pfanne oder in heißem Wasser erwärmen und dazu servieren.'],
  },
  {
    id: 'kaesspaetzle-leicht', swabian: true, fav: true, name: 'Kässpätzle leicht mit Gurkensalat', kcal: 490, time: 20, kid: true, meal: 'Hauptgericht',
    photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e2/2015_0718_K%C3%A4sesp%C3%A4tzle_S%C3%B6lden.jpg/960px-2015_0718_K%C3%A4sesp%C3%A4tzle_S%C3%B6lden.jpg', credit: { by: 'Takeaway', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:2015_0718_K%C3%A4sesp%C3%A4tzle_S%C3%B6lden.jpg' }, emoji: '🧀',
    kidTip: 'Geht meistens wie Käsenudeln durch. Zwiebeln für das Kind weglassen, Gurkenscheiben daneben.',
    ing: [['Spätzle', 150], ['Reibekäse', 40], ['Zwiebeln', 60], ['Olivenöl', 5], ['Gurke', 0.25], ['Naturjoghurt', 30]],
    steps: ['Zwiebeln in Ringe schneiden und in wenig Öl langsam goldbraun braten.', 'Spätzle in der Pfanne erwärmen, Käse unterheben und schmelzen lassen.', 'Gurke hobeln, mit Joghurt, Salz, Pfeffer und Dill anmachen.', 'Röstzwiebeln über die Spätzle geben. Weniger Käse als im Original, dafür eine große Portion Salat.'],
  },
  {
    id: 'wrap-pizza', fav: true, name: 'Knusprige Wrap-Pizza mit Pilzen & Paprika', kcal: 390, time: 15, kid: true, meal: 'Hauptgericht',
    photo: 'https://www.themealdb.com/images/media/meals/x0lk931587671540.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🍕',
    kidTip: 'Für das Kind eine Margherita nur mit Tomatensauce und Käse. Sie darf selbst belegen.',
    device: 'Airfryer: 5–6 Minuten bei 190 °C, wird besonders knusprig.',
    ing: [['Vollkorn-Wraps', 1], ['Passierte Tomaten', 60], ['Reibekäse', 40], ['Champignons', 50], ['Paprika', 0.25]],
    steps: ['Ofen auf 220 °C vorheizen (oder Airfryer nutzen).', 'Wrap mit passierten Tomaten bestreichen, mit Oregano und Salz würzen.', 'Mit Pilzen, Paprika und Käse belegen.', '8 Minuten backen, bis der Rand knusprig ist. Spart gegenüber normaler Pizza etwa die Hälfte der Kalorien.'],
  },
  {
    id: 'flammkuchen-leicht', name: 'Flammkuchen leicht mit Zwiebeln & Champignons', kcal: 540, time: 20, kid: true, meal: 'Hauptgericht',
    photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Tarte_flamb%C3%A9e_with_mushrooms.jpg/960px-Tarte_flamb%C3%A9e_with_mushrooms.jpg', credit: { by: 'Jane Belinda Smith, CC BY 2.0 (Wikimedia Commons)', url: 'https://commons.wikimedia.org/wiki/File:Tarte_flamb%C3%A9e_with_mushrooms.jpg' }, emoji: '🫓',
    kidTip: 'Für das Kind ein Stück nur mit Creme und Käse. Zwiebeln und Pilze darf sie selbst drauflegen.',
    device: 'Airfryer: Teig in passende Stücke schneiden, 6–7 Minuten bei 200 °C.',
    ing: [['Flammkuchenteig', 0.5], ['Magerquark', 60], ['Schmand', 30], ['Zwiebeln', 40], ['Champignons', 50], ['Reibekäse', 15]],
    steps: ['Ofen auf 220 °C Ober-/Unterhitze vorheizen.', 'Magerquark und Schmand glatt rühren, mit Salz, Pfeffer und Muskat würzen. Das spart gegenüber reiner Crème fraîche gut die Hälfte an Fett.', 'Teig ausrollen und dünn mit der Creme bestreichen.', 'Zwiebeln in feine Ringe, Pilze in Scheiben schneiden, darauf verteilen, etwas Käse darüber.', '10–12 Minuten backen, bis der Rand knusprig ist. Dazu passt ein grüner Salat.'],
  },
  {
    id: 'haehnchen-reis-curry', reheat: true, fav: true, name: 'Reis-Curry mit Hähnchen & Gemüse', kcal: 520, time: 30, kid: false, meal: 'Hauptgericht',
    photo: 'https://www.themealdb.com/images/media/meals/0dhtwr1763371444.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🍛',
    kidTip: 'Für das Kind vor dem Würzen Reis und Hähnchen pur abnehmen, Sauce zum Tunken extra.',
    device: 'Thermomix: Sauce 12 Min./100 °C/Linkslauf/Stufe 1, Reis im Gareinsatz darüber.',
    ing: [['Hähnchenbrust', 130], ['Reis', 70], ['Kokosmilch', 50], ['Paprika', 0.5], ['Karotten', 50], ['Zwiebeln', 30]],
    steps: ['Reis nach Packung kochen.', 'Hähnchen in Würfel schneiden und anbraten, herausnehmen.', 'Zwiebel, Karotte und Paprika anbraten, Currypulver kurz mitrösten.', 'Kokosmilch und 100 ml Wasser je Portion angießen, 8 Minuten köcheln, Hähnchen zurückgeben. Wer mag, schärft am Tisch nach.'],
  },
  {
    id: 'puten-geschnetzeltes', reheat: true, name: 'Puten-Geschnetzeltes mit Pilzen & Nudeln', kcal: 510, time: 25, kid: true, meal: 'Hauptgericht',
    photo: 'https://www.themealdb.com/images/media/meals/svprys1511176755.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🍄',
    kidTip: 'Für das Kind Nudeln mit etwas Sauce, Fleisch und Pilze zum Probieren daneben.',
    ing: [['Putenbrust', 150], ['Champignons', 100], ['Nudeln', 70], ['Milch', 80], ['Zwiebeln', 30], ['Olivenöl', 5]],
    steps: ['Nudeln kochen.', 'Pute in Streifen scharf anbraten, herausnehmen.', 'Zwiebel und Pilze braten, mit Milch und etwas Nudelwasser ablöschen, 5 Minuten einköcheln.', 'Pute zurück in die Pfanne, mit Salz, Pfeffer und Paprikapulver abschmecken.'],
  },
  {
    id: 'chili-sin-carne', reheat: true, name: 'Chili sin Carne (One-Pot)', kcal: 430, time: 30, onepot: true, kid: false, meal: 'Hauptgericht',
    photo: 'https://www.themealdb.com/images/media/meals/wqurxy1511453156.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🌶️',
    kidTip: 'Für das Kind vor dem Schärfen eine Portion abnehmen und mit Nudeln oder Brot servieren.',
    device: 'Thermomix: Zwiebel 5 Sek./Stufe 5, 3 Min./120 °C andünsten, alles dazu, 20 Min./100 °C/Linkslauf/Stufe 1.',
    ing: [['Kidneybohnen', 125], ['Rote Linsen', 30], ['Mais', 50], ['Passierte Tomaten', 150], ['Paprika', 0.5], ['Zwiebeln', 30], ['Vollkornbrot', 50]],
    steps: ['Zwiebel und Paprika würfeln und in einem großen Topf anbraten.', 'Passierte Tomaten, rote Linsen, abgetropfte Bohnen, Mais und 100 ml Wasser je Portion dazugeben.', 'Mit Paprikapulver, Kreuzkümmel und Salz würzen, 20 Minuten köcheln. Wer mag, schärft am Tisch nach.', 'Mit Brot servieren.'],
  },
  {
    id: 'one-pot-pasta', reheat: true, name: 'One-Pot-Pasta mit Tomaten & Spinat', kcal: 440, time: 20, onepot: true, kid: true, meal: 'Hauptgericht',
    photo: 'https://www.themealdb.com/images/media/meals/ustsqw1468250014.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🍝',
    kidTip: 'Nudeln mit Tomatensauce kennt sie. Den Spinat für ihre Portion weglassen oder daneben anbieten.',
    device: 'Thermomix: alles außer Spinat in den Topf, 12–14 Min./100 °C/Linkslauf/Sanftrühren, Spinat die letzten 2 Minuten dazu.',
    ing: [['Vollkornnudeln', 90], ['Passierte Tomaten', 150], ['Spinat (TK)', 80], ['Zwiebeln', 30], ['Knoblauch', 1], ['Olivenöl', 5]],
    steps: ['Zwiebel und Knoblauch im Topf in Öl andünsten.', 'Nudeln, passierte Tomaten und 250 ml Wasser je Portion dazugeben, salzen.', 'Offen 10–12 Minuten köcheln und öfter umrühren, bis die Nudeln gar sind und die Sauce sämig ist.', 'Spinat unterheben, 2 Minuten ziehen lassen, abschmecken.'],
  },
  {
    id: 'tofu-gemuese-pfanne', name: 'Tofu-Gemüse-Pfanne mit Reis', kcal: 490, time: 25, kid: false, meal: 'Hauptgericht',
    photo: 'https://www.themealdb.com/images/media/meals/minfsc1763766806.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🥦',
    kidTip: 'Für das Kind Reis und Gemüse getrennt anrichten, Tofu-Würfel knusprig zum Probieren.',
    device: 'Airfryer: Tofu-Würfel 10 Minuten bei 200 °C, dann werden sie außen knusprig.',
    ing: [['Tofu', 150], ['Brokkoli', 100], ['Paprika', 0.5], ['Karotten', 50], ['Reis', 50], ['Olivenöl', 5]],
    steps: ['Reis nach Packung kochen.', 'Tofu trocken tupfen, würfeln und in Öl rundum knusprig braten, herausnehmen.', 'Brokkoli, Paprika und Karotten 6 Minuten braten, mit Sojasauce würzen.', 'Tofu wieder dazugeben und mit dem Reis servieren.'],
  },
  {
    id: 'bohnen-spinat-topf', reheat: true, name: 'Weiße-Bohnen-Topf mit Spinat (One-Pot)', kcal: 360, time: 25, onepot: true, kid: false, meal: 'Suppe',
    photo: 'https://www.themealdb.com/images/media/meals/p5nzbk1782680889.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🥣',
    kidTip: 'Wie eine Gemüsesuppe anbieten, mit Brot zum Tunken.',
    device: 'Thermomix: Zwiebel und Karotte 5 Sek./Stufe 5, 3 Min./120 °C, Rest dazu, 15 Min./100 °C/Linkslauf/Stufe 1.',
    ing: [['Weiße Bohnen', 150], ['Spinat (TK)', 80], ['Karotten', 60], ['Kartoffeln', 100], ['Zwiebeln', 30], ['Gemüsebrühe', 5], ['Vollkornbrot', 50]],
    steps: ['Zwiebel, Karotten und Kartoffeln würfeln und im Topf andünsten.', '300 ml Wasser je Portion und Brühe dazugeben, 12 Minuten köcheln.', 'Abgetropfte Bohnen und Spinat dazugeben, 5 Minuten ziehen lassen.', 'Einen Teil mit der Gabel zerdrücken, dann wird es cremig. Mit Brot servieren.'],
  },
  {
    id: 'haehnchen-salat', name: 'Hähnchenbrust-Salat mit Joghurt-Dressing', kcal: 390, time: 20, salad: true, kid: false, meal: 'Hauptgericht',
    photo: 'https://www.themealdb.com/images/media/meals/pk8wtn1763758591.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🥗',
    kidTip: 'Für das Kind Hähnchenstreifen pur mit Gurkensticks und Brot, das Dressing als Dip.',
    device: 'Airfryer: Hähnchenbrust am Stück 14 Minuten bei 180 °C, dann in Streifen schneiden. Bleibt saftig ohne Fett.',
    ing: [['Hähnchenbrust', 150], ['Blattsalat', 80], ['Gurke', 0.5], ['Karotten', 50], ['Mais', 40], ['Naturjoghurt', 60], ['Vollkornbrot', 50]],
    steps: ['Hähnchenbrust würzen, braten oder im Airfryer garen, in Streifen schneiden.', 'Salat waschen, Gurke in Scheiben schneiden, Karotte raspeln, Mais abtropfen lassen.', 'Joghurt mit Zitronensaft, Salz, Pfeffer und etwas Senf zum Dressing rühren.', 'Alles anrichten, Hähnchen obenauf, dazu Brot.'],
  },
  {
    id: 'feta-kichererbsen-salat', name: 'Tomaten-Gurken-Salat mit Feta & Kichererbsen', kcal: 410, time: 15, salad: true, kid: false, meal: 'Hauptgericht',
    photo: 'https://www.themealdb.com/images/media/meals/bqx8mc1782684286.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🥗',
    kidTip: 'Gurke und Tomate getrennt als Rohkost anbieten, Feta-Würfel zum Probieren.',
    ing: [['Tomaten', 150], ['Gurke', 0.5], ['Paprika', 0.5], ['Kichererbsen', 120], ['Feta', 60], ['Zwiebeln', 20], ['Olivenöl', 5]],
    steps: ['Tomaten, Gurke und Paprika würfeln, Zwiebel fein schneiden.', 'Kichererbsen abspülen und abtropfen lassen, alles mischen.', 'Mit Öl, Zitronensaft oder Essig, Salz und Oregano anmachen.', 'Feta darüber bröseln. Hält sich auch gut für den nächsten Tag.'],
  },
  {
    id: 'gruener-salat-ei', name: 'Grüner Salat mit Ei & Joghurt-Dressing', kcal: 340, time: 15, salad: true, kid: false, meal: 'Hauptgericht',
    photo: 'https://www.themealdb.com/images/media/meals/6awyvm1782685205.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🥗',
    kidTip: 'Ein gekochtes Ei in Scheiben mit Brot und Gurke, das kennen viele Kinder.',
    ing: [['Blattsalat', 100], ['Eier', 2], ['Gurke', 0.5], ['Naturjoghurt', 80], ['Vollkornbrot', 50]],
    steps: ['Eier 9 Minuten hart kochen, abschrecken und vierteln.', 'Salat waschen und zupfen, Gurke in Scheiben schneiden.', 'Joghurt mit Zitronensaft, Salz, Pfeffer und Kräutern verrühren.', 'Salat mit Dressing mischen, Eier darauf, Brot dazu.'],
  },
  {
    id: 'chili-con-carne', reheat: true, name: 'Chili con Carne mit magerem Rinderhack', kcal: 520, time: 35, onepot: true, kid: false, meal: 'Hauptgericht',
    photo: 'https://www.themealdb.com/images/media/meals/wqurxy1511453156.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🌶️',
    kidTip: 'Vor dem Schärfen eine Portion für das Kind abnehmen, mit Reis oder Nudeln. Bohnen und Mais dürfen am Rand liegen bleiben.',
    device: 'Thermomix: Zwiebel 5 Sek./Stufe 5, Hack 5 Min./120 °C/Linkslauf anbraten, alles dazu, 20 Min./100 °C/Linkslauf/Stufe 1.',
    ing: [['Rinderhackfleisch', 90], ['Kidneybohnen', 100], ['Mais', 50], ['Passierte Tomaten', 150], ['Paprika', 0.5], ['Zwiebeln', 30], ['Reis', 50]],
    steps: ['Mageres Rinderhack (Tatar oder höchstens 5 % Fett) ohne Öl krümelig anbraten.', 'Zwiebel und Paprika würfeln und kurz mitbraten.', 'Passierte Tomaten, abgetropfte Bohnen und Mais dazu, mit Paprikapulver, Kreuzkümmel und Salz würzen, 20 Minuten köcheln.', 'Reis kochen und dazu servieren. Schärfe am Tisch nach Geschmack.'],
  },
  {
    id: 'veggie-burger', name: 'Veganer Burger mit Ofen-Pommes', kcal: 560, time: 30, kid: true, fastfood: true, meal: 'Hauptgericht',
    photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/28/Mushroom_vegetarian_burger_-_Grubbs.jpg/960px-Mushroom_vegetarian_burger_-_Grubbs.jpg', credit: { by: 'Andy Li, CC0 (Wikimedia Commons)', url: 'https://commons.wikimedia.org/wiki/File:Mushroom_vegetarian_burger_-_Grubbs.jpg' }, emoji: '🍔',
    kidTip: 'Burger zum Selberbauen: Sie belegt ihr Brötchen selbst, Pommes und Ketchup kennt sie. Tomate und Gurke liegen nur daneben.',
    device: 'Airfryer: Pommes 18 Minuten bei 200 °C, zweimal schütteln. Patties danach 8 Minuten bei 190 °C.',
    ing: [['Vegane Burger-Patties', 1], ['Burgerbrötchen', 1], ['Kartoffeln', 200], ['Tomaten', 40], ['Gurke', 0.15], ['Blattsalat', 15], ['Olivenöl', 5]],
    steps: ['Kartoffeln in Stifte schneiden, mit Öl und Salz mischen und 25 Minuten bei 220 °C backen (oder im Airfryer).', 'Patties nach Packung in der Pfanne braten.', 'Brötchen kurz aufbacken, Tomate und Gurke in Scheiben schneiden.', 'Jeder baut seinen Burger selbst und nimmt Pommes dazu.'],
  },
  {
    id: 'falafel-wrap', name: 'Falafel-Wrap mit Hummus & Salat', kcal: 520, time: 15, kid: false, fastfood: true, meal: 'Hauptgericht',
    photo: 'https://www.themealdb.com/images/media/meals/ae6clc1760524712.jpg', credit: { by: 'TheMealDB', url: 'https://www.themealdb.com' }, emoji: '🧆',
    kidTip: 'Für das Kind Falafel-Bällchen pur mit etwas Hummus zum Dippen und einem halben Wrap daneben.',
    device: 'Airfryer: Falafel 6–8 Minuten bei 190 °C, dann sind sie außen knusprig.',
    ing: [['Vollkorn-Wraps', 1], ['Falafel', 100], ['Hummus', 40], ['Blattsalat', 20], ['Tomaten', 50], ['Gurke', 0.15]],
    steps: ['Falafel im Ofen oder Airfryer erwärmen.', 'Tomate und Gurke würfeln, Salat zupfen.', 'Wrap kurz in der trockenen Pfanne erwärmen, mit Hummus bestreichen.', 'Falafel und Gemüse drauf, fest einrollen und halbieren.'],
  },
  {
    id: 'maultaschen-bruehe', swabian: true, name: 'Gemüse-Maultaschen in Brühe', kcal: 420, time: 15, kid: true, onepot: true, reheat: true, meal: 'Suppe',
    photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4e/Maultaschen_suppe.jpg/960px-Maultaschen_suppe.jpg', credit: { by: 'Roland Geider, gemeinfrei (Wikimedia Commons)', url: 'https://commons.wikimedia.org/wiki/File:Maultaschen_suppe.jpg' }, emoji: '🥟',
    kidTip: 'Maultaschen mag sie. Ihre Portion in Streifen schneiden, Brühe extra. Karotten liegen sichtbar daneben, nichts versteckt.',
    device: 'Thermomix: 1 l Wasser mit Brühe und Karotten 10 Min./100 °C/Linkslauf, Maultaschen in den Varoma und die letzten 8 Minuten mitgaren.',
    ing: [['Gemüse-Maultaschen', 180], ['Gemüsebrühe', 6], ['Karotten', 60], ['Zwiebeln', 20]],
    steps: ['Zwiebel und Karotten klein schneiden, in 350 ml Wasser je Portion mit Brühe 5 Minuten kochen.', 'Hitze reduzieren, Maultaschen hineinlegen und 8–10 Minuten ziehen lassen (nicht sprudelnd kochen).', 'Mit Schnittlauch oder Petersilie servieren.'],
  },

  // ---- Schwäbische Küche (Wunsch: Maultaschen, Spätzle, Bratensoße) ----
  {
    id: 'maultaschen-bratensosse', swabian: true, name: 'Maultaschen mit Bratensoße und Kartoffelsalat', kcal: 560, time: 30, kid: true, reheat: true, meal: 'Hauptgericht',
    photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/81/Schw%C3%A4bischer_Kartoffelsalat_mit_Maultaschen.JPG/960px-Schw%C3%A4bischer_Kartoffelsalat_mit_Maultaschen.JPG', credit: { by: 'Brücke-Osteuropa', license: 'CC0', url: 'https://commons.wikimedia.org/wiki/File:Schw%C3%A4bischer_Kartoffelsalat_mit_Maultaschen.JPG' }, emoji: '🥟',
    kidTip: 'Maultasche in Streifen schneiden und in die Soße tunken lassen. Kartoffelsalat ohne Zwiebeln für das Kind.',
    ing: [['Gemüse-Maultaschen', 150], ['Bratensoße', 8], ['Kartoffeln', 200], ['Zwiebeln', 30], ['Gemüsebrühe', 3], ['Olivenöl', 8], ['Gurke', 0.15]],
    steps: ['Kartoffeln mit Schale 20 Minuten kochen, pellen und warm in Scheiben schneiden.', 'Zwiebel fein würfeln, mit 150 ml heißer Brühe, Essig, Öl, Salz und Pfeffer über die Kartoffeln geben, ziehen lassen. Gurkenscheiben unterheben.', 'Bratensoße nach Packung mit Wasser aufkochen.', 'Maultaschen in einer Pfanne mit wenig Öl von beiden Seiten anbraten oder 5 Minuten in Brühe ziehen lassen.', 'Maultaschen in die Soße legen, Kartoffelsalat daneben.'],
  },
  {
    id: 'geschmaelzte-maultaschen', swabian: true, name: 'Geschmälzte Maultaschen mit Röstzwiebeln und Kartoffelsalat', kcal: 580, time: 30, kid: true, meal: 'Hauptgericht',
    photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/Schw%C3%A4bischer_Kartoffelsalat.JPG/960px-Schw%C3%A4bischer_Kartoffelsalat.JPG', credit: { by: 'Brücke-Osteuropa', license: 'CC0', url: 'https://commons.wikimedia.org/wiki/File:Schw%C3%A4bischer_Kartoffelsalat.JPG' }, emoji: '🥟',
    kidTip: 'Ohne Röstzwiebeln servieren, dafür ein Klecks Tomatensauce zum Dippen.',
    ing: [['Gemüse-Maultaschen', 150], ['Zwiebeln', 60], ['Butter', 8], ['Kartoffeln', 200], ['Gemüsebrühe', 3], ['Olivenöl', 6], ['Blattsalat', 0.15]],
    steps: ['Schwäbischen Kartoffelsalat zubereiten: Kartoffeln kochen, pellen, in Scheiben, mit heißer Brühe, Essig, Öl, Salz, Pfeffer und feinen Zwiebelwürfeln anmachen.', 'Restliche Zwiebeln in Ringe schneiden und in Butter langsam goldbraun „schmälzen“.', 'Maultaschen 5 Minuten in Salzwasser ziehen lassen, abtropfen.', 'Mit den Zwiebeln und der Butter übergießen, Salat dazu.'],
  },
  {
    id: 'zwiebelrostbraten-spaetzle', swabian: true, name: 'Zwiebelrostbraten mit Spätzle und Bratensoße', kcal: 530, time: 35, meal: 'Hauptgericht',
    photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/96/Zwiebelrostbraten_mit_Sp%C3%A4tzle.JPG/960px-Zwiebelrostbraten_mit_Sp%C3%A4tzle.JPG', credit: { by: '4028mdk09', license: 'CC BY-SA 3.0', url: 'https://commons.wikimedia.org/wiki/File:Zwiebelrostbraten_mit_Sp%C3%A4tzle.JPG' }, emoji: '🥩',
    kidTip: 'Für das Kind Spätzle mit Soße, ein paar dünne Fleischstreifen ohne Rand dazu.',
    ing: [['Rindfleisch (Steak)', 130], ['Spätzle', 150], ['Zwiebeln', 80], ['Bratensoße', 8], ['Olivenöl', 6], ['Mehl', 5]],
    steps: ['Mageres Steak (Hüfte) flach klopfen, Fettrand entfernen, salzen und pfeffern.', 'Zwiebeln in Ringe schneiden, leicht mehlieren und in wenig Öl knusprig braten, herausnehmen.', 'Steak 2 Minuten je Seite scharf anbraten, ruhen lassen.', 'Bratensoße im Bratensatz mit Wasser aufkochen, Spätzle in der Pfanne erwärmen.', 'Fleisch mit Röstzwiebeln belegen, Soße und Spätzle dazu.'],
  },
  {
    id: 'schupfnudeln-sauerkraut', swabian: true, name: 'Schupfnudeln mit Sauerkraut', kcal: 470, time: 20, onepot: true, reheat: true, meal: 'Hauptgericht',
    photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7c/Schupfnudeln_mit_Sauerkraut.jpg/960px-Schupfnudeln_mit_Sauerkraut.jpg', credit: { by: 'MarkusHagenlocher', license: 'CC BY-SA 3.0', url: 'https://commons.wikimedia.org/wiki/File:Schupfnudeln_mit_Sauerkraut.jpg' }, emoji: '🥔',
    kidTip: 'Schupfnudeln vorher separat abnehmen und mit etwas Butter anbraten, Sauerkraut zum Probieren daneben.',
    ing: [['Schupfnudeln', 200], ['Sauerkraut', 150], ['Zwiebeln', 50], ['Olivenöl', 8], ['Gemüsebrühe', 2]],
    steps: ['Zwiebel in Streifen schneiden und in einer großen Pfanne in Öl glasig braten.', 'Schupfnudeln dazugeben und rundum goldbraun braten.', 'Abgetropftes Sauerkraut und einen Schluck Brühe zugeben, 5 Minuten mitbraten.', 'Mit Pfeffer und etwas Kümmel abschmecken.'],
  },
  {
    id: 'nuggets-pueree-sosse', name: 'Chicken Nuggets mit Kartoffelpüree, Erbsen und Soße', kcal: 600, time: 30, kid: true, meal: 'Hauptgericht',
    photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d5/Chicken_nuggets.jpg/960px-Chicken_nuggets.jpg', credit: { by: 'Horacio Cambeiro', license: 'CC BY 4.0', url: 'https://commons.wikimedia.org/wiki/File:Chicken_nuggets.jpg' }, emoji: '🍗',
    kidTip: 'Klassiker für Kinder: Püree mit Soßen-See. Ein paar Erbsen zum „Fischen“ in die Soße legen.',
    device: 'Airfryer: Nuggets 10–12 Minuten bei 200 °C.',
    ing: [['Hähnchenbrust', 140], ['Paniermehl', 25], ['Eier', 0.5], ['Kartoffeln', 220], ['Milch', 60], ['Butter', 5], ['Erbsen (TK)', 80], ['Bratensoße', 6]],
    steps: ['Kartoffeln schälen, in Salzwasser 20 Minuten weich kochen.', 'Hähnchen in Stücke schneiden, durch Ei und Paniermehl ziehen, im Ofen (220 °C) oder Airfryer 12 Minuten knusprig backen.', 'Erbsen 4 Minuten kochen. Bratensoße nach Packung aufkochen.', 'Kartoffeln mit warmer Milch und Butter stampfen, salzen, mit Muskat würzen.', 'Püree mit Mulde für die Soße anrichten, Nuggets und Erbsen dazu.'],
  },
  {
    id: 'flaedlesuppe', swabian: true, name: 'Flädlesuppe', kcal: 320, time: 25, kid: true, reheat: true, meal: 'Suppe',
    photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c7/Caf%C3%A9_Sperl_08.jpg/960px-Caf%C3%A9_Sperl_08.jpg', credit: { by: 'Geolina163', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Caf%C3%A9_Sperl_08.jpg' }, emoji: '🥣',
    kidTip: 'Die Pfannkuchen-Streifen kann das Kind selbst in die Brühe legen. Karottenstücke dürfen sichtbar bleiben.',
    ing: [['Mehl', 40], ['Eier', 1], ['Milch', 80], ['Gemüsebrühe', 8], ['Karotten', 60], ['Olivenöl', 4]],
    steps: ['Mehl, Eier, Milch und eine Prise Salz zu einem glatten Teig rühren, 10 Minuten ruhen lassen.', 'In wenig Öl dünne Pfannkuchen backen, aufrollen und in feine Streifen schneiden.', 'Brühe mit klein geschnittenen Karotten 10 Minuten köcheln.', 'Flädle in Teller geben, heiße Brühe darüber, mit Schnittlauch bestreuen.'],
  },
  // Cheat Day: Fertiges ohne schlechtes Gewissen. Kommt nur am Cheat Day in den Plan, sonst nicht in die Vorschläge.
  {
    id: 'cheat-fertigpizza', cheat: true, name: 'Fertigpizza mit kleinem Salat', kcal: 520, time: 15, kid: true, meal: 'Hauptgericht', emoji: '🍕',
    kidTip: 'Ihr Stück ohne Belag, nur mit Käse und Tomate, wenn sie mag.',
    device: 'Airfryer: halbe Pizza 8–10 Minuten bei 190 °C, wird sehr knusprig.',
    ing: [['Tiefkühlpizza', 0.5], ['Blattsalat', 30]],
    steps: ['Pizza nach Packung backen (Ofen oder Airfryer).', 'Dazu ein paar Blätter Salat mit etwas Essig und Öl.', 'Cheat Day: genießen, heute wird nicht gezählt.'],
  },
  {
    id: 'cheat-pommes-nuggets', cheat: true, name: 'Pommes mit Chicken Nuggets', kcal: 580, time: 20, kid: true, meal: 'Hauptgericht', emoji: '🍟',
    kidTip: 'Ihr Lieblingsessen: Ketchup dazu, fertig.',
    device: 'Airfryer: Pommes 15 Minuten bei 200 °C, Nuggets die letzten 8 Minuten dazu.',
    ing: [['Pommes (TK)', 180], ['Chicken Nuggets', 150]],
    steps: ['Pommes und Nuggets nach Packung backen, am besten im Airfryer.', 'Mit Ketchup oder Joghurt-Dip servieren.', 'Cheat Day: genießen, heute wird nicht gezählt.'],
  },
  {
    id: 'cheat-burger-pommes', cheat: true, name: 'Burger-Abend mit Pommes', kcal: 650, time: 25, kid: true, fastfood: true, meal: 'Hauptgericht', emoji: '🍔',
    kidTip: 'Sie baut ihren Burger selbst, Pommes und Ketchup daneben.',
    ing: [['Burgerbrötchen', 1], ['Vegane Burger-Patties', 1], ['Pommes (TK)', 150], ['Reibekäse', 20]],
    steps: ['Pommes nach Packung backen.', 'Patties braten, Käse obendrauf schmelzen lassen.', 'Brötchen kurz aufbacken und jeder baut seinen Burger.'],
  },
  {
    id: 'ruehrei-pilze', name: 'Rührei mit Pilzen & Vollkornbrot', kcal: 320, time: 10, kid: true, meal: 'Frühstück',
    photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/Liat_Portal_for_Foodie_Disorder_-_Breakfast_in_Israel_scrambled_eggs_with_herbs_and_vegetables.jpg/960px-Liat_Portal_for_Foodie_Disorder_-_Breakfast_in_Israel_scrambled_eggs_with_herbs_and_vegetables.jpg', credit: { by: 'HaJunkiyada', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Liat_Portal_for_Foodie_Disorder_-_Breakfast_in_Israel_scrambled_eggs_with_herbs_and_vegetables.jpg' }, emoji: '🍳',
    kidTip: 'Für das Kind Rührei pur, die Pilze extra auf den Tellerrand.',
    ing: [['Eier', 2], ['Champignons', 80], ['Vollkornbrot', 50], ['Olivenöl', 3]],
    steps: ['Pilze in Scheiben schneiden und in wenig Öl goldbraun braten.', 'Eier verquirlen, salzen, zu den Pilzen geben und bei mittlerer Hitze stocken lassen.', 'Mit Schnittlauch bestreuen, dazu eine Scheibe Vollkornbrot.'],
  },
  {
    id: 'overnight-oats', name: 'Overnight Oats mit Banane', kcal: 350, time: 5, kid: true, meal: 'Frühstück',
    photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c0/Muesli.jpg/960px-Muesli.jpg', credit: { by: 'VirtualSteve', license: 'CC BY-SA 2.5', url: 'https://commons.wikimedia.org/wiki/File:Muesli.jpg' }, emoji: '🥣',
    kidTip: 'Mit Banane süß genug, ohne Zucker.',
    ing: [['Haferflocken', 50], ['Milch', 150], ['Bananen', 60], ['Naturjoghurt', 50]],
    steps: ['Haferflocken, Milch und Joghurt im Glas mischen.', 'Über Nacht in den Kühlschrank stellen.', 'Morgens Banane darauf schneiden.'],
  },
  {
    id: 'quark-apfel', name: 'Apfel-Quark mit Haferflocken', kcal: 250, time: 5, kid: true, meal: 'Frühstück',
    photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/90/Muesli_with_Berries.jpg/960px-Muesli_with_Berries.jpg', credit: { by: 'David Stewart', license: 'CC BY 2.0', url: 'https://commons.wikimedia.org/wiki/File:Muesli_with_Berries.jpg' }, emoji: '🍎',
    kidTip: 'Apfel reiben statt schneiden.',
    ing: [['Magerquark', 150], ['Äpfel', 100], ['Haferflocken', 20]],
    steps: ['Quark mit einem Schuss Milch cremig rühren.', 'Apfel reiben oder würfeln, unterheben.', 'Haferflocken darüberstreuen, mit Zimt würzen.'],
  },
];

// Wählerische Esser langsam heranführen (ohne Druck, ohne Verstecken)
export const KID_TIPS = [
  'Neues Essen braucht oft 10 bis 15 Anläufe. Immer wieder anbieten, nie zwingen.',
  'Ein bekanntes Lieblingsessen auf den Teller, das Neue in Mini-Portion daneben.',
  'Nichts untermixen: Vertrauen ist wichtiger als ein versteckter Löffel Gemüse.',
  'Beim Kochen helfen lassen. Was man selbst gewaschen oder gerührt hat, probiert man eher.',
  'Probieren heißt nicht aufessen. Schon Anfassen oder Riechen ist ein Schritt.',
  'Gemüse roh und knackig anbieten: Gurke, Karotte, Paprika mit einem Dip.',
  'Esst gemeinsam das Gleiche. Kinder machen nach, was die Eltern mit Freude essen.',
  'Nicht mit Nachtisch belohnen und nicht schimpfen. Ruhig bleiben, morgen wieder anbieten.',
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

// Saisonkalender Deutschland (Freiland und Lagerware aus der Region), Monate 1-12.
// Ganzjährig regional (Kartoffeln, Zwiebeln, Möhren, Champignons …) zählen immer als Saison.
const M = (...r) => { const out = []; for (let i = 0; i < r.length; i += 2) { let m = r[i]; for (;;) { out.push(m); if (m === r[i + 1]) break; m = m % 12 + 1; } } return out; };
export const SEASON = {
  Kartoffeln: M(1, 12), Zwiebeln: M(1, 12), Knoblauch: M(1, 12), Karotten: M(1, 12), Champignons: M(1, 12),
  Zucchini: M(6, 9), Paprika: M(7, 9), Brokkoli: M(6, 10), Gurke: M(5, 9), Blattsalat: M(5, 10), Tomaten: M(7, 9), Äpfel: M(8, 4),
};
export const SEASON_LIST = [
  ['Grünkohl', '🥬', M(11, 2)], ['Rosenkohl', '🥬', M(10, 2)], ['Feldsalat', '🥗', M(10, 3)], ['Lauch', '🧅', M(8, 3)],
  ['Rotkohl', '🟣', M(9, 3)], ['Wirsing', '🥬', M(9, 3)], ['Weißkohl', '🥬', M(7, 3)], ['Pastinaken', '🥕', M(10, 3)],
  ['Rote Bete', '🟥', M(8, 3)], ['Schwarzwurzeln', '🥢', M(10, 3)], ['Sellerie', '🥬', M(9, 3)], ['Kürbis', '🎃', M(8, 11)],
  ['Spargel', '🌱', M(4, 6)], ['Rhabarber', '🌿', M(4, 6)], ['Spinat', '🥬', M(3, 5, 9, 11)], ['Radieschen', '🔴', M(4, 9)],
  ['Kohlrabi', '🥬', M(5, 9)], ['Bohnen', '🫛', M(6, 9)], ['Zucchini', '🥒', M(6, 9)], ['Tomaten', '🍅', M(7, 9)],
  ['Gurken', '🥒', M(5, 9)], ['Brokkoli', '🥦', M(6, 10)], ['Blumenkohl', '🥦', M(6, 10)], ['Paprika', '🫑', M(7, 9)],
  ['Erdbeeren', '🍓', M(5, 7)], ['Kirschen', '🍒', M(6, 8)], ['Heidelbeeren', '🫐', M(7, 9)], ['Pflaumen', '🟣', M(7, 9)],
  ['Äpfel', '🍎', M(8, 4)], ['Birnen', '🍐', M(8, 1)], ['Möhren', '🥕', M(1, 12)], ['Kartoffeln', '🥔', M(1, 12)],
];

// ---------- Küchen-Vorlieben ----------
// Zum Antippen beim Einstieg und in den Einstellungen. Fließt in alle Claude-Vorschläge und in die Reihenfolge der Rezepte ein.
export const CUISINES = [
  ['buergerlich', 'Gutbürgerlich', '🍲'], ['schwaebisch', 'Schwäbisch', '🥟'], ['fraenkisch', 'Fränkisch', '🥨'], ['bayerisch', 'Bayerisch', '🍺'],
  ['italienisch', 'Italienisch', '🍝'], ['mediterran', 'Mediterran', '🫒'], ['griechisch', 'Griechisch', '🥙'], ['spanisch', 'Spanisch', '🥘'],
  ['asiatisch', 'Asiatisch', '🥢'], ['indisch', 'Indisch & Curry', '🍛'], ['orientalisch', 'Orientalisch', '🧆'], ['tuerkisch', 'Türkisch', '🫓'],
  ['mexikanisch', 'Mexikanisch', '🌮'], ['amerikanisch', 'Burger & Diner', '🍔'], ['fisch', 'Fisch', '🐟'], ['suppen', 'Suppen & Eintöpfe', '🥣'],
  ['salate', 'Salate & Bowls', '🥗'], ['vegetarisch', 'Vegetarisch', '🥦'], ['vegan', 'Vegan', '🌱'], ['fastfood', 'Veganes Fast Food', '🍟'], ['kinder', 'Kinderessen', '🧒'],
].map(([id, label, emoji]) => ({ id, label, emoji }));

/** Welche Küche passt zu welchem festen Rezept (vegetarisch, Salate, Suppen, Kinderessen, Fast Food ergeben sich aus den Merkmalen). */
export const RECIPE_CUISINE = {
  'nudeln-tomate-versteckt': ['italienisch'], 'ofen-nuggets': ['amerikanisch'], 'gemuesesuppe': ['buergerlich'], 'haehnchen-reis-pfanne': ['asiatisch'],
  'haehnchen-wraps': ['mexikanisch'], 'tomatensuppe': ['italienisch'], 'linsen-dal': ['indisch'], 'linsen-bolognese': ['italienisch'],
  'omelett-spinat': ['buergerlich'], 'lachs-reis-brokkoli': ['fisch'], 'haehnchen-nudelsuppe': ['buergerlich'], 'kichererbsen-curry': ['indisch'],
  'nudeln-haehnchen-erbsen': ['italienisch'], 'linsen-spaetzle': ['schwaebisch', 'buergerlich'], 'kaesspaetzle-leicht': ['schwaebisch', 'bayerisch'],
  'wrap-pizza': ['italienisch'], 'flammkuchen-leicht': ['buergerlich'], 'haehnchen-reis-curry': ['indisch', 'asiatisch'], 'puten-geschnetzeltes': ['buergerlich'],
  'chili-sin-carne': ['mexikanisch'], 'one-pot-pasta': ['italienisch'], 'tofu-gemuese-pfanne': ['asiatisch'], 'bohnen-spinat-topf': ['mediterran'],
  'feta-kichererbsen-salat': ['griechisch', 'mediterran'], 'chili-con-carne': ['mexikanisch'], 'veggie-burger': ['amerikanisch'], 'falafel-wrap': ['orientalisch', 'tuerkisch'],
  'maultaschen-bruehe': ['schwaebisch'], 'maultaschen-bratensosse': ['schwaebisch', 'buergerlich'], 'geschmaelzte-maultaschen': ['schwaebisch'],
  'zwiebelrostbraten-spaetzle': ['schwaebisch', 'buergerlich'], 'schupfnudeln-sauerkraut': ['schwaebisch', 'fraenkisch', 'bayerisch'],
  'nuggets-pueree-sosse': ['buergerlich'], 'cheat-fertigpizza': ['italienisch'], 'cheat-pommes-nuggets': ['amerikanisch'], 'cheat-burger-pommes': ['amerikanisch'], 'flaedlesuppe': ['schwaebisch'], 'ruehrei-pilze': ['buergerlich'],
};
