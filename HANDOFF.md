# Übergabe – Essensplaner (Stand v40, 5.12.2026)

Diese Datei ist für die nächste Person oder KI, die weiterbaut. Sie ergänzt die README (Aufbau, Datenformat, KI-Austausch).
Private Angaben der Familie (Gewicht, Namen des Kindes, Schlüssel, Admin-ID) stehen bewusst **nicht** hier.

## 1. Architektur in Kürze
- **PWA ohne Build-Schritt**: `index.html`, `css/app.css`, ES-Module in `js/`. Hosting: GitHub Pages, Branch `main`.
- `js/data.js` – Läden, Katalog (`CATALOG`: name, cat, unit, pack, p [Edeka, Penny, Netto], emoji, kcal100, alias), Rezepte (`RECIPES`), Saison, Protein-Tabellen.
- `js/logic.js` – reine Logik, getestet: Vorrat, Sorten (`kindOf`/`canonicalName`, z. B. Feldsalat → Blattsalat), Rezept-Ranking, `nextMeals` („4 Schritte voraus“), Einkauf/Preise (`cheapestPlan`, `mergeShopping`, `missingForPlan`, `ingOf` mit Ersatz), Kassenzettel (`receiptItems`, `packSize`), `emojiFor`.
- `js/app.js` – gesamte Oberfläche (Seiten `PAGES.*`, Sheets, Aktionen `ACTS`), Chat, Preisverlauf, Wischen, Icons-Umsetzung.
- `js/ai.js` – Claude/OpenAI/Gemini-Anbindung, Prompts (Vorrat-Foto, Rezepte, Kassenzettel, Chat mit `AKTIONEN:`-Zeile).
- `js/charts.js` – SVG-Diagramme (bars, stack, line mit `dec`, hbars).
- `js/icons.js` – Linien-Icons (Pfade aus Lucide, ISC-Lizenz) im Stil der SF Symbols.
- `js/store.js` – localStorage `essen-planer-v1`, Fotos in IndexedDB.
- `js/cloud.js` + `supabase/` – Familien-Konto (Supabase), Haushalts-Sync, Edge Function `ai-proxy`.
- `sw.js` – Offline-Cache. **Release-Regel:** `VERSION` in `sw.js` = `APP_VERSION` in `js/app.js` (Test prüft das). Die App prüft beim Start/Wechsel/Pull-to-Refresh die Version und lädt neu; `index.html` heilt eine leere Seite (halber Deploy) mit einmaligem Reload.

## 2. Supabase
- Projekt-Ref `obnjheeducctzxprpfyv`; URL und **publishable** Key stehen in `js/config.js`. Kein Secret im Repo, niemals.
- `supabase/setup.sql` (Tabellen, RLS je Haushalt), `supabase/admin.sql` (Admin-Center; Admin-ID nur im SQL-Editor einsetzen, nie committen).
- Login: Passkey (experimentell) + E-Mail/Passwort. „Confirm email“ aus, Sign-ups an (andere Familien dürfen sich anmelden, Daten getrennt).
- Gemeinsam im Haushalt (`sharedOf`/`applyShared`, Arrays per id zusammengeführt): Vorrat, Einkauf, Plan, Verlauf, Favoriten, Abneigungen, eigene Rezepte (`myRecipes`), Preisverlauf (`priceLog`), Merkliste, Angebote. Coach-Daten sind privat je Person.
- Edge Function `ai-proxy`: Admin kann Familien seinen KI-Zugang freigeben (`proxyActive()`).
- **Social „Wir“ (v43):** `supabase/social.sql` (Tabellen posts, comments, likes, polls, follows, reports, notifications, push_subs, push_keys, `social_access` pending/active/blocked, `households.disabled`; RLS über `social_ok()`; Storage-Bucket `social` öffentlich, 12 MB, nur eigener Ordner) und Edge Function `push` (`supabase/functions/push/index.ts`, npm:web-push; VAPID-Schlüssel erzeugt sie selbst in `push_keys`, kein Secret nötig). Admin (über `is_admin()`) schaltet Nutzer frei, pausiert Familien ohne Löschen, sieht Speicher-Füllstand. Free-Tarif: 1 GB Dateien, 5 GB Traffic. Bilder ~1440 px WebP, Videos 720p ≤30 s ≤12 MB (`js/media.js`). Stand 5.12.: SQL und Funktion **noch nicht eingerichtet** (braucht Login des Nutzers) – PR 6 erst danach mergen.
- **Offen beim Nutzer:** „Allow anonymous sign-ins“ für den Einladungslink – das schaltet nur der Nutzer selbst. Beitritt per Code geht auch so.

