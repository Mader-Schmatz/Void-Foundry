# Fortschritt

Reihenfolge laut Absprache (2026-12-12): Fokus auf die Claude-Integration (M2), dafür nur ein schlankes M0 + Mini-Core vorab.

| Schritt | Stand |
|---|---|
| 1. Spike Transcripts (M2-Teil) | ✓ Ergebnisse in `docs/transcript-format.md`, Fixture in `tests/fixtures/transcript-sample.jsonl` |
| 2. Gerüst (M0) + Mini-Core | ✓ Tauri 2 + React + Vite + Vitest, Save/Load mit Version, Migrationen, atomarem Schreiben und 3 Backups, Fenster-State, 1 Generator, Offline-Fortschritt mit Popup |
| 3. Transcript-Watcher + Rechenkerne | ✓ Rust-Watcher (notify + 15-s-Poll, Byte-Offsets, Dedupe pro message.id/tool_use.id, Checkpoint zusammen mit dem Savegame), Parser mit Adapter-Interface, Rechenkerne mit Log-Formel, Tages-Softcap und Tool-Bonus, Tagesboost auf die Produktion, Save v2 mit Migration |
| 4. Statusleiste + Hook-Setup | ✓ Statusleiste „arbeitet/wartet“ (Hooks + end_turn-Heuristik), Button „Hook einrichten/entfernen“ mit Backup der settings.json, optionale Windows-Benachrichtigung (aus), Save v3 |

## Ausbau: Sonnensystem und Story (Plan vom 2026-12-12)
| Schritt | Stand |
|---|---|
| 1. Sonnensystem als Vollbild-Karte (PixiJS) | ✓ prozedurales System aus Seed (Stern, 5–7 Planeten, Asteroidengürtel, Sternenhimmel mit Parallaxe), Zoom/Pan, Planeten anklickbar, max. 30 fps / 10 fps ohne Fokus / Pause wenn verdeckt, Save v4 |
| 2. Story (Aurex Consortium) + Asteroidenbergbau | ✓ Intro und Logbuch (Aurex, abgefangene Helion-Signale, Bordcomputer), 4 Asteroidenfelder mit Vermessung, sichtbare Drohnen, Erz → Metall über Raffinerien, Energie aus Solararrays, Kristalle, schwere Drohnen, Save v5 |
| 3. Raumstationen + Handel im All | ✓ Raumstation Nexus (5 Stufen, +15 % Produktion je Stufe), Handelsstationen für Metall und Kristalle (Credits), Aurex-Lizenzen (Multiplikatoren, Offline-Cap +12 h), Frachtshuttles auf der Karte, Save v6 |
| 4. Expansion auf Planeten | ✓ Außenposten (5 Stufen) ab Nexus Stufe 3, Ertrag je Planetentyp (Lava → Metall, Gestein → Erz, Ozean → Credits, Eis → Kristalle, Gas → Energie), planetare Handelsposten (+20 % Credits), Lichter und Handelsposten auf der Karte, Save v7 |

## Runde 2: Juliens Feedback (2026-12-12)
| Teil | Stand |
|---|---|
| A. Logbuch-Popups, Einstellungsfenster (Leistung 15–120 fps, Benachrichtigungen), Claude-Status pro Projekt | ✓ |
| B. Skill Tree unten links, fester Pfad, Tooltips; jede Freischaltung per Sonde zum Aurex Access Point (Stufe 1: 10 s hin und zurück, bis 240 s), erste Einheit kommt aus dem Tree, Save v9 | ✓ (alte Spielstände behalten ihre Freischaltungen) |
| C. Aurex-Schiff + 3D-Nahansicht | ✓ three.js, nur beim Öffnen geladen und beim Schließen freigegeben. Ganz nah heranzoomen (oder Button „Nahansicht“) öffnet Schiff, Asteroidenfeld mit abbauenden Drohnen, Handelsstationen mit Shuttles, Planeten mit Stadtlichtern und Handelsposten, Access Point mit Sonde |

