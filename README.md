# Essensplaner

Web-App für die Familie: Vorrat per Foto, gesunde Rezepte aus dem Vorrat, Wochenplan,
Einkaufsliste mit günstigstem Laden (Edeka, Penny, Netto) und Abnehm-Coach.
Läuft im Browser und lässt sich auf dem iPhone über „Teilen > Zum Home-Bildschirm“ wie eine App installieren.

**Kosten: 0 €.** Keine Abhängigkeit von einem bestimmten KI-Anbieter. Das Familien-Konto läuft über den
kostenlosen Tarif von Supabase und lässt sich abschalten (dann speichert die App nur auf dem Gerät).

## Was die App kann

| Bereich | Funktion |
|---|---|
| Start | Rezeptvorschläge passend zum Vorrat, Abnehm-Fortschritt, Tageskalorien |
| Fotos | Kühlschrank-/Vorratsfotos hochladen und per KI in eine Vorratsliste umwandeln (startet mit eigenem Schlüssel direkt nach dem Hochladen). „Ansagen“: Vorrat per Spracheingabe des Geräts ergänzen, schon Vorhandenes wird nicht doppelt eingetragen |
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
- **Familien-Konto:** Vorrat, Einkauf, Wochenplan und der KI-Schlüssel werden über Supabase geteilt.
  Coach-Daten sieht nur die jeweilige Person. Fotos bleiben auf dem Gerät. Passkeys sind bei Supabase
  noch als experimentell markiert; E-Mail + Passwort bleibt als Reserve.
- **Rezeptbilder** sind je Rezept fest ausgesucht (TheMealDB und Wikimedia Commons, kostenlos) und dienen als
  Inspiration. Bildnachweise stehen in der App unter Einstellungen.
- kcal-Angaben sind Schätzungen. Die App ersetzt keine ärztliche Beratung.

## Familien-Konto einrichten (Supabase)

1. Kostenloses Projekt auf supabase.com anlegen, `Project URL` und `Publishable key` in `js/config.js` eintragen.
2. `supabase/setup.sql` im SQL Editor ausführen (Tabellen, Rechte, Funktionen).
3. Authentication > Sign In / Providers > Email: „Confirm email“ ausschalten.
4. Authentication > Passkeys einschalten. Relying Party ID = Domain der App (z. B. `name.github.io`),
   Origin = `https://name.github.io`.
5. Erste Person: Konto anlegen, Passkey einrichten, „Neue Familie anlegen“. Weitere Personen treten mit dem
   Einladungscode bei (Kreis oben rechts > Konto & Familie).
6. Wenn alle ein Konto haben: Authentication > „Allow new users to sign up“ ausschalten.

Ohne Werte in `js/config.js` läuft die App ohne Login und speichert nur lokal.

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
js/cloud.js           Familien-Konto: Login, Passkey, Abgleich (Supabase)
js/config.js          Supabase-Adresse und öffentlicher Schlüssel
supabase/setup.sql    Datenbank-Einrichtung
vendor/               Supabase-Bibliothek (feste Version, MIT-Lizenz)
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