## 3. Funktionen (Auszug, nach Version)
- v20–v31: Saison-Rubrik (Wetter wurde auf Wunsch **komplett entfernt**, nicht wieder einbauen), Dashboard-Diagramme, Schwäbische Küche, 2 Rezeptkarten nebeneinander am Handy, Sorten behalten ihren Namen, „4 Schritte voraus“ + ✨ Claude-Rezepte, Einkaufsliste „für <Gericht>“ + Filter, globale Suche (tippfehlertolerant), Kalender-Export mit 📆-Markierung (nie doppelt, zurücksetzbar), Chat „Frag Claude“, Preise je Laden korrigierbar, „Einkauf abschließen“ und Kassenzettel-Foto. Abhaken = nur „im Wagen“, bucht **nicht** in den Vorrat.
- v32: Preisverlauf (Bon- und Hand-Preise mit Datum/Laden), „🧾 zuletzt … bezahlt“ in der Liste, Diagramm im Artikel.
- v33: Kassenzettel erkennt Markenprodukte/andere Bechergrößen (`basis:false`, `packung`) als eigene Stück-Artikel (z. B. Joghurt mit der Ecke).
- v34: Chat schreibt fehlende Rezepte selbst (`neues_rezept`), Flammkuchen leicht + Schmand/Crème fraîche/Flammkuchenteig im Katalog, nach dem Einkauf automatisch neue Claude-Rezepte (verschiedene Küchen, keine Wiederholungen), „Gekocht“ mit Zutaten abwählen/Mengen, Einkaufsliste nach links wischen = Löschen.
- v35: Kassenzettel schließt den Einkauf ab; abgehakte Artikel, die nicht auf dem Bon stehen, werden nachgefragt („Auch gekauft?“). Abgewählte Bonzeilen werden komplett ignoriert.
- v36: Ersatz beim Bon (z. B. Hähnchenbrust statt Putenbrust, Vorauswahl nur bei Fleisch/Fisch) stellt geplante Rezepte um (`plan[].swap`); „Gekocht“: Zutat ersetzen; Chat-Rezeptkarten mit Ansehen / Einplanen / „Fehlendes in den Korb“ (mit Vorrat abgeglichen); Startseite: Woche ganz oben, Coach und Kennzahlen kompakt; Emojis der Oberfläche durch Linien-Icons ersetzt, Produkte als farbige Kacheln je Abteilung.

- v37: **Küchen-Vorlieben** (`CUISINES`/`RECIPE_CUISINE` in data.js, `cuisinesOf`/`cuisineBoost`/`setCuisineLikes` in logic.js): Abfrage einmal pro Person und Gerät (`tasteSheet`, `essen-taste-seen`), geteilt im Haushalt (`family.cuisines`, `family.cuisineNote`), in den Einstellungen änderbar, fließt in Chat, Claude-Rezepte (Feld `kueche`) und Copy-Prompt ein, Ranking-Bonus, Startseite „Euer Geschmack“ + Filter. Bestehende Familien bekommen gutbürgerlich/schwäbisch/italienisch vorausgewählt. **Cheat Day** (`settings.cheatDay`, Wochentag 0–6): Automatisch füllen plant abends Fertiges (Cheat-Rezepte `cheat: true`, nie in normalen Vorschlägen), Fertigprodukte aus dem Vorrat (`readyMeals`/`readyRecipe`), Coach/Dashboard zählen den Tag nicht. **Vorrat buchen**: Verbraucht / „Statt X verwendet für <Gericht>“ (setzt `plan[].swap` + `plan[].booked`, „Gekocht“ zieht Gebuchtes nicht doppelt ab) / War falsch; Nachkaufen nur per Schalter. Nach „Gekocht“ kommt Leeres **nicht** mehr automatisch auf die Liste, sondern wird nachgefragt (`rebuySheet`).