## Runde 3: Juliens Feedback (2026-12-12)
| Teil | Stand |
|---|---|
| Skill Tree als großes Fenster mit X | ✓ |
| Startbildschirm mit 3 Slots, World Settings (Seed zufällig/eigen, Leicht/Normal/Schwer) | ✓ Saves liegen jetzt in `slot-1..3`, ein alter Save wird Slot 1, gelöschte Slots landen in `deleted/`; Save v10 |
| Texturqualität Niedrig/Mittel/Hoch | ✓ Planetenoberflächen aus 3D-Noise im Web Worker (2D-Scheiben 128/256 px, 3D-Globen 1024/2048 px mit Relief und Lava-Glühen) |
| Schiff steuern | ✓ Fliegen zu Feldern, Planeten und Handelsstationen (Flugzeit nach Entfernung, auch offline). Am aktiven Feld liefern die Drohnen ins Schiff, sonst ins Lager. Außenposten nur vor Ort, Handel per Hand an der Station; Save v11 |
| Lagerstationen | ✓ Einfach 4→24 Plätze (Raster mit 4 Spalten), komplex 24→96 (12 Spalten), Stapel bis 150, einzeln oder alles entnehmen, Skill-Tree-Knoten nach dem Nexus |

## Runde 4: Juliens Feedback (2026-12-12)
| Teil | Stand |
|---|---|
| Grafik: Löcher in Asteroiden | ✓ Asteroiden sind jetzt geschlossene, glatte Körper (verschmolzene Ecken, Verformung nur nach Position); dazu Tone Mapping, Bloom (Mittel/Hoch), Atmosphärenrand an Planeten, Staub in Feldern |
| Nexus als eigene Station | ✓ Eigene Station am Startpunkt mit Habitatringen je Stufe, Solarflügeln und Andockarm, deutlich größer als das Schiff. Anklickbar, man kann hinfliegen und andocken (2D und 3D) |
| Access Point liefert nur Baupläne | ✓ Die Sonde bringt den Bauplan, gebaut wird unter „Bauen“ (auch Lizenzen/Upgrades). Startkapital leicht erhöht, damit die erste Drohne bezahlbar ist |
| Permanenter Claude-Reiter | ✓ Immer sichtbar oben: wartende Projekte oben und hervorgehoben (mit Wartezeit), darunter arbeitende |

## Runde 5: Juliens Feedback (2026-12-12)
| Teil | Stand |
|---|---|
| Start am Access Point | ✓ Das Schiff kommt am Aurex Access Point an, kein Feld ist vermessen. Feld Alpha (20 Erz, 1 min) und Feld Beta (35 Erz, 3 min) sind sofort vermessbar; Startkapital 60 Erz (Leicht 75) reicht für eine Vermessung, den Drohnen-Bauplan und die erste Drohne |
| Sonde startet vom Schiff | ✓ Auf der Karte fliegt die Sonde immer von der aktuellen Schiffsposition zum Access Point und zurück |
| Stapelgrößen | ✓ Einfaches Lager 1000 pro Platz, komplexes Lager 5000 |

## Runde 6: Erzverbrauch beim Fliegen (2026-12-12)
- Ursache: Es gab keinen Treibstoff. Die -15/s waren die Raffinerien, die Erz aus dem Laderaum verarbeiten, während die Drohnen (Schiff nicht am Feld) ins Lager liefern. Darum lief der Verbrauch nach der Ankunft weiter.
- Neu: echter Treibstoff. Ein Flug kostet einmal beim Start Erz (Entfernung / 50, mal 1 + 0,3 je erforschtem Knoten). Ohne genug Erz fliegt der Notantrieb kostenlos, aber dreimal so langsam (kein Festsitzen). Startkapital 85 Erz (Leicht 95, Schwer 90).
- HUD: Tooltip auf der Erz-Rate zeigt Drohnen, Raffinerien und Handel einzeln.

