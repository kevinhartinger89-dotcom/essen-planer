# Essensplaner

Web-App für die Familie: Vorrat per Foto, gesunde Rezepte aus dem Vorrat, Wochenplan,
Einkaufsliste mit günstigstem Laden (Edeka, Penny, Netto) und Abnehm-Coach.
Läuft im Browser und lässt sich auf dem iPhone über „Teilen > Zum Home-Bildschirm“ wie eine App installieren.

**Kosten: 0 €.** Kein Server, kein Konto, keine Abhängigkeit von einem bestimmten KI-Anbieter.

## Was die App kann

| Bereich | Funktion |
|---|---|
| Start | Rezeptvorschläge passend zum Vorrat, Abnehm-Fortschritt, Tageskalorien |
| Fotos | Kühlschrank-/Vorratsfotos hochladen und per KI in eine Vorratsliste umwandeln |
| Vorrat | Bestand mit Mengen; „leer“ landet automatisch auf der Einkaufsliste |
| Rezepte | Ohne Schweinefleisch, kalorienbewusst, mit Kinder-Variante |
| Wochenplan | Mittag/Abend, „Automatisch füllen“, „Gekocht“ zieht Zutaten vom Vorrat ab |
| Einkauf | Liste nach Laden sortiert, günstigster Laden je Artikel |
| Coach | Kalorienziel (Mifflin-St Jeor − 500 kcal), Gewichtsverlauf für zwei Personen |

## Ehrliche Grenzen

- **Preise sind Schätzwerte** (`js/data.js`, Stand Dez. 2026). Edeka, Penny und Netto bieten keine
  öffentliche Preis-Schnittstelle. Preise lassen sich unter Einstellungen > Preise anpassen.
- **Foto-Analyse braucht eine KI.** Kostenlos per Kopieren in einen beliebigen KI-Chat (ChatGPT, Gemini, Claude …).
  Automatisch mit eigenem API-Schlüssel (Einstellungen > KI): Claude, Gemini oder OpenAI. Das kostet je nach Anbieter.
- **Daten liegen nur auf dem Gerät** (localStorage + IndexedDB). Teilen mit der Partnerin über
  Einstellungen > Daten exportieren/importieren. Ein gemeinsamer Login mit Sync ist noch nicht gebaut.
- **Rezeptbilder** sind je Rezept fest ausgesucht (TheMealDB und Wikimedia Commons, kostenlos) und dienen als
  Inspiration. Bildnachweise stehen in der App unter Einstellungen.
- kcal-Angaben sind Schätzungen. Die App ersetzt keine ärztliche Beratung.

## Lokal starten

```bash
python3 -m http.server 8080   # dann http://localhost:8080 öffnen
node --test                   # Tests der Logik
```

Kein Build-Schritt, keine Abhängigkeiten. Veröffentlichung über GitHub Pages (Branch `main`, Ordner `/`).

## Aufbau

```
index.html            Einstieg
css/app.css           Design (angelehnt an Apple Human Interface Guidelines)
js/data.js            Produkte, Schätzpreise, Rezepte, Coach-Tipps  <- hier Inhalte pflegen
js/logic.js           Reine Logik ohne DOM (getestet in tests/)
js/store.js           Speichern, Export/Import, Fotos, Rezeptbilder
js/ai.js              KI-Anbieter (austauschbar) und Prompts
js/app.js             Oberfläche: Tabs, Seiten, Sheets, Aktionen
sw.js                 Offline-Cache (bei Änderungen VERSION hochzählen)
```

## Mit einer anderen KI weiterarbeiten

Das Projekt ist bewusst einfach gehalten (reines HTML/CSS/JavaScript), damit jede KI
(ChatGPT, Gemini, Claude, Copilot …) daran weiterarbeiten kann. Gib ihr diese README und die betreffende Datei.

**Neues Rezept:** in `js/data.js` einen Eintrag in `RECIPES` ergänzen. Mengen gelten für 1 Erwachsenen-Portion,
Zutatennamen müssen genau so im `CATALOG` stehen (der Test prüft das).

```js
{ id: 'mein-rezept', name: 'Name', kcal: 450, time: 25, kid: true, meal: 'Hauptgericht',
  photo: 'https://…/bild.jpg', credit: { by: 'Quelle', url: 'https://…' }, emoji: '🍲', kidTip: 'Tipp fürs Kind',
  ing: [['Nudeln', 90], ['Passierte Tomaten', 150]], steps: ['Schritt 1', 'Schritt 2'] }
```

**Neues Produkt / Preis:** in `CATALOG` ergänzen: `p: [Edeka, Penny, Netto]` je Packung.

**Neuer KI-Anbieter:** in `js/ai.js` einen Eintrag in `PROVIDERS` und einen Zweig in `analyzePhotos`
ergänzen. Die Antwort muss nur eine Liste `[{"name","menge","einheit"}]` oder Zeilen wie `Nudeln 500 g` sein.

**Regeln für Inhalte:** kein Schweinefleisch, unter ca. 550 kcal pro Portion, möglichst eine Variante für das Kind
(isst Nudeln, Chicken Nuggets, Tomatensauce, Gemüsesuppe). Gemüse nicht verstecken, sondern sichtbar zum Probieren
anbieten. Optional `device:` für Hinweise zu Thermomix oder Airfryer.

## Datenformat (Export)

`Einstellungen > Daten exportieren` erzeugt eine JSON-Datei mit `pantry` (Vorrat), `shopping`, `plan`,
`family` und `settings`. Der API-Schlüssel wird nie exportiert.