- v38: Wochenplan zeigt **7 Tage ab heute** (rollierend, wie „Eure Woche“ auf Start), „Vorher/Nächste“ blättert je 7 Tage, beliebig weit; „Wann?“ zeigt 14 Tage + Datumsfeld „Später?“, danach springt der Plan zur passenden Woche (`planDays`, `offsetOf`). Fix in `icons.js`: Lucide-Einträge haben ein offenes `<svg>`; `I()` nimmt nur den Inhalt, sonst verschwand Text hinter Icons (z. B. „Clever kochen an“).

- v39: Vorrat: nach links wischen = Löschen (wie Einkaufsliste, `wireSwipe` mit `data-list="pantry"`), setzt nichts auf die Einkaufsliste. Einkaufsliste: „Erledigt“ aus- und einblendbar (`settings.hideDone`, nur auf dem Gerät).

- v40: **Redesign** nach Anthropics „frontend-design“-Skill + Apple HIG (CSS-Block „Gestaltung 2026“ am Ende von app.css): Kräutergrün `--tint #1f8a52`, SF Pro Rounded für Titel/Zahlen, schwebende Glas-Tab-Leiste, Titel wandert beim Scrollen in die Kopfzeile (`wireNav`), Abschnittsüberschriften ohne Großbuchstaben, keine Einblend-Animation je Abschnitt. Start: Gruß + Satz „Heute Abend gibt es …“ (`helloLine`), Karte „Nächstes Essen“ (`nextMealCard`, Knöpfe Gekocht / Fehlendes besorgen), Schnellzugriff. **Preis pro Portion** (`L.recipeCost`, Anteil statt ganzer Packungen, günstigster Laden, eigene Preise) auf Karten, Rezept, Start; Wochenkosten bei „Eure Woche“. **Willkommens-Fenster** einmal pro Person (`welcomeSheet`, `essen-welcome-seen`), danach Geschmacks-Abfrage.

- v41: Einkaufsliste: Erledigtes standardmäßig ausgeblendet, „Einkauf abschließen“ bricht nicht mehr um.

- v42: **Auswärts gegessen** (Coach, `member().meals`, privat): Freitext/Sprache, Claude schätzt kcal (`outsideMealPrompt`), zählt in `dayKcal`. **Zutat-Alternativen**: fehlende Zutat im Rezept antippen → `ingAltSheet` (`L.altsFor`, Vorrat zuerst); `L.withSwap` passt Zutaten, Mengen (Stk↔g), Schritte (eigene Zubereitung über `SWAPS[x].tips`), Name, kcal und Preis an; gilt beim Einplanen (`plan[].swap`) und Kochen. **Stories** oben auf Start (`storyGroups`/`openStory`: Schnell, Aus dem Vorrat, Kind, Angebot, Günstig, Saison; tippen = weiter, halten = Pause, runterziehen = zu). **„Für dich“-Wischen** (`openSwipe`, Klasse `.tinder`): rechts = in nächsten freien Platz einplanen, links = 30 Tage nach hinten; `S.swipes` (geteilt) → `L.tasteProfile`/`swipeBoost` lernt Merkmale (vegan, Eiweiß, Küche, Hauptzutat …); ↶ holt letzte Karte zurück. **Rückgängig** (`undoable`): Löschen, Ersetzen im Plan, Woche füllen, Kochen, Einkauf abschließen. Test: alle ~280 Knöpfe automatisch durchgeklickt (/tmp-Skript), keine JS-Fehler.