## Runde 7: Platzierung und Einstellungen (2026-12-12)
| Teil | Stand |
|---|---|
| Solar Arrays heißen Solarpaneele | ✓ |
| Vermessung | ✓ Nach Anzahl vermessener Felder: 10 s, 45 s, 3 min, dann 10 min |
| FPS | ✓ Standard 60, Auswahl 30/60/120/144, Hintergrund-Drosselung (5 fps) abschaltbar; die Simulation läuft unabhängig davon auf Echtzeit |
| Einstellungen | ✓ Eigene Datei `settings/` neben den Slots (atomar, 3 Backups), sofort bei jeder Änderung gespeichert, ungültige Werte einzeln auf Standard |
| Bauplattform | ✓ Hex-Raster, 5 Startplätze, Nexus +2 je Stufe, Asteroiden-Segment (neuer Knoten + Bau, 3 Stufen) +4 je Stufe. Module statt Einzelgebäude: jeder Kauf erhöht die Stufe, neue Module auf freien Plätzen, Verschieben kostenlos (Tausch). Save v12, alte Gebäude werden automatisch zu Modulen |
| Nachbarschaftsboni | ✓ Raffinerie +10 % je Solar- und je Drohnen-Nachbar, Solar auf sonnenzugewandtem Platz +25 %, Deckel +50 % pro Modul; addiert auf den Grundwert, nicht mit Upgrades multipliziert. Lizenz „Layout-Optimierer“ (+50 % Layout-Stärke) |
| Terrain | ✓ Per Seed: sonnenzugewandte Plätze und Kristalladern (Kristalladern noch ohne Wirkung) |
| Sichtbarkeit | ✓ Module in der Nahansicht unter dem Nexus (vorher unter dem Schiff), wachsen mit der Stufe |
| Prestige: Verteiler-Knoten, „Baupläne speichern“ | offen, kommt mit dem Prestige-System |

## Runde 8: Solar-Orbit, Hangars, Nexus-Dienste (2026-12-12)
- [x] Solarpaneele kreisen auf eigenen Solarplätzen um Schiff (4, +2 je Solarring) und Nexus, nicht mehr auf der Plattform
- [x] Drohnen wohnen in Hangars (Schiff 2, Nexus eigene), werden manuell an Feld/Planet in 8 s Reichweite eingesetzt; Schiffsdrohnen fliegen mit, außer sie bleiben bei Lager am Feld
- [x] Planetenabbau nur mit Aurex-Zertifikat (Gestein Erz, Lava mehr Erz, Eis Kristalle)
- [x] Plattform nur noch Verarbeitung + Energieverteiler (+15 % an Raffinerien)
- [x] Nexus: 4 Container-Buchten (leicht 1, komplex 2), erster leichter Container gratis, Nexus-Fenster mit Tabs Übersicht/Lager/Dienste/Börse/Aufträge
- [x] Dienste B1–B8: Anlegegebühren, Treibstoffverkauf, Werft, Börse mit schwankenden Preisen, Aufträge, Lagermiete, Helion-Besucher mit Story, sichtbare Besucherschiffe
- [x] Save v13 (alte Drohnen bauen am aktiven Feld weiter ab)

## Runde 9: Schiff, Module, Solar, Orbits, Sicht (2026-12-13)
- [x] Alles bewegt sich: Umläufe aus der Uhrzeit (innen ~6 h, außen ~24 h), Felder/Nexus/Stationen drehen mit dem Gürtel, Access Point fest; Kamera folgt dem gewählten Objekt
- [x] Nahansicht nutzt dieselbe Sonnenposition wie die Karte (Sonne sichtbar, Licht passt); am Feld zeigt die Schiffsansicht die Asteroiden
- [x] Bauplattform entfernt: Innenraum mit 5 Slots (Schiffserweiterung +1, max. 3), ein Typ pro Slot, max. 10, Depot, Nachbarboni links/rechts
- [x] Solar: große Paneele an ausfahrbaren Armen, drehen zur Sonne; 3 × 1,3^(Stufe−1), Sonnenfaktor 0,5–2; äußere Felder +30 % Erz und Kristalle
- [x] Neues Schiffsmodell (Antrieb, Tanks, Gitter, Radiatoren, Wohnmodul, Hangar)
- [x] Schiffsfenster (Klick aufs Schiff): Hülle, Abwehr, Module (gewöhnlich/selten/episch), Stationsladen, reisende Händler (warten), Trümmerzone Epsilon (gefährlich, Bonus bei halber Hülle)
- [x] Save v15 (Plattform und Hangars wandern in den Innenraum, Rest ins Depot)

## Runde 10: Drohnen, Solarflügel (2026-12-13)
- [x] Drohnen wieder sichtbar; Solarflügel im ISS-Stil, weiter vom Rumpf, folgen der Sonne auf zwei Achsen; feste Länge, je Stufe eine Decke mehr

## Runde 11: Raumstationen, Handelsstation, Abbau vor Ort (2026-12-13)
- [x] Nexus wird zur Raumstation an Feld/Planet (max. 1 je Ort): 5 Innenraum-Slots, 4 Solarflügel, 4 Containerbuchten, erster einfacher Container gratis
- [x] Drohnen liefern ans Schiff, wenn es da ist (Überlauf ins Stationslager), sonst ins Lager; Lager voll -> Drohnen pausieren
- [x] Schiff nimmt bei Ankunft das Lager bis zur Frachtgrenze mit; Fracht 5.000 je Ressource × 1,5 je Frachtraum-Stufe
- [x] Stationen: erste gratis, dann 4.000 Metall + 1.000 Credits × 3; Limit 1 + Stationsbau I–III
- [x] Handelsstation (Metall + Kristalle) platzierbar, alle Dienste, Umzug 500 Credits, Ortspreise
- [x] Abbau nur vor Ort, Drohnenreichweite I/II nach Gürtel-Nachbarn; globale Zuweisung nur noch Übersicht
- [x] Save v16 (Nexus -> Station am nächsten Feld, Lager zusammengelegt, nichts geht verloren)

## Runde 12: Lageranzeige, Paneele, Umlauf (2026-12-13)
- [x] Stationslager zeigt Füllstand „340 / 1.000“ mit Balken (ab 90 % gelb, voll rot + „Lager voll“) und Inhalt nur für Ressourcen, die die Station erzeugen kann
- [x] Container an der Station sind offene Käfige: Ladung steigt mit dem Füllstand, Lampe blau/gelb/rot
- [x] Sonnenrichtung einmal pro Schiff/Station aus dem Objekt-Mittelpunkt in Weltkoordinaten, jede Sekunde aus der echten Umlaufposition neu; Test prüft, dass alle Paneele parallel stehen
- [x] Handelsstation mit nachgeführten Solarflügeln; Radiatoren als getrennte helle Lamellen
- [x] Umläufe schneller: innerster Planet 2 h, äußerste Bahn 8 h (vorher 6/24 h)

## M7 – Fundament (2026-12-20, Plan in `docs/roadmap.md` 0.3)
- [x] Kartengeometrie und Flugplanung im Core (`src/core/geometry.ts`, `src/core/travel.ts`), Test-Spieler `tests/helpers/bot.ts`, Fixture v16
- [x] Sicherer Start (Save v17): Tanken am Access Point, an eigenen Stationen und an der Handelsstation gratis; Aurex-Notration füllt das Erz bis zu Vermessung + Drohnen-Bauplan + erster Drohne auf, solange keine Drohne da ist; 500 Seeds × 3 Schwierigkeiten × Alpha/Beta getestet; kurzer Ankunftstext
- [x] Treibstoff nach Schiffsgewicht: `ceil(Strecke / 50 × √(Masse / 100))`, Masse im Schiffsfenster sichtbar
- [x] Felder (Save v18): Vermessung kostet für jedes Feld gleich `20 × 4^(bekannte Felder)` Erz; Ertrag = Basis (1,6, Epsilon 3) × Zufallsfaktor 70–140 % aus Seed und Feld, sichtbar nach der Vermessung; alte Welten behalten ihre Werte (`fields.fixedYield`)
- [x] Lager und Export (Save v19): Container fassen ~45 min Förderung der Station (ohne Claude-Boost) und wachsen mit; was nirgends Platz hat, geht zu 40 % des Grundpreises in den Export (Erz 0,4 / Kristalle 24 Cr); Drohnen pausieren nie; Offline-Popup zeigt den Export
- [x] Aufträge (Save v20): Angebote warten 8 h, angenommene laufen nie ab (höchstens 5), Zurückgeben kostet 10 % der Belohnung (mind. 100 Cr)
- [x] Rechenkerne und Kristalle (Save v21): 1 Kern = 5 s kürzere Sonde, höchstens 50 %; Sondenflüge ab Stufe 5: 2/5/10/20 min; Stufe 6/7/8 kosten zusätzlich 25/80/200 Kristalle; Kristallpreis Börse 60, Handel 50, Aufträge 15 Stück
- [x] Energieverteiler +5 % je Einheit im Nachbarslot (Deckel +50 %)
- [x] Zielleiste (Save v22): immer genau ein nächster Schritt (`src/content/goals.ts`), kleine Belohnungen, alte Spielstände zählen erreichte Ziele ohne Belohnung
- [x] Leistung: gemessen `step` ≈ 0,06 ms je Tick, 8 h offline ≈ 21 ms. 3D-Ansicht zeichnet ohne Fokus 5 fps und nach 10 s ohne Eingabe höchstens 30 fps
- [x] Ablauftest mit Korridoren (`tests/flow.test.ts`, 3 Seeds, 4 h): erste Drohne < 6 min, Station < 25 min, erster Kristallknoten < 60 min, ganzer Baum nach 2–4 h (Bot: ~3,1–3,3 h), Treibstoff wächst langsamer als die Förderung, Offline in einem Stück = in Minutenschritten