## 4. Wünsche und Regeln des Nutzers (verbindlich)
- Familie: kein Schweinefleisch, Fleisch nur mager (Hähnchenbrust, Pute, mageres Rind), nichts mit Knochen/Fett/Sehnen, keine Chicken Wings. Abnehmen. Wählerisches Kind: Nudeln, Nuggets, Tomatensauce, Gemüsesuppe, Maultaschen; Gemüse nicht verstecken. Mix aus veganem Fast Food, Kinderessen, Salaten, schwäbisch.
- Läden: Edeka, Penny, Netto; günstigsten Laden nennen. Preise sind Schätzungen, außer „✓ bestätigt“ (Kassenzettel/Hand).
- Bedienung: iPhone zuerst, Apple-Stil, sehr effizient, wenige Tipps, ruhige Animationen, sauberes Einrasten der Karten. Alles soll „intuitiv“ und flexibel sein (abwählen, ersetzen, anpassen).
- Chat: nie nur nachfragen – zu jedem Gericht sofort ein Rezept mit Knöpfen.
- Kosten: kostenneutral bauen; KI nur über den Schlüssel der Familie oder die Admin-Freigabe.
- Sicherheit: nie Secret-/Service-Role-Keys oder KI-Schlüssel ins Repo; keine Supabase-Sicherheitseinstellungen ohne den Nutzer ändern.