Bekannt aus dem Bot: Credits stapeln sich ab Stunde 2 (über 1 Mio., großteils Export). Ausgaben dafür kommen mit M8/M9 (Sprungtor, Mk II/III).

## M8 – Sprungtor (2026-12-20, Plan in `docs/roadmap.md` 0.4)
- [x] Zähler pro System und gesamt (verdiente Credits, Metall, Kristalle, Export, Spielzeit), `meta` mit Sternenstaub, Sprüngen und Systemliste; Formel in `src/core/prestige.ts` (Save v23)
- [x] Bauplan „Sprungtor“ (Stufe 9, nach Stationsbau II + Planetenlandung, 50.000 Cr + 300 Kristalle, Sonde 30 min), 5 Segmente am Access Point (250.000 Metall, 500 Kristalle, 400.000 Cr), Teilmengen, Ring auf der Karte, Klick auf den Access Point öffnet die Baustelle (Save v24)
- [x] Sprung: Fenster mit X, 3 Zielsysteme mit Modifikator (Ruhig, Blasser Stern, Doppelstern, Helion-Revier, Kristallnebel) und Schwierigkeit, Liste „kommt mit / bleibt hier“, Speichern vor und nach dem Sprung (Save v25)
- [x] Schwellen 50/100/200/400 und Sternenstaub-Laden mit 6 Waren; Bonus +1 % je insgesamt verdientem Sternenstaub (Save v26)
- [x] Story „Das Echo“ mit TALLY als Bordcomputer, veraltete Texte korrigiert, jeder Eintrag ≤ 50 Wörter (Test)
- [x] Ablauftest: erstes Tor nach ~3–3,3 h (Bot), zweites nach 52–65 % der Zeit (Ziel war 60 %: die Sondenkette zum Bauplan, ~80 min, bremst), 10 Sprünge ohne Zahlenexplosion (~2,5e4 Erz/s), jeder Modifikator ohne Softlock

## M9 – Wachstum (2026-12-20, Plan in `docs/roadmap.md` 0.5)
- [x] Generationen Mk II/III: ein voller Slot (10 Stück) wird aufgerüstet, ×2,5 je Generation für Drohnen, Raffinerien, Energieverteiler und Solarpaneele. Die Generation gehört zum Slot (`state.slotMk`), Umbelegen und Depot ändern nichts; Stations-Slots nur angedockt (Save v27)
- [x] Baupläne „Fertigung Mk II“ (Stufe 6, 5.000 Cr) und „Fertigung Mk III“ (Stufe 8, 40.000 Cr). Kosten je Slot nach Bot-Messung: Mk II 15.000 Metall + 100 Kristalle + 150.000 Cr, Mk III 60.000 + 400 + 750.000, Paneele die Hälfte
- [x] Stationsausbau (Bauplan Stufe 8, 2 Stufen für 50.000 / 200.000 Cr, je +1 Innen-Slot pro Station) und Laden-Artikel „Stationsslot“ (150 Sternenstaub)
- [x] „Max kaufen“ und Lizenz „Aurex-Automatik“ (Bauplan Stufe 7, 25.000 Cr): Schalter pro Slot, kauft nur, solange die Rücklage (Einstellung 25/50/75 %, Standard 50 %) im Laderaum bleibt, läuft offline mit (Save v28)
- [x] Ablauftest: Erz/s nach 5 h 2,9–3,5× so hoch wie nach 2 h (ohne Sprung), erstes Tor weiter in 2–4 h, zweites ≤ 70 %, 10 Sprünge ~2e5 Erz/s (weit unter 1e15)
- Bekannt: Während das Tor gebaut wird, ist Metall knapp, darum beginnen die Mk-Aufrüstungen beim Bot erst danach. Credits stapeln sich spät im System weiter (bis 2,7–5,5 Mio. nach 5 h ohne Sprung), weil Kristalle Mk III begrenzen; sie zählen aber für den Sternenstaub.

## M10 – Expeditionen und Events (2026-12-20, Plan in `docs/roadmap.md` 0.6)
- [x] Inbox im Core (`src/core/inbox.ts`): ab der ersten Station alle 30–60 min ein Event (seeded aus Systemseed und Zähler), höchstens 5 offen, Angebote 8 h, Zeit-Boni ab Annahme laufen offline weiter (Save v29)
- [x] 9 Events in `src/content/events.ts` (Erzaufkäufer, Kristallsammler, Meteoritenschauer, Sonnenwind, Notruf, Verirrte Sonde, Drohnen-Veteranen, Inspektion Aurex, Funkecho), Fenster „Eingang“ mit Zähler im HUD
- [x] Expeditionsschiff (Bauplan Stufe 7 nach Stationsbau I, Bau 20.000 Metall + 50.000 Cr), eigene Hülle/Abwehr und 3 Modulplätze, Module kommen mit über den Sprung (Save v30)
- [x] 9 Missionen in `src/content/expeditions.ts`, immer Erfolg, Beute nach der Förderung beim Start, gut ausgerüstet ×1,25 und zweiter Wurf; Ergebnis wartet ohne Ablauf im Eingang und lässt sich nicht wegwerfen; Story „Wrack“, „Relaisstation“, „Signalquelle“, „Funkecho“
- [x] Abbau-Module +6/12/20 %, Deckel +50 % (R16)
- [x] Frachtshuttle je Station (8.000 Metall + 20.000 Cr, angedockt bauen): alle 20 min bis 25 % des Laderaums aus den Containern ins Schiff, wartet bei vollem Laderaum (Save v31)
- [x] Ablauftests: höchstens 5 offene Events, Expedition und Beute in jedem Lauf, 24 h weg ohne Verlust; erstes Tor weiter in 2–4 h (mit Expeditionsschiff beim Bot 0–13 min später)
- Bekannt: Nicht eingesammelte Ergebnisse bleiben beim Sprung im alten System, nur ihr Sternenstaub kommt mit; eine laufende Mission endet beim Sprung. Das Sprungfenster sagt beides vorher.