## 5. Designregeln (aus Apple HIG, Quelle: github.com/dickwu/apple-design-skill, nur als Referenz gelesen)
- Interface-Icons: einfach, einheitliche Größe und Strichstärke, Gewicht passend zum Text; Umriss in Listen/Toolbars, gefüllt in der Tab-Leiste; Vektor (SVG).
- Umsetzung: `IC(name)` aus `js/icons.js`; ein `MutationObserver` (`iconize`) tauscht bekannte UI-Emojis (`UI_ICONS`) automatisch gegen Icons. Neue Icons: Pfad aus Lucide in `icons.js` aufnehmen und in `UI_ICONS` eintragen. In `<option>`/`.no-ic` wird nicht ersetzt.
- Produkte: `prodIcon(name)` = farbige Kachel je Abteilung (`CAT_STYLE`) mit passendem Symbol (`GLYPH_WORDS`), wie in den iOS-Einstellungen.
- Farben: iOS-Systemfarben (Grün #34C759, Blau #007AFF, Orange #FF9500, Rot #FF3B30 …), Dark Mode über CSS-Variablen.

- v43: Tab **„Wir“** (statt Fotos; Fotos über 📷 im Vorrat). Schriftzug: Bricolage Grotesque (SIL OFL), Teilmenge `fonts/wir-bricolage.woff2`. Feed (Für alle/Gefolgt), Vollbild wie TikTok (`openReels`), Composer (bis 10 Bilder mit Editor: Filter, Licht, Zuschnitt, Text, Sticker; oder 1 Video; Umfrage 2–6 Optionen; Rezept aus Plan/Sammlung/eigenes), Kommentare mit Antworten, Likes, GIFs (Noto-Animationen), Profile mit Nickname, Folgen, Mitteilungen, Push (iOS nur als Home-Bildschirm-App), Einplanen aus Post (`tgPlan` legt `tg-<id>` in myRecipes an), Melden (3 Meldungen = automatisch versteckt), Tageslimit 20 Posts/200 Kommentare. App-Name soll später per Umfrage in „Wir“ gefunden werden.

- v44: **Kochmodus** (`openCook`, Klasse `.ck`): Bereitlegen-Liste, Schritt je Seite (Scroll-Snap), `L.stepTimers` (Zeiten aus dem Text, bei Spannen die längere), `L.stepIngredients`, Timer-Dock (`CK.timers`, Endzeit-basiert, Ton per WebAudio, Vibration, Ansage), Vorlesen (speechSynthesis), Sprachsteuerung (webkitSpeechRecognition, Befehle weiter/zurück/nochmal/Timer/Zutaten/stopp, pausiert beim Vorlesen), Bildschirm an (Wake Lock, sonst `assets/wach.mp4` stumm in Schleife). Einstieg: Rezept „Kochmodus starten“, „▶ Kochen“ auf der Karte „Nächstes Essen“, Plan-Eintrag, Stories, „Für dich“-Ende, „Wir“-Rezepte. `cookNow` fragt bei fehlenden Zutaten nach (Alternativen oder trotzdem). **Sparbericht** (`PAGES.sparen`, `saveCard` auf Start): `L.savingsReport` aus `priceLog` (Kassenzettel: neues Feld `rabatt` → `save`, Packungen `n`; sonst ≥ 8 % unter Katalogpreis) und `S.saveLog` (geteilt, `rescue` beim Kochen/Verbrauchen von Artikeln mit ≤ 2 Tagen Haltbarkeit über `L.rescuedFrom`, `waste` über neue Vorrat-Buchung „Weggeworfen“). „Weniger weggeworfen“ = Rückgang zum Vormonat. Teilen-Bild per Canvas (System-Teilen oder „Wir“). Stories: Einplanen öffnet „Wann?“ statt automatisch. „Wir“ zeigt „startet in Kürze“, wenn die Supabase-Tabellen fehlen.

- v45: **Drag & drop** pro Gericht (Start „Eure Woche“ und Wochenplan; `wireDrag`/`startDrag`, `data-drop="datum|slot"`, FLIP-Animation, Tauschen mit Toast). **Kinder-Modus** (`S.family.kids` je Familie, `PAGES.kinder`, `openKids`: Kind wählt Gericht frühestens max(2, Einkaufsintervall) Tage voraus, außer alles im Vorrat; Eintrag `wish.status='pending'` gelb, zählt nicht für Einkauf, bis ein Erwachsener bestätigt → `confirmWish` setzt Zutaten auf die Liste). **Favoriten je Person** (`S.favBy`, `PAGES.favoriten`, ♥ oben auf Start). **Familienname Pflicht** (`familyNameSheet`, kommt bei Familien ohne Namen). **Preise je Familie** (`S.family.priceMode`: auto = Kassenzettel, sonst Referenz-Katalogpreis; manual = nur eigene/bestätigte; off = keine Preise in Vorrat, Einkauf, Karten). Abfrage einmal per `priceModeSheet`, änderbar unter Einstellungen/Familie > Preise. Eigene Preise je Artikel im Vorrat-Editor (`S.settings.ownPrices[sorte] = {eur, qty}`, gehen in `L.unitPrice` vor). **Vorrat nach rechts wischen = Verdorben** (`.swipe-rot`, löscht und schreibt `waste` in `saveLog`, mit Rückgängig). **Obst & Gemüse zwischendurch** (`fruitCard` auf Start 9–21 Uhr, Roh-Snack-Idee, Erledigt bucht eine Portion ab und zählt ggf. als gerettet, Später = 4 h) und **Gesund-Erinnerung im Wir-Feed** (`healthNudge`, lokal, pro Tag ausblendbar). **Einführung mit Stimme** (`TOUR`, `startTour`, `maybeOfferTour`; Zustand je Gerät in `localStorage['essen-tour']` = {seen, off, mute, snooze}). **Neue Funktionen immer als Schritt mit `v: <Version>` an `TOUR` anhängen**: wer die Einführung kennt, bekommt beim Öffnen „Neu in Version X“ nur mit diesen Schritten. Abschaltbar unter Einstellungen.

- v46: Fix: Kinder-Modus öffnete sich unsichtbar (CSS für Kinder/Wünsche fehlte in v45). Neu: Farbe je Kind (`kid.color`, `KID_COLORS`) färbt den Kinder-Modus; Reiter „⭐ Für mich“ (Kindergerichte, eigene frühere Wünsche, Favoriten) und „✨ Ideen“ (alles andere). Der Kinder-Modus zeigt nur Gericht- und Tagauswahl, sonst nichts. Hinweise/Rückgängig (`toast`) erscheinen jetzt unten über der Tab-Leiste im App-Design (hell/dunkel), nicht mehr oben als dunkler Kasten. Küchen: 36 statt 21 (u. a. Chinesisch, Japanisch, Thailändisch, Vietnamesisch, Koreanisch, Kroatisch & Balkan, Französisch, Österreichisch, Ungarisch, Osteuropa, Skandinavisch, Libanesisch, Südamerikanisch, Karibisch, Afrikanisch), gelten auch für Claude-Rezepte. 10 neue feste Rezepte (griechisch, mexikanisch, kroatisch, thailändisch), ohne Rind (Test-Regel). Registrierung zuerst nur mit Vorname + Passkey (anonyme Anmeldung, dann Passkey anhängen, wie beim Einladungslink); braucht in Supabase „Allow anonymous sign-ins“ (nur der Nutzer schaltet das). Ist es aus, kommt automatisch das E-Mail-Formular mit Hinweis.

## 6. Testen
- `node --test tests/logic.test.js` (25 Tests in `tests/logic.test.js`).
- Oberfläche: Playwright-Skripte mit gemocktem Supabase/Claude (lokal `python3 -m http.server 8765`). Beispiele der Abläufe: Chat-Rezept → Korb, Gekocht mit Ersatz, Wischen, Kassenzettel mit Nachfrage/Ersatz, Dashboard, Suche, Android.
- Social ohne echte Cloud: `js/cloud.js` durch eine Mock-Datei ersetzen (In-Memory-DB in localStorage), dann alle Abläufe per Playwright.
- Nach jedem Push: ~70 s warten, live `sw.js`-Version prüfen.

## 7. Offen / Ideen
- Erledigt in v37: Küchen-Vorlieben beim Onboarding (siehe oben). Früherer Wunschtext: Neue Mitglieder/Familien tippen an, was sie gern essen (gutbürgerlich, italienisch, schwäbisch, fränkisch, asiatisch, orientalisch, mexikanisch, vegetarisch, veganes Fast Food, Salate …). Pro Familie speichern (geteilt im Haushalt), in den Einstellungen änderbar. Fließt in **alle** Claude-Prompts ein (Chat `chatSystem`, `customRecipePrompt`, Vorrat-Foto-Rezepte) und in das Ranking der eigenen Rezepte – unabhängig vom Abnehmziel.
- Rezept-Emojis auf Farbverlauf bleiben als Platzhalter, bis das Foto geladen ist (Fotos sind fest je Rezept; eigene Claude-Rezepte haben nur das Emoji, eigenes Foto möglich).
- Ersatz beim Kochen bucht nur Vorratsartikel derselben Abteilung; freie Zusatz-Zutaten („+ Zutat“) gibt es noch nicht.
- Gemüse/andere Abteilungen werden beim Bon nicht automatisch als Ersatz vorgewählt (bewusst, nur Auswahl von Hand).
- Einladungslink braucht „Allow anonymous sign-ins“ (Nutzer).
- Angebote/Bestpreise: Claude-Websuche, keine offiziellen Laden-APIs.
- Wir: Echtzeit-Aktualisierung und echte GIF-Suche fehlen noch.

## 8. Bekannte Macken
- Während eines Deploys kann kurz eine halbe Version geladen werden; die Heilung in `index.html` lädt einmal neu.
- Kassenzettel-Erkennung hängt von Fotoqualität und Claude ab; Vorschau immer prüfen lassen.
- Diagramm-Ticks bei sehr kleinen Preisänderungen können eng beieinander liegen.