## M11 – Statistiken und Achievements (2026-12-27, Plan in `docs/roadmap.md` 0.7)
- [x] Zähler (Save v32): Coding-Werte pro Kalendertag für die letzten 90 Tage (Tokens nach Typ, Tool-Calls, Sessions, Zeit „Claude arbeitet“ und „Claude wartet“), Tage mit Claude insgesamt; Spielzähler für dieses System und gesamt (Expeditionen, angenommene Events, erfüllte Aufträge, Besucher, Aktionen während Claude arbeitet, längste Zeit ohne Energiemangel)
- [x] Fenster „Statistik“ mit X: Reiter Spiel (dieses System / gesamt), Coding (heute / 7 Tage / Monat / gesamt) mit Monatsübersicht (ein Balken pro Tag, laufender und die zwei vorigen Monate, wählbar Arbeitszeit, Sessions, Tool-Calls, Output)
- [x] 24 Achievements als Daten in `src/content/achievements.ts`, Prüfung einmal pro Step (offline mit), gespeichert in `meta` und damit über den Sprung (Save v33). Alte Saves bekommen beim ersten Step, was sie schon erfüllen. Boni addieren sich (alle zusammen +35 %) und wirken auf Produktion, Erz, Metall, Kristalle, Credits, Solar, Gebühren oder Sternenstaub
- [x] Reiter „Erfolge“ im Statistik-Fenster, Zähler am Statistik-Knopf für neue, ruhige Zeile im Logbuch (kein Popup)
- [x] Tests: Tages-Eimer, Ansichten, Zähler, Save-Rundlauf und Fixtures v31/v32, Boni, Sprung; Ablauf: ein erster Lauf (4 h) bringt beim Bot 10 Achievements, über 10 Sprünge bleiben alle Boni unter +40 % und „< 1e15/s“ hält. Der Step kostet mit Prüfung etwa 0,02 ms mehr (0,10 statt 0,08 ms)
- [x] Statistik-Fenster neu gestaltet nach Julians Antworten (2026-12-29): Skill-Tree-Größe, vier Kacheln oben mit Symbolen und Farben; Spiel in Gruppen, „gesamt“ erst nach dem ersten Sprung, Liste der Systeme (Save v34: Spielzeit, Besonderheit, Schwierigkeit pro System); Coding mit Zeiten oben, Tokens aufklappbar, Kalender mit einem Kästchen pro Tag; Erfolge als Abzeichen mit Fortschritt und Filter
- Bekannt: Die Zeiten „arbeitet“ und „wartet“ zählen nur, solange das Spiel läuft. „Fremdes Licht“ zählt erst ab v33, frühere Tore in Systemen mit Modifikator nicht rückwirkend.

## M12 – Figuren und Legierung (2026-12-29, Plan in `docs/roadmap.md` 0.8)
- [x] Figuren-Mechanik (Save v35): Personen kommen mit ihren Angeboten über den Eingang, jedes angenommene Angebot ist ein Geschäft; Vertrauen 0–5 nach Geschäften (1/2/4/6/9), sinkt nie, bleibt über den Sprung (`meta.characters`)
- [x] Sechs Figuren in `src/content/characters.ts`: Mara Selin (Händlerin, führt den reisenden Händler, ab Vertrauen 3 seltenere Module, ab 5 noch seltener und 10 % Rabatt), Ilias Brandt (Spekulant: Erz, ab Vertrauen 2 auch Metall zum festen Kurs, ab 3 und 5 je +10 %), Henrik Voss (Gießer), Juna Ferro (Reisende: Metall gegen Rechenkerne), Dr. Okoro (Aurex), Vera Lind (Helion: Metall gegen Kristalle, nur Story). Bestehende Events haben jetzt ein Gesicht
- [x] Legierung (Save v36): Gießerei (Bauplan nach dem ersten Geschäft mit Henrik, 20 Metall + 0,2 Kristalle → 1 Legierung pro Sekunde und Einheit, auch offline), Henrik verkauft bis zu 1.000 Legierung zu 300 Cr, Mk IV (250k Metall, 1.500 Kristalle, 3 Mio. Cr, 3.000 Legierung, ab 3 Geschäften mit Henrik), drei späte Upgrades mit Legierung (ab 4 Geschäften)
- [x] Reiter „Kontakte“ im Eingang mit gezeichneten Porträts (SVG aus Daten), Vertrauen, Vorteilen und Geschichten; Angebote zeigen Porträt und Namen
- [x] 18 Story-Einträge (je drei pro Person bei Vertrauen 1, 3, 5)
- [x] Tests: Vertrauen, Freischaltungen, Händlerin, Tauschangebote, Legierung, Mk IV, Save v34/v35, Sprung; Ablauf: über 10 Sprünge trifft der Bot mindestens 4 Personen
- Bekannt: Alle Werte sind erste Schätzungen (TODO(balance)); das Paket „Balancing“ kommt nach Optik und 3D. Der Bot baut keine Gießerei.

## M13 – Optik und 3D (2026-12-29, Plan in `docs/roadmap.md` 0.9)
- [x] Sprungtor in der Nahansicht (`src/ui/close/gate.ts`): fünf Ringbögen neben dem Aurex Access Point. Fertige Bögen sind Rumpf, der Bogen in Arbeit zeigt sein Gerüst und wächst mit den Lieferungen, offene sind nur angedeutet. Fertig füllt ein ruhiges Feld den Ring. Auf der Karte füllt sich der laufende Bogen anteilig
- [x] Schiffe der Figuren (`src/ui/close/visitors.ts`): jede Person hat ein eigenes kleines Schiff in den Farben ihres Porträts. Wer ein offenes Angebot hat (und Mara, solange der Händler wartet), liegt an einem Port der Handelsstation, ohne Handelsstation an der ersten Raumstation (`presentCharacters` im Core)
- [x] Lackierungen (Save v37): sechs Lacke im Sternenstaub-Laden (Aurex-Werkslack gratis, 15–60 Sternenstaub), einmal gekauft für immer, Wechsel kostenlos, bleiben über den Sprung (`meta.paints`, `meta.paint`)
- [x] Kurze Animationen (2,5 s, nur nach eigener Aktion, Einstellung „Kurze Animationen“, an): Ring und Spur beim Sondenstart (gold) und Expeditionsabflug (blau) auf der Karte, ein ruhiger Lichtschleier beim Torsprung
- [x] Innenräume: Raumstation als Schnitt mit Modulen, Fachwerk, Dock und Kern wie das 3D-Modell; Handelsstation als Draufsicht mit sechs Räumen (Klick öffnet den Reiter) und den angedockten Schiffen
- Offen: Abnahme auf Julians PC (Leistung, Aussehen). 3D ist hier nur mit Software-Rendering geprüft.

## M14 – Balancing im Spätspiel (2026-12-29, Plan in `docs/roadmap.md` 0.10, Julian: alle drei Ideen)
- [x] Aurex-Konzessionen (Save v38): an der Handelsstation, je Stufe +5 % Produktion, 250k × 1,8^Stufe Credits, nur bis zum Sprung
- [x] Kristalle an der Börse kaufen (Save v39): 100 Stück für 40k Cr, jeder Kauf treibt den Preis (× (1 + Nachfrage)²), die Nachfrage halbiert sich alle 2 h Spielzeit
- [x] Restguthaben beim Sprung: +10 % Sternenstaub je Zehnerpotenz über 1 Mio. Cr (10 Mio. ≈ +10 %), höchstens +25 %
- [x] M12 nachjustiert: Ereignisse alle 20–45 min (vorher 30–60), Henrik häufiger, Mk IV ab 2 Geschäften mit Henrik (vorher 3), Legierungs-Upgrades ab 3 (vorher 4)
- [x] Bot nutzt Konzessionen und Kristallkauf. Gemessen nach 6 h: 6–7 Konzessionen, übrig 5–8 Mio. Cr, also weniger als die nächste Stufe kostet (Test). Korridor „Stunde 5 gegen Stunde 2“ misst jetzt abgebautes Erz pro Stunde, 1,9–4,2×, Grenze auf 1,8× gesenkt
- Bekannt: Der Bot baut keine Gießerei, Mk IV und Legierung sind daher nur in Einzeltests geprüft. Alle Werte sind TODO(balance)

## Offene Punkte
- Besucher an Stationen sind noch nicht umgesetzt.
- RAM-Budget auf ~450 MB angehoben (Release gemessen 448 MB, davon 37 MB die EXE, Rest WebView2).
- Rechenkerne-Balancing (`claudeBalance` in `src/content/balance.ts`) ist eine erste Schätzung: 1 Session ≈ +14 %, 3 Sessions ≈ +25 %, 8 Sessions ≈ +30 % Produktion. Der Boost hängt an den heute verdienten Kernen und beginnt jeden Tag neu; die Kerne selbst bleiben als Währung (für Forschung in M3).
- Beim allerersten Start wird vorhandene Transcript-Historie übersprungen (kein rückwirkender Bonus).
- Transcript-Pfad lässt sich mit der Umgebungsvariable `VOID_FOUNDRY_TRANSCRIPTS` überschreiben (UI-Einstellung folgt).
- Fixture enthält noch keine `end_turn`-Zeile; die Heuristik ist nur mit synthetischen Events getestet.
- Der Hook ruft die Spiel-EXE selbst mit `--void-foundry-hook` auf (statt eines eigenen `tools/hook-writer`). Nach einem Umzug der EXE den Hook neu einrichten.
