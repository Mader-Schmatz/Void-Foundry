# Void Foundry – Analyse und Roadmap

> **Status:** Alle Abschnitte 1–8 fertig (2026-12-13). Julians Antworten sind eingearbeitet (2026-12-19, Abschnitt 0, Originaltext in `docs/roadmap-antworten.md`). **M7 ist umgesetzt (2026-12-20, Saves v17–v22, Stand in `docs/progress.md`).** **M8 ist umgesetzt (2026-12-20, Saves v23–v26).** **M9 ist umgesetzt (2026-12-20, Saves v27–v28).** **M10 ist umgesetzt (2026-12-20, Saves v29–v31).** **M11 ist umgesetzt (2026-12-27, Saves v32–v34).** **M12 Figuren ist umgesetzt (2026-12-29, Saves v35–v36).**
> **Wo Julians Antworten dem Rest dieser Datei widersprechen, gelten seine Antworten (Abschnitt 0).**
> Stand des Codes: Branch `claude/project-thread-nuz7pl`, Commit `f3cc8e6` (Save v16), 18 Testdateien mit 158 grünen Tests, `tsc` und ESLint sauber (geprüft am 2026-12-13).
> Diese Datei enthält nur Analyse und Planung. Es wurde kein Spielcode geändert.

---

## 0. Entscheidungen von Julian (2026-12-19)

Julians Antworten stehen wörtlich in `docs/roadmap-antworten.md`. Hier die Folgen für diese Roadmap. Abschnitte 1–8 bleiben als Analyse stehen, die Punkte unten haben Vorrang.

### 0.1 Was sich an der Roadmap ändert

| Thema | Entscheidung | betrifft |
|---|---|---|
| Rechenkerne (A1) | Kerne verkürzen die Sondenflugzeit zum Access Point, höchstens 50 %. Jeder Knoten bleibt ohne Kerne erreichbar. Kerne aus Aurex-Aufträgen zählen nur hierfür, nie für den Tagesboost. | R5 entfällt in dieser Form, B14 |
| Lagergröße (A2, C3) | Ein Container hält etwa 45 min Förderung der Station und wächst mit ihr. Danach Überlauf-Export zu 40 %, ohne Schalter. Drohnen pausieren nie. | R2, Spec 7.2 |
| Angebote und Aufträge (A3) | Angebote haben eine großzügige Annahmefrist. Angenommene Aufträge laufen nie ab, können gegen Kosten abgebrochen werden. Höchstens 5 gleichzeitig. | R8, B10 |
| Reisekosten (A4) | Kein Forschungsfaktor mehr. Treibstoff hängt am Schiffsgewicht (Paneele, Abteile, Drohnen …), wächst langsamer als das Einkommen, Anzeige in der Schiffskonfiguration. Notreise ohne Treibstoff ist immer möglich. | R15, B2 |
| Leistung (A5) | Alte Grenzen aus CLAUDE.md gelten nicht mehr: so viel RAM/CPU wie für flüssiges Spielen nötig. Standard bleibt 60 fps, starke Drosselung ohne Fokus und minimiert, 3D pausiert ohne Bewegung, `syncWorld` raus aus dem heißen Pfad. | R17, B16 entfällt |
| Texte (A6) | Alle veralteten Texte an die gewählte Story anpassen. | R18 |
| Architektur (A7) | Claude entscheidet frei, größere Umbauten vorher als Plan. Saves gehen nie kaputt: jede Version mit Migration und Fixture. | alle |
| Start (B1) | Spec 7.1 umsetzen, höchste Priorität, Test über 500 Seeds × alle Schwierigkeiten × Alpha/Beta. | R1 |
| Felder (B2) | Alle Felder kosten anfangs gleich viel, jede Vermessung verteuert die nächste. Ertragsfaktor zufällig (seeded, im Save), etwa 70–140 % des Basiswerts, erst nach der Vermessung sichtbar. Kristall- und Gefahrenfelder behalten ihren Typ. | neu in M7 |
| Story (C1) | Variante A „Das Echo“, Bordcomputer TALLY aus C als Stimme, ≤ 50 Wörter je Eintrag. | R18 |
| Reihenfolge (C2) | Sprungtor vor Expeditionen. CLAUDE.md angepasst. | Pakete |
| Sternenstaub (C4) | Schwellen-Boni (50/100/200/400) **und** ein Laden. Bonus und Schwellen hängen am insgesamt verdienten Sternenstaub, der Laden zieht nur vom Guthaben ab. | R3, Spec 7.3 |
| Sprung überlebt (C5) | Sternenstaub, Statistiken, Claude-Daten, Einstellungen, **eingebaute Schiffsmodule, Schiffsfarben und Optik**. | R3 |
| Wachstum (C6) | Mk II/III für Drohnen, Raffinerien, Solar **und** gelegentlich neue Slots über Forschung/Prestige. Moderate Faktoren, Test „10 Prestiges < 1e15/s“ Pflicht. | R6 |
| Aufräumen (C7) | Energieverteiler wie B6 umbauen. Kristalle werden Forschungswährung (höhere Knoten, Torsegmente, Mk-Aufrüstung), Verkaufspreis sinkt deutlich. **Lagermiete und Besucher-Dienste bleiben.** | B6, B9 entfällt, R16 |
| Expeditionen (C8) | Eigenes Expeditionsschiff über Forschung, das Hauptschiff baut weiter ab. | R9 |
| Forschung (C9) | Der Bauplan-Baum bleibt das Forschungssystem. **Kein Labor (R5) vorerst**, erst wieder vorschlagen, falls nach M8 Wachstum fehlt. | R5 zurückgestellt |
| Schwierigkeit (C10) | Wird bei jedem Sprung neu gewählt, zusammen mit dem Zielsystem. | R20 |

### 0.2 Neue Pakete

| Paket | Inhalt |
|---|---|
| **M7 – Fundament** | R1 (B1), Reisekosten nach Gewicht (A4), Lager 45 min + Export (A2/C3, R2), Felder mit Zufallsertrag (B2), Aufträge mit Annahmefrist (A3), Rechenkerne für Sonden (A1), Energieverteiler (C7/B6), Leistung (A5, R17), Zielleiste (R4), Geometrie im Core (R13), Flow-Test und Fixtures (R19) |
| **M8 – Sprungtor** | R3 mit Schwellen und Laden (C4) und Übertrag (C5), R11-Basiszähler, R18 Story „Das Echo“ + TALLY mit Textkorrekturen (C1, A6), R20 mit Systemwahl und Schwierigkeit pro Sprung (C10) |
| **M9 – Wachstum** | Mk-Generationen und neue Slots (C6, R6), Kristalle als Forschungswährung inkl. neuem Preis-Balancing (C7), R7 Legierung falls nötig, R14 Komfort |
| **M10 – Expeditionen und Events** | R8 Inbox mit Annahmefristen (A3), R9 mit eigenem Expeditionsschiff (C8), R16 nur Module (Dienste bleiben), R10 Shuttles |
| **M11 – Statistiken und Achievements** | R11-Ansicht, R12 |

Hinweis zu C7: Der Kristall-Preis und die Kristallkosten der Knoten hängen eng mit A1 (Sonden) zusammen. Ich ziehe deshalb den Teil „Kristalle bezahlen höhere Knoten, Verkaufspreis sinkt“ nach M7 vor. Mk-Aufrüstung und Torsegmente kommen mit M8/M9 dazu.

### 0.3 Plan für M7 (umgesetzt am 2026-12-20)

Die Rechnungen zu A2, A4 und C7 stehen hier. Jede Save-Version bekommt eine eigene Migration und eine Fixture-Datei aus der Version davor.

**Reihenfolge und Save-Versionen**

| Schritt | Inhalt | Save |
|---|---|---|
| 1 | Fixture `v16.json` anlegen; `SystemGeometry` nach `src/core/geometry.ts` (R13); Flow-Bot als Test (R19, erst nur messen) | – |
| 2 | Sicherer Start (Spec 7.1): Access Point tankt gratis, Starthilfe bei 0 Drohnen, Test 500 Seeds × 3 Schwierigkeiten × Alpha/Beta | v17 |
| 3 | Reisekosten nach Gewicht, Anzeige in der Schiffskonfiguration, Notreise immer möglich | – (wird berechnet) |
| 4 | Felder: gleiche Startkosten, steigend; Zufallsertrag im Save; sichtbar nach Vermessung | v18 |
| 5 | Container 45 min, Überlauf-Export, Drohnen pausieren nie | v19 |
| 6 | Aufträge: Annahmefrist, angenommen ohne Ablauf, Abbruch gegen Kosten, max. 5 | v20 |
| 7 | Rechenkerne verkürzen Sonden; Kristalle als Zusatzkosten ab Stufe 6, neuer Kristallpreis | v21 |
| 8 | Energieverteiler pro Einheit (B6) | – |
| 9 | Zielleiste (R4) | v22 (erledigte Ziele) |
| 10 | Leistung: `syncWorld` nur beim Laden und nach Aktionen, 3D-Pause ohne Bewegung, Drosselung ohne Fokus | – |
| 11 | Flow-Test scharf schalten mit Zielkorridoren, `docs/progress.md` | – |

**A2 – Rechnung zur Lagergröße**

Förderung einer Station = Drohnen-Einheiten × Erz je Einheit × Feldfaktor × Lizenzen × Produktionsbonus (ohne Claude-Boost, damit die Größe nicht täglich schwankt).

| Zeitpunkt | Station | Förderung | 45 min | heute (einfacher Container) |
|---|---|---|---|---|
| ~15 min, erste Station | 10 Minen-Drohnen, Feld 1,0, Bonus 1,15 | 11,5 Erz/s | 31.000 | 4.000 (≈ 6 min) |
| ~1 h | 50 schwere Drohnen × 8, Feld 1,0, Firmware 1,5, 2 Stationen 1,3 | 780 Erz/s | 2,1 Mio | 4.000 (≈ 5 s) |
| ~2–3 h | wie oben, äußeres Feld 1,3 × Zufall 1,4, 3 Stationen 1,45 | 1.580 Erz/s | 4,3 Mio | 4.000 (≈ 3 s) |
| M9, Mk III (Faktor 2,5 je Generation) | 50 Einheiten Mk III | ~10.000 Erz/s | 27 Mio | – |

Formel: `Kapazität(einfacher Container, Stufe 1) = max(4.000, Förderung × 2.700 s)`, verteilt auf seine 4 Plätze (Stapelgröße = Kapazität / 4). Jede Ausbaustufe bringt wie heute weitere Plätze mit derselben Stapelgröße, also +45 min je 4 Plätze. Komplexe Container haben dieselbe Stapelgröße und starten mit 24 Plätzen (4,5 h). Werden Drohnen abgezogen, schrumpft die Kapazität, der Inhalt bleibt aber vollständig liegen (nur neues Material geht dann in den Export).

**A4 – Formel für die Reisekosten**

```
Gewicht (t) = 100 (Rumpf)
            + 1 je Minen-Drohne, 3 je schwerer Drohne, 6 je Raffinerie, 2 je Energieverteiler (im Schiff)
            + 2 je Solar-Einheit, 10 Solarring, 25 je Schiffserweiterung, 5 je Frachtraum-Stufe, 3 je Modul
Treibstoff = ceil( Entfernung / 50 × sqrt(Gewicht / 100) )   // Erz
gratis ab Access Point, eigener Raumstation und Handelsstation
zu wenig Erz → Notreise ohne Treibstoff, 3× langsamer (immer möglich)
```

| Zeitpunkt | Gewicht | Faktor | ein Sprung im Gürtel (700–1.400 Einheiten) | Einkommen | Kosten in Sekunden Einkommen |
|---|---|---|---|---|---|
| Start | 100 t | 1,00 | 14–28 Erz | – | (Access Point gratis) |
| ~15 min | ~160 t | 1,27 | 18–36 Erz | ~35 Erz/s | ~1 s |
| ~1 h, Schiff voll | ~650 t | 2,55 | 36–72 Erz | ~600 Erz/s | ~0,1 s |

Die Wurzel sorgt dafür, dass doppeltes Gewicht nur +41 % Treibstoff kostet, während das Einkommen linear mit den Einheiten wächst. Der Ausbau fühlt sich also nie wie eine Strafe an. Gewicht und Kosten zum gewählten Ziel stehen in der Schiffskonfiguration.

**C7 – Kristall-Balancing**

Kristallförderung je Drohnen-Einheit: Gamma 0,002/s, Delta 0,004/s, Epsilon 0,006/s (× 1,5 bei halber Hülle), Eisplanet 0,006/s.

| Quelle | Kristalle/h |
|---|---|
| 30 Einheiten am Schiff, Gamma (ab ~40 min) | 216 |
| Station mit 50 Einheiten an Gamma | 360 |
| Station mit 50 Einheiten an Delta | 720 |
| typisch ab Stunde 2 (Schiff + 2 äußere Stationen) | ~1.000–1.300 |

Neue Kristallkosten (zusätzlich zu den heutigen Kosten der Knoten):

| Stufe | Knoten | Kristalle je Knoten | Summe |
|---|---|---|---|
| 1–5 | 15 | 0 | 0 (Kristalle gibt es erst ab ~40 min) |
| 6 | 5 | 25 | 125 |
| 7 | 5 | 80 | 400 |
| 8 | 4 | 200 | 800 |
| Sprungtor-Knoten und Segmente (M8) | – | 300 + 500 | 800 |

Gesamt ~2.100 Kristalle zwischen Minute 40 und Stunde 3,5. Bei ~200 bis ~1.300 Kristallen pro Stunde passt das in das Ziel „erstes Tor nach 2–4 h“. Der Flow-Test sichert es ab.

Neue Preise (bisher Börse 450, Kristallhandel 400, Export geplant 180):

| | alt | neu |
|---|---|---|
| Börse (Grundpreis, ±35 %) | 450 Cr | 60 Cr |
| Kristallhandel (automatisch) | 400 Cr | 50 Cr |
| Überlauf-Export (40 %) | (180) | 24 Cr |
| Auftrags-Referenzpreis | 450 Cr | 60 Cr, Liefermenge 2 → 15 |

Wirkung: 0,1 Kristalle/s brachten bisher ~45 Cr/s (mehr als der ganze Metallhandel), jetzt ~5 Cr/s. Kristalle sind damit Forschungsstoff, Überschuss bleibt verkaufbar.

**A1 – Rechenkerne für Sonden**

`1 Kern = 5 s kürzere Flugzeit`, höchstens 50 % der Flugzeit, einsetzbar beim Start oder während des Flugs. Mit den heutigen Flugzeiten (10 s bis 240 s) spart man höchstens 2 min pro Sonde, das ist kaum spürbar. **Vorschlag:** Flugzeiten ab Stufe 5 verlängern (Stufe 5: 2 min, 6: 5 min, 7: 10 min, 8: 20 min, Sprungtor: 30 min). Dann spart ein voller Claude-Tag (60–290 Kerne) bis zu 24 min, und die Sonde läuft in langen Claude-Phasen sinnvoll im Hintergrund. Sie läuft wie bisher auch offline weiter.

**A3 – Aufträge**

Angebote: 3 sichtbar, Annahmefrist 8 h (bisher 1,5–2,5 h Laufzeit). Angenommene Aufträge: höchstens 5, laufen nie ab. Abbruch kostet 10 % der Belohnung in Credits (mindestens 100). Der Zufall läuft über einen Zähler im Save (deterministisch).

**B2 – Felder**

Vermessung: `20 Erz × 4^(bereits vermessene Felder)`, also 20, 80, 320, 1.280, 5.120 Erz. Ertragsfaktor: Basis 1,6 für alle normalen Felder, äußere Felder behalten +30 % und Kristalle, Epsilon behält Gefahr und Basis 3. Zufall: Mittelwert aus zwei Zufallszahlen im Bereich 0,7–1,4 (häufiger mittlere Werte, keine Ausreißer), aus dem System-Seed, beim Spielstart erzeugt und gespeichert. Alte Spielstände behalten ihre bisherigen Werte.

**Tests, die mit M7 dazukommen:** Start über 500 Seeds × 3 × 2; Reisekosten wachsen langsamer als das Einkommen; Notreise immer möglich; Feldfaktoren im Bereich und reproduzierbar; Container = 45 min ± 5 %; Export statt Pausieren, Chunk-Invarianz, Offline-Korridor ≥ 80 %; Angebote laufen ab, angenommene nie, max. 5, Abbruchkosten; Kerne kürzen höchstens 50 %, jeder Knoten ohne Kerne erreichbar; Kristallpreis < Forschungswert; Verteiler-Slot ≥ Raffinerie-Slot; Migrationen v17–v22 mit Fixtures.

---

### 0.4 Plan für M8 – Sprungtor (umgesetzt am 2026-12-20)

Grundlage sind Spec 7.3, C4, C5, C1, C10 und R20. Die Zahlen sind an die Wirtschaft nach M7 angepasst. Gemessen mit dem Test-Bot (Seed 12345, Aktion jede Minute):

| Minute | Metall/s | Erz/s | Kristalle/h | Credits (Bestand) | Metall gesamt |
|---|---|---|---|---|---|
| 60 | 55 | 1.060 | 530 | 6 Tsd. | 78 Tsd. |
| 120 | 65 | 1.530 | 820 | 236 Tsd. | 292 Tsd. |
| 180 | 65 | 1.650 | 920 | 613 Tsd. | 527 Tsd. |
| 240 | 65 | 1.760 | 980 | 1,07 Mio. | 762 Tsd. |

Metall bleibt ab Stunde 2 bei ~65/s (≈ 235 Tsd./h), Credits wachsen um ~440 Tsd./h (großteils Export), Kristalle um ~1.000/h.

**Reihenfolge und Save-Versionen**

| Schritt | Inhalt | Save |
|---|---|---|
| 1 | Zähler pro System und gesamt (R11-Basis): verdiente Credits, Metall, Kristalle, Export, Spielzeit; `meta` mit Sternenstaub, Sprüngen, Systemliste; Formel in `src/core/prestige.ts` mit Tests | v23 |
| 2 | Bauplan „Sprungtor“ + 5 Segmente am Access Point, Lieferung in Teilmengen aus dem Laderaum, Baustelle auf Karte und in 3D wächst mit | v24 |
| 3 | Sprung: großes Fenster mit X, 3 Zielsysteme mit Modifikator zur Wahl + Schwierigkeit, Liste „nimmst du mit / bleibt hier“, Backup `pre-jump`, Autosave direkt danach | v25 |
| 4 | Schwellen-Boni (50/100/200/400) und Sternenstaub-Laden | v26 |
| 5 | Story „Das Echo“ mit TALLY als Stimme, veraltete Texte korrigieren, Test „jeder Eintrag ≤ 50 Wörter“ | – |
| 6 | Ablauftest: erstes Tor in 2–4 h, zweites in ≤ 60 % der Zeit, jeder Modifikator ohne Softlock, 10 Sprünge ohne Zahlenexplosion | – |

**Tor**

- Bauplan `jumpGate`, Stufe 9, Voraussetzung `stationBuild2` und `planetLanding` (also **nicht** der ganze Baum, sonst wird es zu spät: der Bot braucht für alle Knoten ~3,2 h). Kosten 50.000 Cr + 300 Kristalle, Sonde 30 min (Rechenkerne kürzen bis 15 min). Stufe 8 bleibt optional.
- 5 Segmente, Schiff muss am Access Point parken, Teilmengen erlaubt, Fortschritt geht nie verloren:

| Segment | Metall | Kristalle | Credits |
|---|---|---|---|
| 1 Fundament | 20.000 | – | 50.000 |
| 2 Ringsegment | 40.000 | 100 | – |
| 3 Ringsegment | 60.000 | – | 100.000 |
| 4 Feldspulen | 60.000 | 200 | – |
| 5 Kalibrierung | 70.000 | 200 | 250.000 |
| **Summe** | **250.000** | **500** | **400.000** |

Erwartung für den Bot: Bauplan ab ~1:45 h, Tor fertig nach ~3–3,5 h.

**Sternenstaub** (`src/core/prestige.ts`, alle Werte in `balance.ts`)

```
Laufwert       = verdiente Credits (inkl. Export) + 5 × Metall + 60 × Kristalle
Sternenstaub   = floor(25 + 10 × √(Laufwert / 100.000))
Produktion     × (1 + 0,01 × Sternenstaub insgesamt verdient)   // additiv, Ausgeben im Laden senkt nichts
```

Beim ersten Tor nach ~3,5 h liegt der Laufwert bei ~5–6 Mio., das ergibt ~95–100 Sternenstaub, also +~100 % Produktion im zweiten System. Die Spec hatte +2 % je Sternenstaub, das wären +200 %; ich schlage 1 % vor, damit 10 Sprünge im Rahmen bleiben (Test in Schritt 6, der Mk-Teil kommt mit M9).

**Schwellen** (nach insgesamt verdientem Sternenstaub, automatisch): 50 Start mit Drohnen-Bauplan und 2 Drohnen · 100 Sonden −25 % · 200 Start mit allen Bauplänen der Stufen 1–3 · 400 erste Raumstation kommt mit 10 Drohnen.

**Laden** (zieht nur vom Guthaben ab): Startkapital +100 Erz (10, bis 5×) · Frachtraum +10 % (15, bis 5×) · Vermessung −25 % Zeit (10, bis 2×) · Stationsbau −10 % (25, bis 3×) · Sondenantrieb −10 % (20, bis 3×) · zusätzlicher Schiffsslot (100, 1×).

**Was den Sprung überlebt (C5):** Sternenstaub, Laden-Käufe, Zähler, Claude-Daten, Einstellungen, eingebaute Schiffsmodule. Schiffsfarben gibt es noch nicht; sobald es sie gibt, liegen sie ebenfalls in `meta`. Alles andere beginnt neu. Was gerade unterwegs ist (Sonde, Vermessung, Flug), nennt der Dialog vor dem Sprung.

**Zielsysteme (R20, C10):** Beim Sprung 3 Systeme zur Wahl (aus altem Seed + Sprungzahl, reproduzierbar), dazu die Schwierigkeit. Modifikatoren für den Anfang, nur aus schon vorhandenen Systemen: Blasser Stern (Solar −30 %, Kristalle +50 %), Doppelstern (Solar +40 %, Flugzeiten +25 %), Helion-Revier (Besucher ×3, Börse +20 %), Kristallnebel (Kristalle ×2, Erz −20 %), Ruhiges System (keiner). Weitere aus Abschnitt 5 kommen, wenn ihre Systeme existieren (z. B. Dichter Gürtel braucht Felder pro System).

**Story (C1):** Bogen „Das Echo“ Einträge 1, 2, 3, 5, 6, 7, 8 als Logbuch, TALLY als trockener Bordcomputer; Eintrag 4 (Wrack-Expedition) kommt mit M10. Neue Trigger `goal`, `gate`, `jumps`.

### 0.5 Plan für M9 – Wachstum (umgesetzt am 2026-12-20)

> Umgesetzt mit angepassten Mk-Kosten nach Bot-Messung: Mk II 15.000 Metall + 100 Kristalle + 150.000 Cr, Mk III 60.000 + 400 + 750.000 (Metall war der Engpass, Credits zu wenig gefragt). Ablaufziel „3× von 2 h bis 4 h“ wurde zu „2,5× von 2 h bis 5 h“, weil das Tor in Stunde 2–3 das Metall bindet. Ergebnisse in `docs/progress.md`.

Grundlage sind C6, C7, R6, R14 und die Bot-Messung aus 0.4: Ab Stunde 2 wächst nichts mehr (Erz ~1.650/s, Metall ~65/s), Credits stapeln sich auf über 1 Mio. Alle Zahlen sind erste Schätzungen in `balance.ts` und werden in Schritt 5 mit dem Bot nachgestellt.

**Reihenfolge und Save-Versionen**

| Schritt | Inhalt | Save |
|---|---|---|
| 1 | Generationen Mk II/III für Slots (Drohnen, Raffinerien, Energieverteiler) und Solarpaneele, Aufrüsten im Schiffs- und Stationsfenster | v27 |
| 2 | Freischaltung über zwei Baupläne, Kosten mit Kristallen | – |
| 3 | Neue Slots: Bauplan „Stationsausbau“ (2 Stufen) und Laden-Artikel „Stationsslot“ | – |
| 4 | Komfort: „Max kaufen“ und Lizenz „Aurex-Automatik“ (Slot füllt sich selbst, nur aus Überschuss) | v28 |
| 5 | Balancing mit dem Bot, Ablauftests, Doku | – |

**Generationen (Schritt 1–2)**

- Nur ein **voller** Slot (10 Einheiten) lässt sich aufrüsten. Die Generation gehört zum **Slot**, nicht zu den Einheiten: Umstecken bleibt frei, nichts geht verloren, das Depot ändert sich nicht. Beim Sprung beginnt alles bei Mk I.
- Wirkung je Generation **×2,5** (Mk II ×2,5, Mk III ×6,25): Drohnen fördern mehr Erz und Kristalle, Raffinerien setzen mehr um (und brauchen entsprechend mehr Energie), Paneele liefern mehr Energie. So muss man Solar mitziehen, das macht die Wahl interessant.
- Kosten je Slot:

| | Metall | Kristalle | Credits | bei ~2 h entspricht das |
|---|---|---|---|---|
| Mk II | 30.000 | 100 | 50.000 | ~8 min Metall, ~6 min Kristalle |
| Mk III | 150.000 | 500 | 300.000 | ~40 min Metall, ~30 min Kristalle |
| Solarpaneel | halber Preis | | | |

- Baupläne: „Fertigung Mk II“ (Stufe 6, nach Schwerer Drohne und Schmelz-Patent, 5.000 Cr) und „Fertigung Mk III“ (Stufe 8, nach Mk II und Stationsbau II, 40.000 Cr).
- Das ist die Credit- und Kristallsenke aus C7: Mk III auf ~20 Slots kostet ~6 Mio. Credits und ~10.000 Kristalle.

**Neue Slots (Schritt 3)**

- „Stationsausbau“: Struktur mit 2 Stufen, je +1 Innen-Slot pro Raumstation (5 → 7), 50.000 / 200.000 Cr.
- Laden: „Stationsslot“ +1 für jede Station (150 Sternenstaub, 1×). Der Schiffsslot (100) bleibt.

**Komfort (Schritt 4, R14)**

- „Max kaufen“ füllt einen Slot in einem Klick, so weit das Geld reicht.
- „Aurex-Automatik“ (Bauplan Stufe 7, 25.000 Cr): Schalter pro Slot „automatisch füllen“. Gekauft wird nur aus Überschuss: Es bleibt immer ein Rest im Lager (Einstellung, Standard 50 %), damit Sparen für Tor oder Mk nie gestört wird. Läuft offline mit.
- Neue Drohnen arbeiten schon heute dort, wo ihr Slot eingesetzt ist; das bleibt so.

**Legierung (R7):** Ich schlage vor, sie **nicht** in M9 zu bauen. Mk-Kosten und Tor sind schon Abnehmer für Metall, Kristalle und Credits. Wenn nach Schritt 5 noch Überschuss bleibt, kommt sie als eigener Vorschlag.

**Ablauftests (Schritt 5)**

- Kein Plateau mehr: Erz/s nach 4 h mindestens 3× so hoch wie nach 2 h.
- Credits-Bestand nach 4 h unter 500.000, solange noch Mk-Stufen offen sind.
- Erstes Tor weiter in 2–4 h, zweites ≤ 70 % davon (wie M8).
- 10 Sprünge: weiter unter 1e15/s, kein Softlock. Schätzung: Mk III bringt ~10.000 Erz/s, mit +1.000 % Sternenstaub ~1e5/s.

### 0.6 Plan für M10 – Expeditionen und Events (umgesetzt am 2026-12-20)

> Umgesetzt wie geplant, Ergebnisse in `docs/progress.md`. Ergänzt: Sternenstaub aus nicht eingesammelten Expeditionsergebnissen kommt beim Sprung mit; Events beginnen erst mit der ersten Station.

Grundlage sind R8 mit A3, R9 mit C8, R16 (nur Module) und R10. Regel 1 gilt: Angebote dürfen nach ihrer Frist verschwinden, alles Angenommene und jedes Expeditionsergebnis wartet ohne Ablauf. Zufall ist seeded (Zähler im Save), Tests laufen deterministisch.

**Reihenfolge und Save-Versionen**

| Schritt | Inhalt | Save |
|---|---|---|
| 1 | Inbox im Core: Einträge mit Annahmefrist, höchstens 5 offen (dann kommen keine neuen), Zeit-Boni „ab Annahme“, die offline weiterlaufen | v29 |
| 2 | 9 Events als Daten in `src/content/events.ts`, Inbox-Fenster mit X und ruhigem Zähler im HUD (kein Blinken) | – |
| 3 | Expeditionsschiff: Bauplan, Bau, eigene Hülle/Abwehr und 3 eigene Modulplätze | v30 |
| 4 | 9 Missionen, Ergebnis landet in der Inbox, Story-Eintrag 4 „Wrack“ aus „Das Echo“ | – |
| 5 | Module stärker (R16): Abbau +6/12/20 % statt +1,5/3/5 %, Deckel +50 % statt +25 % | – |
| 6 | Frachtshuttle je Station (R10) | v31 |
| 7 | Bot und Ablauftests, Doku | – |

**Inbox und Events (Schritt 1–2)**

- Ein neues Event kommt alle 30–60 min (seeded), höchstens 5 offen. Ein Angebot steht 8 h, dann verschwindet es (wie die Aufträge). Was angenommen ist, bleibt.
- Der reisende Händler erscheint zusätzlich in der Inbox; die Aufträge bleiben an der Handelsstation.
- Events (aus 5.4, nur solche, die zu vorhandenen Systemen passen):

| Event | Entscheidung | Wirkung |
|---|---|---|
| Erzaufkäufer | Menge wählen | Erz zu +30 % verkaufen |
| Kristallsammler | tauschen oder nicht | Kristalle gegen ein Modul |
| Meteoritenschauer | annehmen | ein Feld fördert 30 min lang ×3, ab Annahme |
| Sonnenwind | annehmen | Solar +50 % für 1 h, ab Annahme |
| Notruf eines Frachters | Metall spenden | dauerhaft +5 % Andockgebühren in diesem System |
| Verirrte Sonde | bergen | nächster Sondenflug −30 % |
| Drohnen-Veteranen | Slot wählen | dieser Slot dauerhaft +5 % (in diesem System) |
| Inspektion Aurex | Bericht abgeben | Rechenkerne, die nur Sonden verkürzen (wie Auftragskerne) |
| Funkecho | speichern | Story-Fragment |

**Expeditionsschiff und Missionen (Schritt 3–4, C8)**

- Bauplan „Expeditionsschiff“ (Stufe 7, nach Stationsbau I, 10.000 Cr), Bau 20.000 Metall + 50.000 Cr. Das Hauptschiff baut weiter ab. Das Schiff überlebt keinen Sprung, seine Module schon (wie beim Hauptschiff).
- Eigene Hülle 500 / Abwehr 10 plus 3 eigene Modulplätze. Module vom Händler kann man in eines der beiden Schiffe einbauen.
- Eine Mission zur Zeit, immer Erfolg. Die Anforderung entscheidet nur, ob man starten darf; Werte deutlich über der Anforderung geben einen zusätzlichen Fundwurf. Belohnungen wachsen mit der aktuellen Förderung (z. B. „20 min Erzförderung“), damit sie nie bedeutungslos werden.

| Mission | Dauer | Anforderung | Belohnung |
|---|---|---|---|
| Gürtelrand-Patrouille | 5 min | – | Erz, kleine Kristallchance |
| Kometenschweif | 20 min | Hülle 600 | Kristalle |
| Wrack im Gürtel | 45 min | Abwehr 15 | Metall, gewöhnliches Modul, Story „Wrack“ |
| Mondvermessung | 1 h | – | Credits, nächste Sonde −10 % |
| Gasriesen-Tauchgang | 2 h | Hülle 800 | Solar +25 % für 4 h, Kristalle |
| Alte Relaisstation | 2 h | Abwehr 25 | Rechenkerne (nur Sonden), Story-Fragment |
| Helion-Grenzgebiet | 3 h | Abwehr 35, Hülle 900 | seltenes Modul, Credits |
| Signalquelle | 6 h | Abwehr 40 | Story-Fragment, 3–5 Sternenstaub |
| Systemrand-Sprungtest | 8 h | Sprungtor ≥ 50 % | ein Torsegment-Anteil (Metall/Kristalle), großer Kristallfund |

„Trümmerwolke“ (Legierung) und „Scanner“-Anforderungen lasse ich weg, weil es Legierung und Scanner nicht gibt.

**Frachtshuttle (Schritt 6, R10)**

- Pro Raumstation baubar (8.000 Metall + 20.000 Cr). Alle 20 min holt es bis zu 25 % der Laderaum-Größe aus den Containern und bringt es in den Laderaum des Schiffs, wenn dort Platz ist; sonst wartet es. Läuft offline mit. Hinfliegen bleibt nötig für Bau und Ausbau.

**Ablauftests (Schritt 7)**

- Nie mehr als 5 offene Events, nichts Angenommenes verschwindet, Ergebnisse warten auch nach 24 h offline.
- Gleicher Seed, gleiche Events.
- Erstes Tor weiter in 2–4 h, 10 Sprünge weiter unter 1e15/s.

### 0.7 Plan für M11 – Statistiken und Achievements (umgesetzt am 2026-12-27)

> Geändert nach Julians Rückmeldung (2026-12-27): Monatsansichten (90 Tage statt 14), die drei gestrichenen Achievements wandern als Figuren-Ideen in die „Später“-Liste (Abschnitt 8).

Grundlage sind R11, R12 und die Liste in 5.5. Regel 4 gilt: Coding-Stats sind nur Anzeige, Coding-Achievements belohnen Gewohnheiten (Tage, Sessions, genutzte Wartezeit), nie Tokenmengen.

**Reihenfolge und Save-Versionen**

| Schritt | Inhalt | Save |
|---|---|---|
| 1 | Zähler: 90 Tages-Eimer für Coding-Stats (Tokens nach Typ, Tool-Calls, Sessions, Zeit „Claude arbeitet“ und „Claude wartet“), neue Spielzähler (Expeditionen, angenommene Events, erfüllte Aufträge, Besucher, Aktionen während Claude arbeitet, Stunden ohne Energiemangel) in diesem System und gesamt | v32 |
| 2 | Fenster „Statistik“ mit X: Reiter Spiel (dieses System / gesamt) und Coding (heute / 7 Tage / Monat / gesamt), dazu eine Monatsübersicht mit einem Balken pro Tag | – |
| 3 | 24 Achievements als Daten in `src/content/achievements.ts`, Prüfung im Step (offline mit), Boni dauerhaft in `meta` (überleben den Sprung) | v33 |
| 4 | Achievement-Ansicht im Statistik-Fenster, ruhige Meldung im Logbuch (kein Popup, kein Blinken) | – |
| 5 | Tests und Doku | – |

**Zähler (Schritt 1)**

- Die Coding-Daten kommen wie bisher aus Transcripts und Hooks. Neu wird pro Kalendertag gezählt; gespeichert werden die letzten 90 Tage (rund 3 Monate, etwa 15–20 KB im Save), ältere Tage stecken nur noch in den Gesamtsummen. Die Monatsansicht zeigt den laufenden und die zwei vorigen Kalendermonate. SQLite erst, wenn mehr Verlauf gebraucht wird (CLAUDE.md: erst messen).
- „Wartezeit“ zeigt zwei Zahlen: wie lange Claude gearbeitet hat (deine Wartezeit) und wie lange Claude auf dich gewartet hat. Die UI meldet den Status, der Core zählt.
- „Aktionen während Claude arbeitet“ zählt jede Spieler-Aktion, solange der Status „arbeitet“ ist. Genau dafür ist das Spiel gedacht.

**Achievements (Schritt 3)** – Bonus in Klammern, alle zusammen etwa +35 %

| Gruppe | Achievements |
|---|---|
| Abbau | Erster Brocken: 1 Drohne (+1 % Erz) · Schwarm: 50 Drohnen (+1 % Erz) · Volle Hangars: alle Drohnenslots des Schiffs voll (+2 % Erz) · Millionär in Tonnen: 1 Mio. Erz insgesamt (+1 % Erz) |
| Verarbeitung | Erste Schmelze: 1 Metall (+1 % Metall) · Mk III: erster Mk-III-Slot (+1 % Metall) · Saubere Bilanz: 1 h ohne Energiemangel (+1 % Solar) |
| Expansion | Netzwerk: 3 Stationen (+2 % Produktion) · Ganzer Gürtel: alle Felder vermessen (+1 % Erz) · Bodenkontakt: erster Außenposten (+1 % Credits) · Gefahrenzone: Drohnen in Epsilon (+1 % Kristalle) |
| Handel | Erste Credits: 1.000 Cr verdient (+1 % Credits) · Gastgeber: 100 Besucher (+1 % Gebühren) · Zuverlässig: 25 Aufträge (+2 % Credits) |
| Expeditionen | Ausflug: 1 Expedition (+1 % Kristalle) · Weitgereist: 25 Expeditionen (+2 % Produktion) · Signalspur: alle Logbucheinträge aus Expeditionen (+2 % Kristalle) |
| Prestige | Torbauer: erstes Tor (+2 % Produktion) · Reisender: 3 Sprünge (+2 % Sternenstaub) · Fremdes Licht: ein Tor in einem System mit Modifikator (+2 % Sternenstaub) |
| Coding | Schichtbeginn: erste Claude-Session (+1 % Erz) · Stammgast: an 7 Tagen gearbeitet (+1 % Produktion) · Langstrecke: 30 Tage (+2 % Produktion) · Gute Pause: 50 Aktionen, während Claude arbeitete (+1 % Erz) |

Gestrichen aus 5.5: „Gießer“, „Börsenspekulant“, „Hook gesetzt“. Die ersten beiden kommen später als Figuren wieder (Abschnitt 8, „Figuren“). Die Boni werden addiert und wirken wie der Sternenstaub-Bonus auf die Produktion bzw. Credits, Sternenstaub oder Gebühren. Der Test „10 Sprünge < 1e15/s“ bleibt Pflicht.

### 0.8 Plan für M12 – Figuren (umgesetzt am 2026-12-29)

> Julian, 2026-12-29: nach der Statistik zuerst Figuren, dann Optik und 3D, dann Balancing im späten Spiel. Jedes Paket bekommt vorher einen kurzen Plan. Grundlage ist Abschnitt 8 „Figuren“.

**Idee:** Personen geben den bisherigen Angeboten ein Gesicht. Sie kommen über den Eingang (M10) und bringen ihre eigenen Angebote mit. Wer ihre Angebote annimmt, gewinnt ihr Vertrauen (Stufe 0–5). Vertrauen sinkt nie, auch nicht durch Ablehnen oder Abwesenheit (Regel 1). Höhere Stufen bringen bessere Angebote und je drei kurze Logbuch-Einträge mit ihrer Geschichte (höchstens 50 Wörter).

**Generische Mechanik** (Core): Figuren sind Daten in `src/content/characters.ts` (Name, Rolle, Herkunft, Porträt-Merkmale, Angebote je Vertrauensstufe, Story-Einträge). Der Core bekommt nur „Figur besucht dich“ (seeded wie die Events, eine Figur zur Zeit pro Station) und „Vertrauen steigt“. Bestehende Angebote werden zu Angeboten einer Figur, die Wirkungen der Events bleiben dieselben.

**Vorgeschlagene Figuren**

| Figur | Rolle | Bringt |
|---|---|---|
| Mara Selin | reisende Händlerin (ersetzt den namenlosen Händler) | Schiffsmodule; ab Vertrauen 3 seltene, ab 5 epische und 10 % Rabatt |
| Ilias Brandt | Börsenspekulant | feste Kauf- oder Verkaufsangebote mit gutem Kurs, die 8 h gelten (kein Warten auf Kurse, keine Charts) |
| Henrik Voss | Gießer, Handwerker | veredelt einen Slot dauerhaft gegen Metall, Kristalle und Credits (offene Frage: oder eine neue Ressource Legierung) |
| Juna Ferro | Reisende | bittet um Mitflug oder Treibstoff, gibt dafür Hinweise (Feldertrag vorab), Rechenkerne und Geschichten |
| Dr. Okoro | Aurex-Inspektor (aus dem Event „Inspektion“) | Rechenkerne, später Aurex-Lizenzen günstiger |
| Vera Lind | Helion-Agentin (nur Story, keine Spionage-Mechanik) | Tauschgeschäfte, Hinweise auf Helion, eigene Story-Linie |

**Schritte**

| Schritt | Inhalt | Save |
|---|---|---|
| 1 | Figuren-Mechanik im Core, Vertrauen, Besuche über den Eingang | v35 |
| 2 | Die Figuren als Daten, bestehende Händler- und Event-Angebote umziehen | – |
| 3 | Ansicht für die Figuren (offene Frage: eigenes Fenster „Kontakte“ oder im Eingang) mit Porträt, Vertrauen und Geschichte | – |
| 4 | Story-Einträge je Figur (deutsch, kurz) | – |
| 5 | Tests (keine Strafe, Vertrauen sinkt nie, Offline, 10 Sprünge), Bot und Doku | – |

Vertrauen und kennengelernte Figuren überleben den Sprung (sie sind Personen, kein Systembesitz). Sichtbare Schiffe der Besucher an den Stationen kommen erst im Paket Optik und 3D.

**Julians Antworten (2026-12-29):** alle sechs Figuren; der Gießer bringt eine **neue Ressource Legierung**; die Figuren stehen **im Eingang** (Reiter „Kontakte“, kein neuer HUD-Knopf); **gezeichnete Porträts** (SVG, vorher Bilder zum Prüfen).

**Legierung (neu, Folgefragen an Julian):** Henrik Voss bringt den Bauplan. Offen ist, wie sie entsteht (eigene Gießerei im Slot aus Metall und Kristallen oder nur über Henrik) und wofür sie gebraucht wird (Mk IV und späte Upgrades, Teil der Torsegmente oder Schiffs- und Stationsausbau). Die Legierung bekommt einen eigenen Schritt mit eigener Save-Version.

**Legierung, entschieden (Julian, 2026-12-29):** beides: eine eigene Gießerei im Slot (Bauplan von Henrik, macht laufend aus Metall und Kristallen Legierung, auch offline) und Henrik verkauft bei Besuchen größere Mengen gegen Credits. Gebraucht wird sie für eine neue Generation **Mk IV** und einige späte Upgrades; das frühe Spiel und die Zeit bis zum ersten Tor bleiben unverändert.

**Schritte, endgültig:** 1 Figuren-Mechanik (v35) · 2 sechs Figuren als Daten, bestehende Angebote umziehen · 3 Legierung mit Gießerei, Henriks Verkauf, Mk IV und späten Upgrades (v36) · 4 Reiter „Kontakte“ im Eingang mit Porträts · 5 Story-Einträge · 6 Tests, Bot, Doku.

### 0.9 Plan für M13 – Optik und 3D (vom 2026-12-29, freigegeben, umgesetzt bis auf den PC-Test)

> Zweites der drei Pakete, die Julian am 2026-12-29 bestellt hat. Grundlage ist Abschnitt 8 „Optik und 3D“. Regel 5 gilt: alles ruhig, nichts blinkt, Animationen nur kurz und nur nach einer Aktion des Spielers. Der Core bleibt unverändert, alles passiert in `src/ui/` (Ausnahme: Schiffsfarben brauchen einen Save-Eintrag).

**Vorschlag (Kern)**

| Schritt | Inhalt | Save |
|---|---|---|
| 1 | **Sprungtor in 3D und auf der Karte:** das Tor wächst sichtbar mit jedem fertigen Segment (5 Ringteile), fertig leuchtet es ruhig | – |
| 2 | **Schiffe der Figuren:** Mara, Henrik, Okoro, Vera, Juna und Ilias haben je ein eigenes, kleines Schiff. Wer ein offenes Angebot hat, liegt sichtbar an deiner Station | – |
| 3 | **Schiffsfarben:** Lackierungen für das eigene Schiff (Grundfarbe, Streifen), sie überleben den Sprung | v37 |
| 4 | **Kurze Animationen:** Sondenstart, Expeditionsabflug, Torsprung (je 2–3 s, ruhig, abschaltbar) | – |
| 5 | Test auf deinem PC (Leistung, Aussehen), Feinschliff | – |

**Später, falls gewünscht:** Innenräume von Raumstation und Handelsstation, Miner v3, eigene Modelle für Expeditionsziele, PixiJS-Stationsansicht.

**Hinweis:** 3D lässt sich hier nur eingeschränkt prüfen (Screenshots ohne echte Grafikkarte). Die Abnahme passiert auf deinem PC, sobald du zu Hause bist; bis dahin schicke ich Screenshots.

**Julians Antworten (2026-12-29):** Vorschlag **plus Innenräume** von Raumstation und Handelsstation (neuer Schritt 5, Test am PC wird Schritt 6); Lackierungen kommen aus dem **Sternenstaub-Laden** (einmal gekauft, für immer); Animationen **dezent und abschaltbar**.

### 0.10 Plan für M14 – Balancing im Spätspiel (vom 2026-12-29, Julian: alle drei Ideen; umgesetzt)

> Drittes Paket vom 2026-12-29. Gemessen mit dem Bot (Seeds 1–3, Stand M13): Nach 2 h liegen 36k–200k Credits auf dem Konto, nach 4 h 3–8 Mio., nach 6 h 7–17 Mio. (verdient bis dahin 23–34 Mio.). Das Tor ist nach rund 3–4 h fertig. Danach gibt es für Credits fast nichts mehr zu kaufen; Kristalle bremsen Mk III und Mk IV.

| Schritt | Inhalt | Save |
|---|---|---|
| 1 | **Aurex-Konzessionen:** eine Credit-Senke ohne Ende. Jede Stufe gibt +5 % Produktion in diesem System, Kosten 250k × 1,8^Stufe (umgesetzt, statt 2,2). Sie gelten nur bis zum Sprung | v38 |
| 2 | **Kristalle für Credits:** die Börse verkauft Kristalle. Der Preis steigt mit jedem Kauf und fällt über Stunden wieder (kein Zeitdruck) | v39 |
| 3 | **Restguthaben beim Sprung:** übrige Credits geben etwas Sternenstaub dazu, logarithmisch (10 Mio. ≈ +10 %), damit Sparen nie falsch ist | – |
| 4 | **Zahlen aus M12 nachjustieren:** Vertrauen, Legierung, Mk IV, Gießerei, mit Bot-Messung | – |
| 5 | **Korridor-Tests:** Credits nach 6 h höchstens ~2 Mio. ungenutzt, Tor weiter in 3–4 h, 10 Sprünge < 1e15/s | – |

Alle Werte kommen nach `src/content/` und sind als TODO(balance) markiert.

## 1. Bestandsaufnahme

### 1.1 Meilensteine M0–M6 im Vergleich

| Meilenstein | Stand | Was fehlt oder abweicht |
|---|---|---|
| **M0 Gerüst** | ✅ fertig | Tauri 2, React, Vite, Vitest, Zustand, Save/Load mit Version, Migrationen, atomarem Schreiben, 3 Backups, Fenster-State und 3 Slots sind da. Abweichung: Save-Migrationen v3–v16 haben **keine Fixture-Dateien** (nur `v1.json`, `v2.json`; v13 und v15 werden inline im Test nachgebaut). |
| **M1 Core Loop** | ✅ fertig, aber stark umgebaut | Erz, Metall, Energie, 5 Generatoren, Lizenzen, Offline-Popup, Zahlenformat. Der Loop ist inzwischen ein Logistikspiel (Schiff, Fracht, Stationen) statt eines klassischen Idle-Loops. Siehe Abschnitt 2. |
| **M2 Claude-Integration** | ✅ technisch fertig, 🟡 spielerisch halb | Watcher, Parser mit Adapter, Dedupe, Statusleiste, Hook-Button, Fallback-Heuristik und Toast sind da. **Die Rechenkerne als Währung haben keinen Verwendungszweck.** Nur der Tagesboost wirkt. Kerne aus Aurex-Aufträgen landen im Konto und bewirken gar nichts. Die Coding-Stats werden gesammelt, aber nirgends angezeigt. |
| **M3 Forschung** | 🟡 halb | Es gibt einen datengetriebenen Baum mit 26 Knoten, Sonde zum Access Point, Erreichbarkeitstest und Tooltips. Das ist aber ein **Bauplan-Baum** (Freischaltungen), keine Forschung mit Effekten. Es fehlen: Forschung, die Zeit kostet und Boni gibt, Rechenkerne als Beschleuniger, ein Ast für Offline-Cap und Komfort und ein Spätspiel hinter Stufe 8. |
| **M4 Expeditionen und Events** | 🟡 Ansätze | **Expeditionen fehlen ganz.** Es gibt aber Event-ähnliche Systeme: reisender Händler (alle 45 min, wartet), Stationsladen (wechselt alle 4 h), Besucherschiffe (Rate), Aufträge, Börse mit schwankendem Preis. Eine Event-Inbox gibt es nicht. Aufträge **verfallen** nach 1,5–2,5 h, was Regel 1 zumindest im Geist verletzt. RNG ist deterministisch über Seeds abgeleitet (Seed + Zeitfenster), ohne gespeicherten RNG-State. |
| **M5 Prestige** | ❌ fehlt | Kein Sprungtor, kein Sternenstaub, kein zweites System, keine Formel in `src/core/prestige.ts`. Das Spiel hat **kein Ziel und kein Ende**. Nach dem letzten Knoten (Stufe 8) passiert nichts Neues mehr. |
| **M6 Achievements und Statistiken** | ❌ fehlt | Gesammelt werden nur `producedOre`, `producedMetal`, Besucherzahl und die Claude-Totals. Es gibt keine Statistik-Ansicht und keine Achievements. |
| **Danach: Optik** | ✅ weit voraus | PixiJS-Karte, three.js-Nahansicht mit ganzem System, eigene Modelle für Schiff, Miner, Station und Handelsstation. Hier steckt viel Arbeit. Das Spielsystem ist dagegen zurückgeblieben. |

**Fazit:** Technisch ist das Projekt solide (Tests, Saves, Watcher). Spielerisch sind die Meilensteine, die ein Idle-Spiel tragen (Forschung mit Wirkung, Expeditionen, Prestige, Achievements), noch offen. Die meiste Arbeit der letzten Runden ging in Logistik und Grafik.

### 1.2 Inventar: Was es aktuell gibt

**Ressourcen**

| Ressource | Quelle | Verwendung | Lagergrenze |
|---|---|---|---|
| Erz | Drohnen, Gesteins-Außenposten | Drohnen, Solar, Raffinerie-Input, Vermessung, Treibstoff, frühe Baupläne | Laderaum 5.000 × 1,5^Frachtraum |
| Metall | Raffinerien, Lava-Außenposten | Schwere Drohnen, Strukturen, Stationen, Baupläne, Verkauf | Laderaum, wie Erz |
| Kristalle | äußere Felder, Eis-Planeten, Eis-Außenposten | **nur Verkauf** (Kristallhandel, Börse, Aufträge) | Laderaum, wie Erz |
| Credits | Handel, Dienste, Aufträge, Ozean-Außenposten | Lizenzen, späte Baupläne, Module, Außenposten | unbegrenzt |
| Rechenkerne | Claude-Aktivität, Aurex-Aufträge | **nichts** (nur der Tageswert treibt den Boost) | unbegrenzt |
| Energie | Solarpaneele, Gas-Außenposten | Raffinerien, schwere Drohnen (Fluss, wird nicht gespeichert) | – |
| Hüllenintegrität | repariert sich mit 1 %/min | Bonus in der Trümmerzone ab 50 % | 500 + Module |

**Generatoren** (Kosten `base × growth^Besitz`)

| Generator | Kosten | Wirkung | Platz |
|---|---|---|---|
| Minen-Drohne | 10 Erz × 1,15 | 1 Erz/s × Feldfaktor | Innenraum-Slot (Hangar), auch Station |
| Solarpaneele | 60 Erz × 1,2 | 3 Energie × 1,3^(Stufe−1) × Sonnenfaktor 0,5–2 | Solarplatz (Schiff 4–6, Station 8) |
| Raffinerie | 150 Erz × 1,25 | 3 Erz → 1 Metall, −2 Energie | Innenraum (nur Schiff) |
| Schwere Drohne | 40 Metall × 1,18 | 8 Erz/s, −1 Energie | Hangar |
| Energieverteiler | 120 Erz × 1,6 | +15 % an benachbarte Raffinerien (Deckel +50 %) | Innenraum |

Pro Slot passen 10 Einheiten. Das Schiff hat 5 Slots (+3 durch Erweiterung), jede Station 5 Slots nur für Drohnen. Überzählige Einheiten liegen im Depot.

**Strukturen**

| Struktur | Kosten | Wirkung |
|---|---|---|
| Handelsstation (= Metallhandel) | 300 Metall × 1,6, max. 10 | verkauft 0,5 Metall/s je Stufe zu 4 Cr, Dienste für Besucher |
| Kristallhandel | 2.500 Cr × 2, max. 5 | verkauft 0,02 Kristalle/s je Stufe zu 400 Cr |
| Solarring | 120 Metall, 1 Stufe | +2 Solarplätze am Schiff |
| Schiffserweiterung | 400 Metall × 3, max. 3 | +1 Innenraum-Slot und +1 Modulslot |
| Frachtraum | 300 Metall × 1,6, unbegrenzt | Laderaum × 1,5 je Stufe |
| Raumstation | 1. gratis, dann 4.000 Metall + 1.000 Cr, × 3 | 5 Drohnenslots, 8 Solar, 4 Containerbuchten, +15 % Produktion global |
| Container einfach / komplex | 120 Metall × 1,8 / 1.500 Metall × 1,9 | 4→24 Plätze à 1.000 / 24→96 Plätze à 5.000 |
| Außenposten (Planet) | 8.000 Cr × 2,2^Stufe × (1 + 0,6 × Index), max. 5 | Lava 3 Metall/s, Gestein 40 Erz/s, Ozean 8 Cr/s, Eis 0,03 Kr/s, Gas 25 Energie, je Stufe |
| Handelsposten (Planet) | 20.000 Cr × (1 + 0,5 × Index) | +20 % auf alle Credits |

**Lizenzen** (einmalig, Credits): Drohnen-Firmware 2.0 (500, Erz × 1,5), Schmelz-Patent (1.500, Metall × 1,5), Fernrelais (3.000, Offline-Cap +12 h), Layout-Optimierer (4.000, Nachbarboni +50 %), Kontakte im Consortium (6.000, Credits × 1,4).

**Skill Tree (26 Knoten, Stufen 1–8, Sonde 10 s bis 240 s)**

| Stufe | Knoten (Kosten) |
|---|---|
| 1 | Minen-Drohne (10 Erz) |
| 2 | Solarpaneele (60 Erz) |
| 3 | Raffinerie (200 Erz) |
| 4 | Schwere Drohne (40 Metall), Raumstation (150 Metall), Frachtraum (100 Metall), Energieverteiler (300 Erz) |
| 5 | Drohnenreichweite I (600 Metall), Handelsstation (300 Metall), Einfaches Lager (200 Metall), Solarring (80 Metall), Schiffserweiterung (250 Metall) |
| 6 | Stationsbau I (3.000 Cr), Komplexes Lager (2.000 Cr), Drohnen-Firmware (500 Cr), Schmelz-Patent (1.500 Cr), Kristallhandel (2.500 Cr, 1 Station) |
| 7 | Stationsbau II (12.000 Cr), Layout-Optimierer (4.000 Cr), Fernrelais (3.000 Cr), Kontakte (6.000 Cr, 1 Station), Planetare Landung (8.000 Cr, 2 Stationen) |
| 8 | Drohnenreichweite II (20.000 Cr), Stationsbau III (40.000 Cr), Aurex-Abbauzertifikat (10.000 Cr), Planetare Handelsposten (15.000 Cr) |

**Felder:** Alpha (Erz × 1, innen, 20 Erz), Beta (× 1,6, innen, 35 Erz), Gamma (× 1,2 außen → × 1,56, Kristalle, 1.200 Erz), Delta (× 2,4 außen → × 3,12, Kristalle, 300 Metall), Trümmerzone Epsilon (× 3 außen, Abwehr 25, Schaden 2 %/min, × 1,5 Bonus ab halber Hülle, 800 Metall). Vermessung dauert 10 s, 45 s, 3 min, dann 10 min.

**Schiffsmodule:** 3 Kategorien (Abbau +1,5/3/5 %, Hülle +50/100/200, Abwehr +5/10/20) × 3 Seltenheiten (2.000/8.000/30.000 Cr, Chancen 69/25/6 %), 3–6 Modulslots. Deckel: Abbau +25 %, Hülle +1.000, Abwehr +60.

**Events und wiederkehrende Angebote:** reisender Händler (alle 45 min, wartet), Stationsladen (3 Angebote, alle 4 h neu), Besucherschiffe (6/h je Handelsstufe, Gebühren, Treibstoff, Reparatur, Lagermiete), 3 Aufträge (Aurex zahlt Rechenkerne, Händler zahlen Credits, verfallen nach 1,5–2,5 h), Börse (Metall 5 Cr, Kristalle 450 Cr, ±35 %).

**Story:** 18 Logbuch-Einträge (Aurex, Helion, Bordcomputer), ausgelöst durch Fortschritt (Besitz, Produktion, Besuche, Stationen, Außenposten).

**Achievements:** keine. **Expeditionen:** keine. **Prestige:** keins.

### 1.3 Technische Schulden und Bugs

Sortiert nach Bedeutung. „Regel“ meint die Regeln aus CLAUDE.md.

**Regelverstöße und Design-Bugs**

1. **Rechenkerne ohne Zweck** (Regel 4, M2/M3). `computeCores` wird nur angezeigt. CLAUDE.md sieht vor, dass sie Forschung beschleunigen. Aurex-Aufträge zahlen in Kernen und sind damit wertlos.
2. **Lagergrenzen bremsen den Offline-Fortschritt** (Regel 1 im Geist). Der Laderaum fasst 5.000 pro Ressource. Was die Drohnen darüber hinaus fördern, bleibt laut `step.ts` „im Gestein“. Stationslager sind mit 4.000 (einfacher Container) bei 30 Drohnen in unter 2 Minuten voll, danach pausieren die Drohnen. Es geht nichts *verloren*, aber Abwesenheit wird nach wenigen Minuten nicht mehr belohnt. Das widerspricht dem Kern eines Idle-Spiels. Details in Abschnitt 2.
3. **Aufträge verfallen** (`expiresAt`, 1,5–2,5 h). Es gibt keine Strafe, aber ein Angebot, auf das man hingearbeitet hat, kann während einer langen Claude-Session verschwinden. Laut CLAUDE.md sollen Events warten.
4. **Treibstoff wächst mit jedem erforschten Knoten** (`1 + 0,3 × Knoten`, am Ende × 8,8). Fortschritt macht Fliegen teurer, ohne dass das spielerisch etwas bringt. Das bestraft Forschung.
5. **CPU und RAM über Budget.** CLAUDE.md (Branch-Stand) erlaubt ~450 MB RAM und sieht für die Karte max. 15 fps im Vordergrund vor. Der Standard steht inzwischen auf 60 fps (Runde 7), gemessen sind auf der Karte ~19–24 % eines Kerns und ~450 MB, in der 3D-Ansicht ~68 % eines Kerns und ~590 MB. Die CPU-Last bremst Claude Code beim Bauen und Testen spürbar („darf Claude Code nicht ausbremsen“). CLAUDE.md und Einstellungen widersprechen sich hier.
6. **Story-Texte veraltet:** `story.firstDrone` erwähnt „an einem Feld mit Lager zurücklassen“ (gibt es nicht mehr), `story.helionSpy` die „Bauplattform“ (entfernt), `story.stations` sagt, Aurex gebe den Bauplan frei, obwohl er per Sonde kommt. Die Ankunftsnachricht hat ~90 Wörter und ist damit an der Grenze von 20 s.

**Architektur und Schichten**

7. **Reisedistanz liegt in der UI.** `SystemGeometry` steckt in `src/ui/map/geometry.ts` und importiert nur Core-Funktionen. Der Core kann aber selbst keine Flugzeit berechnen (`travelTo` in `src/ui/travel.ts`). Für Tests, Expeditionen und einen späteren Worker gehört die Geometrie nach `src/core/`.
8. **`syncWorld` läuft in jedem Simulations-Chunk** (`enforceSolarLimits`, `adoptLegacy`, `baysInSync`, `recallOutOfReach`). Das ist Migrationslogik im heißen Pfad. Sie gehört einmal in den Ladevorgang. Das kostet CPU bei 10 Ticks/s und bei 1.440 Chunks für 24 h offline.
9. **Tote und doppelte Strukturen im State:** `structures`-Effekt `productionBonus` wird von keinem Inhalt mehr benutzt, `storages` (alte Feldlager) und `fields.active` sind Legacy, `settings` liegt sowohl im Savegame als auch in der eigenen Settings-Datei, Bezeichner wie `nexus` leben in IDs und i18n-Keys weiter (`tech.nexus`, `nexus.containerHelp`).
10. **Handelsstation und Metallhandel sind dieselbe Struktur** (`tradeMetal`). Die Stufe der Station ist gleichzeitig die Verkaufsrate und der Besucherfaktor. Das macht spätere Erweiterungen (zweite Handelsstation, andere Waren) schwer.
11. **RNG ohne gespeicherten State.** CLAUDE.md verlangt, dass der RNG-State im Savegame liegt. Aktuell wird aus Seed und Zeitfenster abgeleitet. Das ist deterministisch und testbar, aber Expeditionen und Events brauchen einen fortlaufenden Zustand (sonst Save-Scumming durch Uhr-Verstellen).

**Tests**

12. Fehlende Fixtures für Migrationen v3–v16 (Regel aus Abschnitt 5 von CLAUDE.md).
13. Kein Balancing-Test für den Spielfluss (z. B. „erste Raffinerie nach X Minuten“, „Laderaum reicht für Y Stunden offline“). Die Ziele aus CLAUDE.md (erstes Prestige 2–4 h, Claude-Boost 20–40 %) sind nicht abgesichert. Details in Abschnitt 6.
14. Kein Test, dass Offline-Fortschritt bei voller Station nicht „verpufft“ (bzw. wie viel).

**Kleinere Punkte**

15. Die Bauplan-Kosten in Credits (Stufe 6–8) sind fest, die Einnahmen schwanken je nach Ort und Börse stark. Das führt zu Sprüngen im Spieltempo (siehe Abschnitt 2).
16. `canTravel` verbietet `station:`-Ziele nur noch für alte Saves. Die Handelsstation ist kein eigenes Reiseziel, sondern hängt an einem Feld. Das ist in Ordnung, aber in der UI nicht immer klar.
17. Der Hook ruft die Spiel-EXE mit `--void-foundry-hook` auf. Nach einem Umzug der EXE ist der Hook still kaputt. Eine Prüfung beim Start (Hook zeigt auf andere EXE → Hinweis) fehlt.

---

## 2. Spielfluss-Analyse

### 2.0 Methode

Ich habe den Ablauf nicht nur im Kopf durchgespielt, sondern mit dem echten Core simuliert: ein gieriger Bot (`newGame` → `step` → dieselben Core-Aktionen wie die UI, Distanzen aus `SystemGeometry`), Schwierigkeit Normal, Seed 12345. Der Bot handelt in festen Abständen und kauft dann alles Sinnvolle: Sonde mit dem billigsten erreichbaren Knoten, Drohnen, Solar bei Energiemangel, Raffinerien bei Erzüberschuss, Handelsstation, Lizenzen, Frachtraum, Stationen an neuen Feldern, Verkauf an der Börse, Aufträge. Drei Spielertypen:

| Spielertyp | handelt alle | entspricht |
|---|---|---|
| sehr aktiv | 10 s | jemand, der nur spielt |
| aktiv | 60 s | Spielen in jeder Claude-Pause |
| gelegentlich | 5 min | ab und zu ein Blick auf den Zweitmonitor |

Zusätzlich habe ich für 500 Seeds den Start durchgerechnet und an drei Zeitpunkten 8 h Offline-Zeit simuliert. Das Skript war nur lokal und ist nicht im Repo. Die Werte sind Größenordnungen, keine exakten Zeiten: ein Mensch spielt weniger optimal, nutzt aber auch Abkürzungen (z. B. Feld Delta früher).

**Gemessene Eckpunkte (Normal):**

| Ereignis | sehr aktiv (10 s) | aktiv (60 s) | gelegentlich (5 min) |
|---|---|---|---|
| erste Drohne | 1,3 min | 4 min | 20 min |
| erste Raffinerie / erstes Metall | 3,7 min | 9 min | 40 min |
| erste Raumstation | 8 min | 14 min | 55 min |
| Handelsstation (erste Credits) | 12 min | 17 min | 70 min |
| Produktion erreicht Plateau | ~45 min | ~60 min | ~2,5 h |
| letzter Knoten im Baum | 2,6 h | 2,7 h | 3,75 h |
| danach | nichts Neues mehr | nichts Neues mehr | nichts Neues mehr |

### 2.1 Die ersten 5 Minuten

**Kritischer Bug: Der Start kann sich festfahren (Softlock).** Startkapital 85 Erz. Vermessung Alpha kostet 20, Beta 35. Der Flug vom Access Point zum Gürtel kostet Treibstoff (`Entfernung / 50`), je nach Seed 25–50 Erz. Danach braucht man 10 Erz für die Sonde und 10 Erz für die erste Drohne. Über 500 Seeds:

| erstes Feld | Rest-Erz nach Flug (min / Median / max) | Seeds mit < 20 Erz (= festgefahren) |
|---|---|---|
| Alpha | 15 / 33 / 52 | **6 %** |
| Beta | 0 / 18 / 38 | **56 %** |

Wer das ertragreichere Feld Beta wählt (die Ankunftsnachricht nennt beide gleichwertig), sitzt in mehr als der Hälfte der Welten ohne Einkommen fest. Es gibt keinen Weg heraus: kein Erz, keine Drohne, kein Erz. Der Notantrieb greift nur, wenn das Erz für den Flug *nicht* reicht, nicht wenn es danach fehlt. Der Test „a new game can afford the drone blueprint and then the first drone“ prüft den Flug nicht mit.

**Wenn der Start klappt,** ist er gut: Nach dem Flug kommt die Sonde nach 10 s mit dem Bauplan zurück, die erste Drohne bringt sofort Erz, und der Baum zeigt den nächsten Schritt. Die erste Belohnung kommt bei einem aktiven Spieler nach ~4 min. Das ist etwas lang für ein Idle-Spiel, weil davor drei Wartezeiten liegen (Vermessung 10 s, Flug ~45 s, Sonde 10 s) und zwischen ihnen jeweils eine Aktion nötig ist.

**Unklar für Neulinge:**
- Die Ankunftsnachricht erklärt in ~90 Wörtern fünf Schritte (vermessen, fliegen, Sonde, bauen, einsetzen). Ein „Nächster Schritt“-Hinweis im HUD fehlt.
- Dass die gekaufte Drohne erst *eingesetzt* werden muss, steht nur im Logbuch. Ohne Einsatz produziert sie nichts.
- Dass der Flug Erz kostet, sieht man erst im Flug-Dialog.

### 2.2 Die erste Stunde

**Ablauf (aktiver Spieler):** Minute 4–15 ist dicht und gut: fast jede Minute kommt ein neuer Bauplan (Solar, Raffinerie, Energieverteiler, schwere Drohne, Frachtraum, Solarring, Raumstation), dazu der Kauf von Drohnen und Raffinerien. Ab Minute 15 gibt es Credits über die Handelsstation, ab Minute 20 Lizenzen. Bis Minute 45–60 ist die Produktion von 0 auf ~590 Erz/s gestiegen.

**Dann ist Schluss mit Wachstum.** Nach 45–60 Minuten sind alle Slots voll: Schiff 8 Slots × 10, jede Station 5 Slots × 10. Danach steigt die Produktion nur noch sprunghaft, wenn eine neue Station dazukommt (+15 % global und 50 Drohnenplätze), sonst gar nicht. Das ist das Gegenteil des Idle-Grundgefühls „Zahlen wachsen immer weiter“. Die exponentiellen Kosten `base × growth^n` spielen keine Rolle mehr, weil nicht die Kosten begrenzen, sondern die Plätze.

**Echte Entscheidungen in Stunde 1:**
- Welches Feld zuerst (Alpha sicher, Beta riskant, siehe Softlock).
- Wo die Handelsstation steht (innen: Metall −20 %, außen: Metall +20 %, Kristalle +30 %). Das ist eine gute, einmalige Entscheidung.
- Reihenfolge im Baum: Weil immer nur eine Sonde fliegt, ist die Reihenfolge eine echte Wahl. Sie fühlt sich aber wie eine Checkliste an, weil am Ende ohnehin alles erforscht wird.
- Innenraum-Layout (Energieverteiler neben Raffinerien): eine kleine Optimierung, die man einmal macht.

**Keine echten Entscheidungen:** Solar (kaufen, bis die Energie reicht), Drohnen (kaufen, bis der Slot voll ist), Frachtraum (kaufen, wenn voll), Module (Abbau +1,5 % für 2.000 Cr ist praktisch wirkungslos).

### 2.3 Bis zum „ersten Prestige“

**Es gibt kein Prestige.** Das Ziel aus CLAUDE.md (erster Reset nach 2–4 h aktiver Spielzeit) passt aber zufällig genau zu dem Punkt, an dem der Baum leer ist: 2,6–3,75 h. Das ist eine gute Nachricht: Der Inhalt bis zum Sprungtor ist im Prinzip schon da. Es fehlen nur das Ziel und der Reset.

**Was in Stunde 1–4 passiert:**
- Der Takt wird nicht von der Wirtschaft bestimmt, sondern **von der Sonde**: 26 Knoten, eine Sonde zur Zeit. Wer alle 5 Minuten schaut, schickt etwa eine Sonde pro Blick. Die Credits reichen fast immer.
- Credits kommen fast nur aus dem automatischen Handel (max. 5 Metall/s × 4 Cr) und dem Kristallverkauf. Die Handelsrate hängt **nicht** an der Produktion, sondern an der Stufe der Handelsstation.
- Erz stapelt sich nutzlos: Am Ende fördert der Bot 674 Erz/s, die Raffinerien brauchen 90 Erz/s. **85 % des Erzes haben keinen Zweck.** Der Laderaum wächst durch Frachtraum-Stufen auf Millionen.

**Leerlauf (Zeiten ohne sinnvolle Entscheidung, aktiver Spieler):**

| Spielzeit | längste Pause ohne Aktion |
|---|---|
| 0–80 min | < 2 min (gut) |
| 80–180 min | 5–15 min (Warten auf Credits für Knoten der Stufe 7–8) |
| 180–480 min | 30–90 min (nur noch Frachtraum und Aufträge) |
| nach ~4 h | keine Ziele mehr, Credits wachsen auf 470.000 ohne Verwendung |

### 2.4 Nach dem ersten Prestige

Nicht bewertbar, weil es kein Prestige gibt. Es gibt nur „neues Spiel in einem anderen Slot“, ohne Übertrag und ohne Unterschied außer Seed und Schwierigkeit. Ein zweiter Durchlauf wäre heute identisch, nur auswendig gelernt.

### 2.5 Offline-Fortschritt (Regel 1)

8 h Abwesenheit, gestartet zu drei Zeitpunkten (aktiver Spieler). „Ideal“ ist die Rate beim Weggehen × 8 h:

| Zeitpunkt | Erz offline | Erz ideal | Metall offline | Metall ideal | Credits offline |
|---|---|---|---|---|---|
| nach 20 min (Laderaum 5.000) | +782 | 1,8 Mio | +3.991 | 430.000 | +106.560 |
| nach 45 min (57.000) | +33.308 | 11 Mio | +54.258 | 1,3 Mio | +372.960 |
| nach 90 min (288.000) | +235.254 | 15 Mio | +256.849 | 1,7 Mio | +717.120 |

**Ergebnis:** Offline kommt nur 0,1–15 % der Förderung an. Laderaum und Stationscontainer (4.000 Plätze, bei 30 Drohnen in ~2 min voll) laufen voll, danach pausiert alles außer dem Handel. Abwesenheit wird damit nur über Credits belohnt. Das „Während du weg warst…“-Popup zeigt bei Erz und Metall lächerlich kleine Zahlen im Vergleich zur laufenden Rate. Für ein Spiel, das man während langer Claude-Sessions *nicht* anschaut, ist das der größte Einzelfehler im Spielfluss.

Dazu kommt: In der Trümmerzone Epsilon sinkt die Hülle bei Mindestabwehr um netto 1 %/min. Nach ~50 min ist der Bonus weg. Wer weggeht, verliert also den Bonus. Das ist kein Verlust im strengen Sinn, aber eine Strafe für Abwesenheit.

### 2.6 Claude als Booster (Regel 4)

Der Tagesboost (+12 % bei einer Session, ~+30 % bei einem vollen Arbeitstag) wirkt auf die Produktion. Weil die Produktion aber durch Plätze und Laderaum gedeckelt ist und die Credits durch die feste Handelsrate, **kommt der Boost ab etwa Minute 45 kaum noch an**: Mehr Erz in einen vollen Laderaum bringt nichts. Die Rechenkerne selbst haben keine Verwendung. Claude-Aktivität ist damit heute fast wirkungslos. Gut ist: Es gibt auch keinen Anreiz, Tokens zu verschwenden.

### 2.7 Systeme ohne echten Zweck

| System | Problem | Vorschlag (Details in Abschnitt 3) |
|---|---|---|
| Rechenkerne | keine Verwendung | Forschung beschleunigen, Expeditionen ausrüsten |
| Erz nach dem Plateau | 85 % Überschuss | Erz als Rohstoff für Forschung/Prestige, Raffinerie-Grenze heben |
| Module „Abbau“ | +1,5 % für 2.000 Cr | Werte ×3–5 oder streichen, Module an Expeditionen koppeln |
| Hülle und Abwehr | nur für ein Feld (Epsilon) | Basis für Expeditionen |
| Besucher-Dienste | Gebühren ~0,8 Cr/s bei Stufe 10, vier Schalter mit kaum spürbarer Wirkung | auf 1–2 Entscheidungen eindampfen |
| Lagermiete | 0,01 Cr/s je freiem Platz, also fast nichts | streichen |
| Kristalle | nur Verkauf | Forschungswährung (wie in CLAUDE.md vorgesehen) |
| Außenposten auf Planeten | 8.000 Cr × 2,2^n, Ertrag landet im ohnehin vollen Laderaum | an Ziele koppeln (Sprungtor-Bauteile) |
| Drohnenreichweite I/II | spart nur das Hinfliegen | ok, aber erst sinnvoll, wenn Stationen mehr tragen |
| Treibstoff | wächst mit Forschung, ab der ersten Station meist gratis | vereinfachen: fester Preis, gratis ab eigener Station |

### 2.8 Passen die Interaktionen in 30–60 s?

| Interaktion | Dauer | passt? |
|---|---|---|
| Sonde schicken (Baum öffnen, Knoten, schließen) | 5–10 s | ✅ |
| Drohnen/Solar/Raffinerie kaufen und einsetzen | 10–30 s | ✅, aber viele Einzelklicks (kein „Max kaufen“, kein Auto-Kauf) |
| Station an neuem Ort bauen | Flug 15–45 s + Bau + Rückflug | 🟡 knapp, zwei Pausen nötig |
| Stationslager einsammeln | Flug hin und zurück | 🟡 eine Pause pro Station, wiederkehrend und lästig |
| Börse und Aufträge | 10–20 s | ✅ |
| Module beim Händler | 20–40 s (vergleichen, kaufen, einbauen) | ✅ |
| Innenraum umsortieren | 20–60 s | ✅ |
| Ankunftsnachricht lesen | ~30 s | 🟡 zu lang |

### 2.9 Zusammenfassung der Probleme (nach Schwere)

1. **Softlock am Start** bei 56 % der Seeds (Beta) bzw. 6 % (Alpha).
2. **Kein Ziel, kein Ende, kein Prestige.** Nach 2,5–4 h ist der Baum leer, danach gibt es nichts mehr zu tun.
3. **Offline-Fortschritt verpufft** an Laderaum- und Containergrenzen (0,1–15 % kommen an).
4. **Wachstum endet nach ~45–60 min** an den Slotgrenzen. Ab dann fehlt das Idle-Gefühl.
5. **Claude-Boost und Rechenkerne sind wirkungslos**, sobald die Grenzen greifen.
6. **Leere Phasen** von 30–90 min ab Stunde 3, weil nur Frachtraum und Aufträge bleiben.
7. **Viele Systeme ohne Zweck** (Erzüberschuss, Module, Lagermiete, Kristalle nur zum Verkauf).
8. **Logistik als Pflicht:** Stationslager einsammeln heißt wiederholt hin- und herfliegen. Das ist kein Idle-Mechanismus, sondern Fleißarbeit.

---

## 3. Priorisierte Roadmap

Sortiert nach Wirkung aufs Spiel. „P“ verweist auf die Probleme aus Abschnitt 2.9.

### R1 – Start-Softlock beheben
- **Was:** Der erste Flug vom Access Point ins Gürtelinnere ist gratis (Aurex bezahlt den Anflug), und eine Sicherung greift immer, wenn der Spieler weder Drohnen noch genug Erz für Sonde plus Drohne hat: Aurex schickt eine kostenlose „Starthilfe“ (20 Erz), die im Logbuch erklärt wird.
- **Warum:** P1. In 56 % der Welten mit Beta-Start ist das Spiel heute nach 2 Minuten tot.
- **Kategorie:** Balancing / Technik · **Aufwand:** klein · **Abhängigkeiten:** keine
- **Risiko:** Die Sicherung darf sich nicht ausnutzen lassen (nur wenn 0 Drohnen besessen, einmal pro Spiel oder mit Abklingzeit). Test über viele Seeds und alle Schwierigkeiten.

### R2 – Überlauf statt Stillstand (Offline-Fortschritt retten)
> **Entschieden (A2, C3):** Container für ~45 min Förderung, danach Export zu 40 %, kein Schalter. Rechnung in Abschnitt 0.3.
- **Was:** Was nicht mehr in Laderaum oder Container passt, geht nicht „ins Gestein“, sondern wird automatisch an Aurex-Frachter abgegeben („Export“) und zu einem reduzierten Preis (z. B. 40 % des Börsenpreises) in Credits gutgeschrieben. Stationsdrohnen pausieren nie mehr. Das Offline-Popup zeigt den Export als eigene Zeile.
- **Warum:** P3, P5. Abwesenheit wird wieder belohnt, der Claude-Boost wirkt wieder (mehr Förderung = mehr Export). Erz und Metall bekommen nach dem Plateau einen Zweck.
- **Kategorie:** Gameplay / Balancing · **Aufwand:** mittel · **Abhängigkeiten:** keine
- **Risiko:** Export darf den aktiven Handel nicht überflüssig machen (Preisabschlag deutlich unter Handelspreis). Credits können explodieren, wenn der Preis zu hoch ist → Test „Export-Credits/h < Handel-Credits/h bei gleicher Menge“. Save-Migration für einen neuen Zähler `stats.exported`.

### R3 – Sprungtor-Prestige (M5)
> **Entschieden (C4, C5):** Schwellen-Boni und Laden; Bonus nach insgesamt verdientem Sternenstaub. Module, Farben und Optik überleben den Sprung.
- **Was:** Ein Endziel pro System: Am Access Point wird ein Sprungtor aus Bauteilen errichtet (Metall, Kristalle, Credits, später Legierung). Ist es fertig, kann der Spieler springen: Das System wird zurückgesetzt, er erhält Sternenstaub nach einer zentralen Formel und behält permanente Boni. Zweites System mit Modifikatoren.
- **Warum:** P2, P6. Gibt Stunde 2–4 ein sichtbares Ziel, beendet den toten Spätspiel-Zustand und macht den zweiten Durchlauf schneller und anders.
- **Kategorie:** Gameplay · **Aufwand:** groß · **Abhängigkeiten:** R4 (Zielleiste) hilft, R11 (Statistiken) liefert Daten für die Formel
- **Risiko:** Reset muss sauber sein (welche Felder bleiben?), Autosave nach Prestige, Migration. Prestige darf nie „verpassbar“ sein (kein Zeitfenster).

### R4 – Zielleiste „Nächstes Ziel“
- **Was:** Eine schmale Leiste im HUD zeigt immer genau einen nächsten sinnvollen Schritt („Vermiss Feld Alpha“, „Setz deine Drohne ein“, „Bau die Handelsstation“, später „Sprungtor: 3/5 Bauteile“). Datengetrieben als Liste von Bedingungen in `src/content/goals.ts`, kleine Belohnung pro erledigtem Ziel.
- **Warum:** P2 und das unklare Onboarding aus 2.1. Ersetzt die lange Ankunftsnachricht.
- **Kategorie:** Interaktion / Komfort · **Aufwand:** klein · **Abhängigkeiten:** keine
- **Risiko:** Darf nicht drängeln (kein Timer, keine Animation). Ziele müssen auch im Offline-Fall stimmen (Bedingungen prüfen, nicht Ereignisse zählen).

### R5 – Forschung mit Wirkung, Kristalle und Rechenkerne (M3 fertig machen)
> **Zurückgestellt (C9):** Kein Labor. Der Bauplan-Baum bleibt die Forschung, Rechenkerne verkürzen die Sonden (A1), Kristalle bezahlen höhere Knoten (C7). Erst nach M8 wieder vorschlagen, falls Wachstum fehlt.
- **Was:** Neben dem Bauplan-Baum ein Forschungslabor: eine Forschung zur Zeit, kostet Kristalle und Zeit (10 min bis 8 h), läuft offline weiter und gibt dauerhafte Prozent-Boni in Ästen (Abbau, Energie, Logistik, Handel, Schiff, Stationen). Rechenkerne verkürzen die Restzeit (z. B. 1 Kern = 1 min, gedeckelt auf 50 % der Dauer). Der Bauplan-Baum bleibt für Freischaltungen.
- **Warum:** P5, P7. Rechenkerne und Kristalle bekommen einen Zweck, Claude wird zum echten Booster, Zahlen wachsen wieder.
- **Kategorie:** Gameplay · **Aufwand:** groß · **Abhängigkeiten:** R2 (sonst wirken Prozent-Boni wieder nicht)
- **Risiko:** Rechenkerne dürfen nie Pflicht sein (jede Forschung ist auch ohne Kerne fertig). Kein Anreiz zu Token-Verschwendung: Tageskerne bleiben gedeckelt. Kristallmenge muss zur Forschungslänge passen.

### R6 – Wachstum statt Plateau: Drohnen-Generationen
> **Entschieden (C6):** Mk II/III **und** gelegentlich neue Slots über Forschung und Prestige. Faktor je Generation moderat (Vorschlag 2,5).
- **Was:** Die Slot-Grenze bleibt (sie ist schön greifbar), aber Einheiten bekommen Generationen: Ein voller Slot (10 Drohnen) kann gegen Metall und Kristalle zu „Mk II“ (×3), „Mk III“ (×9) aufgerüstet werden. Gleiches für Raffinerien und Solarpaneele. Kosten wachsen exponentiell, Wirkung multiplikativ.
- **Warum:** P4. Nach 45 Minuten wächst die Produktion heute nicht mehr. So bleibt die Platzentscheidung erhalten und das Idle-Wachstum kommt zurück.
- **Kategorie:** Gameplay / Balancing · **Aufwand:** mittel · **Abhängigkeiten:** R2
- **Risiko:** Zahlenexplosion (×3 pro Stufe) mit Prestige-Boni testen. Save-Migration (`Bay.tier`).

### R7 – Legierung: ein zweiter Verarbeitungsschritt
- **Was:** Neuer Generator „Gießerei“: Metall + Kristalle → Legierung. Legierung braucht man für Sprungtor-Bauteile, Mk-III-Aufrüstungen und Stationen ab der dritten.
- **Warum:** P7. Erz- und Metallüberschuss bekommen eine Senke, und die Platzwahl im Innenraum wird wieder interessant (Raffinerie oder Gießerei?).
- **Kategorie:** Gameplay · **Aufwand:** mittel · **Abhängigkeiten:** R3 oder R6 als Abnehmer
- **Risiko:** Laderaum-Grenzen gelten auch für Legierung → R2 muss sie abdecken.

### R8 – Event-Inbox ohne Verfall (M4, Teil 1)
> **Geändert (A3):** Angebote haben eine großzügige Annahmefrist und dürfen danach verschwinden. Angenommenes läuft nie ab und kann gegen Kosten abgebrochen werden. Höchstens 5 gleichzeitig.
- **Was:** Eine Inbox sammelt alles, was auf den Spieler wartet: reisende Händler, Aufträge, Anomalien, Notrufe, Funde. Nichts läuft ab. Neue Einträge kommen nach seeded RNG mit gespeichertem RNG-State, höchstens N gleichzeitig (danach kommen keine neuen, es geht keiner verloren).
- **Warum:** P6 (kurze, sinnvolle Entscheidungen für Stunde 2+), behebt den Regelverstoß „Aufträge verfallen“ (1.3 Nr. 3).
- **Kategorie:** Interaktion / Gameplay · **Aufwand:** mittel · **Abhängigkeiten:** keine
- **Risiko:** Inbox darf nicht zur Pflichtliste werden. Höchstens 5 offene Einträge, ruhiges Badge ohne Blinken.

### R9 – Expeditionen (M4, Teil 2)
> **Entschieden (C8):** eigenes Expeditionsschiff über Forschung, das Hauptschiff baut weiter ab.
- **Was:** Das Schiff (später zusätzliche Sonden-Schiffe) fliegt auf Missionen von 5 min bis 8 h: Kometen, Wracks, Nachbarsystem-Rand, Anomalien. Anforderungen an Hülle, Abwehr, Laderaum. Ergebnis wird beim nächsten Öffnen eingesammelt, kein Ablaufdatum.
- **Warum:** P6, P7. Hülle, Abwehr und Module bekommen einen Zweck, lange Claude-Sessions werden belohnt („schick das Schiff los, bevor du einen großen Prompt startest“).
- **Kategorie:** Gameplay · **Aufwand:** groß · **Abhängigkeiten:** R8 (Ergebnisse in die Inbox), R13 (Geometrie im Core)
- **Risiko:** Das Schiff ist heute auch die Mine. Ist es unterwegs, steht der Schiffsabbau. Lösung: Expeditionsschiffe als eigene Einheit (Hangar-Slot) oder Expedition nur mit „Begleitschiff“. Belohnungen nie schlechter als „nichts“ (keine Fehlschläge mit Verlust).

### R10 – Stationslogistik automatisieren
- **Was:** Frachtshuttle als Struktur je Station: holt den Containerinhalt alle X Minuten automatisch zur Handelsstation oder ins Schiff (rechnet offline mit). Ab dann ist Hinfliegen eine Option, keine Pflicht.
- **Warum:** P8, P3. Entfernt wiederholte Fleißarbeit und lässt Stationen offline arbeiten.
- **Kategorie:** Komfort / Gameplay · **Aufwand:** mittel · **Abhängigkeiten:** R2 (gemeinsames Überlauf-Modell)
- **Risiko:** Darf Fliegen nicht völlig sinnlos machen: Shuttle mit begrenzter Rate, Fliegen bleibt für Bau und Ausbau nötig.

### R11 – Statistik-Ansicht mit Coding-Stats (M6, Teil 1)
- **Was:** Fenster „Statistik“: Spiel-Stats (produziert, exportiert, verkauft, Sprünge, Expeditionen) und Coding-Stats (Tokens nach Typ, Tool-Calls, Sessions, Wartezeiten) für Tag, Woche und gesamt.
- **Warum:** M6, und Daten für die Prestige-Formel. Macht die Claude-Integration sichtbar, ohne Token-Verschwendung zu belohnen (nur Anzeige).
- **Kategorie:** Komfort · **Aufwand:** mittel · **Abhängigkeiten:** Erweiterung des State um Tages- und Wochenbuckets
- **Risiko:** Wachsende Historie → anfangs nur 14 Tagesbuckets im Save, SQLite erst bei Bedarf (CLAUDE.md, „Erst messen“).

### R12 – Achievements (M6, Teil 2)
- **Was:** 20–30 datengetriebene Achievements in `src/content/achievements.ts` mit kleinen permanenten Boni (+1–2 %), die über Prestige erhalten bleiben.
- **Warum:** Mittelfristige Ziele zwischen den großen Meilensteinen.
- **Kategorie:** Gameplay · **Aufwand:** mittel · **Abhängigkeiten:** R11 (Zähler)
- **Risiko:** Coding-Achievements dürfen nur Gewohnheiten belohnen (Tage, Sessions, Wartezeiten genutzt), nie Tokenmengen.

### R13 – Geometrie und Flugzeit in den Core
- **Was:** `SystemGeometry` von `src/ui/map/` nach `src/core/` verschieben, `travelTo` in eine Core-Aktion `travel(state, rules, to, now)` umbauen.
- **Warum:** 1.3 Nr. 7. Voraussetzung für Expeditionen, Shuttles, Flugtests und einen späteren Worker.
- **Kategorie:** Technik · **Aufwand:** klein · **Abhängigkeiten:** keine
- **Risiko:** Map und 3D-Ansicht müssen dieselben Positionen wie vorher bekommen → Snapshot-Test vor dem Umzug.

### R14 – Komfort: „Max kaufen“, Auto-Einsatz, Auto-Kauf
- **Was:** „Max kaufen“ füllt einen Slot in einem Klick. Neue Drohnen werden automatisch dort eingesetzt, wo ihr Slot schon arbeitet. Auto-Kauf als späte Lizenz („Aurex-Automatik“).
- **Warum:** 2.8. Viele Einzelklicks pro Pause, Auto-Kauf steht in CLAUDE.md als Upgrade-Typ.
- **Kategorie:** Komfort · **Aufwand:** klein · **Abhängigkeiten:** keine
- **Risiko:** Auto-Kauf darf keine Ressourcen verbrauchen, die der Spieler für ein Ziel spart → Schwelle einstellbar (z. B. „nur Überschuss über 50 %“).

### R15 – Treibstoff vereinfachen
> **Ersetzt durch A4:** Treibstoff nach Schiffsgewicht, Formel in Abschnitt 0.3.
- **Was:** Treibstoff hängt nur an der Entfernung, nicht mehr an der Zahl der Knoten. Flüge ab einer eigenen Station oder der Handelsstation bleiben gratis.
- **Warum:** 1.3 Nr. 4 (Fortschritt wird bestraft), Teil von R1.
- **Kategorie:** Balancing · **Aufwand:** klein · **Abhängigkeiten:** mit R1 zusammen
- **Risiko:** gering.

### R16 – Module und Dienste entrümpeln
> **Geändert (C7):** Nur die Module werden aufgewertet. Lagermiete und Besucher-Dienste bleiben, wie sie sind.
- **Was:** Abbau-Module ×4 stärker (+6/12/20 %), Deckel +50 %. Lagermiete streichen. Besucher-Dienste auf einen Schalter „Gebühr niedrig/mittel/hoch“ reduzieren, Treibstoff- und Reparaturverkauf immer an.
- **Warum:** 2.7. Systeme ohne spürbare Wirkung kosten Aufmerksamkeit und UI-Platz.
- **Kategorie:** Balancing · **Aufwand:** klein · **Abhängigkeiten:** vor R9, damit Module dort sinnvoll sind
- **Risiko:** Save-Migration, die bestehende Lagermiete-Einstellung ignoriert.

### R17 – Simulation entlasten und CPU-Budget einhalten
> **Geändert (A5):** Kein festes Budget mehr, Standard bleibt 60 fps. Drosselung ohne Fokus, 3D-Pause ohne Bewegung, `syncWorld` aus dem heißen Pfad.
- **Was:** `syncWorld` aus `stepChunk` herausnehmen (nur beim Laden und nach Aktionen), `rates` pro Chunk cachen, Standard-fps auf 30 senken und CLAUDE.md und Einstellungen in Einklang bringen. In der 3D-Ansicht Rendern pausieren, wenn sich nichts bewegt.
- **Warum:** 1.3 Nr. 5 und 8. Das Spiel soll Claude Code nicht ausbremsen.
- **Kategorie:** Technik · **Aufwand:** mittel · **Abhängigkeiten:** keine
- **Risiko:** Ältere Saves, die `syncWorld` jeden Tick „reparierte“ → einmalige Reparatur beim Laden mit Test.

### R18 – Story-Bogen umsetzen und Texte aktualisieren
> **Entschieden (C1):** Variante A „Das Echo“ mit TALLY als Bordcomputer, ≤ 50 Wörter je Eintrag.
- **Was:** Veraltete Texte korrigieren (1.3 Nr. 6) und den gewählten Story-Bogen aus Abschnitt 4 als Logbuch-Einträge und Funksprüche einbauen, mit Triggern an Zielen, Sprungtor und Expeditionen.
- **Warum:** Gibt den Zielen (R3, R4) einen Grund, ohne Textwände.
- **Kategorie:** Story · **Aufwand:** klein (Texte) bis mittel (neue Trigger) · **Abhängigkeiten:** Julians Wahl in Abschnitt 4, R3
- **Risiko:** Jeder Eintrag ≤ 50 Wörter, Test dafür.

### R19 – Spielfluss-Test und Migrations-Fixtures
- **Was:** Der Bot aus Abschnitt 2 wird ein echter Vitest (`tests/flow.test.ts`) mit Zielkorridoren (erste Drohne < 5 min, Plateau nicht vor 90 min, Sprungtor in 2–4 h, Offline-Anteil ≥ 80 %). Dazu Fixture-Saves v3–v16.
- **Warum:** 1.3 Nr. 12–14. Jede Balancing-Änderung aus R1–R7 kann sonst den Fluss unbemerkt kaputt machen.
- **Kategorie:** Technik · **Aufwand:** klein bis mittel · **Abhängigkeiten:** R13 (Distanzen im Core)
- **Risiko:** Langsamer Test → Bot in groben Schritten (60 s), Ziel < 2 s Laufzeit.

### R20 – Zweites System und Systemmodifikatoren
> **Entschieden (C10):** Beim Sprung wählt man Zielsystem und Schwierigkeit neu.
- **Was:** Das System nach dem ersten Sprung bekommt einen Modifikator (z. B. „Blasser Stern“: Solar −30 %, Kristalle +50 %). Spieler wählen beim Sprung aus 2–3 Zielen. Siehe Abschnitt 5.
- **Warum:** Zweiter Durchlauf fühlt sich anders an (Abschnitt 2.4).
- **Kategorie:** Gameplay · **Aufwand:** mittel · **Abhängigkeiten:** R3
- **Risiko:** Jeder Modifikator muss ohne Softlock spielbar sein → R19-Bot über alle Modifikatoren laufen lassen.

### Pakete

> **Überholt:** Die gültigen Pakete stehen in Abschnitt 0.2.

Jedes Paket ist in sich spielbar und endet mit grünen Tests und einem Build auf Julians PC.

| Paket | Inhalt | Ergebnis für den Spieler | grob |
|---|---|---|---|
| **M7 – Fundament** | R1, R15, R2, R4, R13, R19 | Kein Softlock, Offline lohnt sich wieder, immer ein klares nächstes Ziel. Der Fluss ist durch Tests abgesichert. | 2–3 Sessions |
| **M8 – Sprungtor** | R3, R11 (Basis-Zähler), R18 (Text-Fix + Bogen), R20 | Ein Ende pro System, Sternenstaub, zweites System. Das Spiel hat einen Kreislauf. | 3–4 Sessions |
| **M9 – Forschung und Wachstum** | R5, R6, R7, R14 | Rechenkerne und Kristalle haben Zweck, Zahlen wachsen wieder, weniger Klicks. | 3–4 Sessions |
| **M10 – Expeditionen und Events** | R8, R9, R16, R10 | Inbox ohne Verfall, Missionen für lange Claude-Sessions, Stationen laufen allein. | 4–5 Sessions |
| **M11 – Statistiken und Achievements** | R11 (Ansicht), R12 | Coding-Stats sichtbar, Langzeitziele. | 2 Sessions |
| **laufend** | R17 | CPU-Budget eingehalten. Kann jederzeit dazwischen. | 1 Session |

**Warum diese Reihenfolge:** M7 repariert, was heute das Spielen verhindert oder entwertet, und ist klein. M8 kommt vor der Forschung, weil das Spiel ohne Ziel jede Verbesserung im Spätspiel verpuffen lässt und weil das Sprungtor die Kristalle und Legierungen später als Abnehmer braucht. Expeditionen sind groß und hängen an Inbox und Core-Geometrie, deshalb erst M10. Das weicht von der Reihenfolge in CLAUDE.md (M4 vor M5) ab. Siehe „Offene Fragen“.

---

## 4. Story und Welt

### 4.1 Rahmen für alle Varianten

Die Welt steht schon: Der Spieler (im Text immer „du“, ohne Geschlecht) kommt allein mit einem Schiff am **Aurex Access Point** am Rand eines unberührten Systems an. Das **Aurex Consortium** liefert Baupläne nur gegen Ware. **Helion Dynamics** ist der Konkurrent, der beobachtet, anlegt, spioniert und abwirbt. Die drei Varianten bauen darauf auf und unterscheiden sich im Ton und im langfristigen Ziel.

**Erzählformen** (jede in 10–20 s lesbar, also höchstens ~50 Wörter):

| Form | Absender | Wann |
|---|---|---|
| Funkspruch | Aurex, Helion, Händler, Fremde | an Zielen und Fortschritt |
| Logbuch | du selbst / Bordcomputer | nach eigenen Meilensteinen |
| Händler-Dialog | reisende Händler in der Inbox | beim Öffnen eines Angebots, 1–2 Sätze |
| Fund | Expeditionen | als Ergebnistext, 1–3 Sätze |

**Regeln:** Story hängt nur an Fortschritt (Ziele, Baupläne, Stationen, Sprungtor, Expeditionen, Besuche), nie an Uhrzeit oder Wartezeit. Kein Eintrag verlangt eine Reaktion. Antwortmöglichkeiten sind höchstens Geschmack (z. B. Helion freundlich oder kühl antworten) und haben keine spielerischen Nachteile.

**Neue Trigger, die der Core dafür braucht:** `goal` (Ziel aus R4 erledigt), `gate` (Sprungtor-Fortschritt in Bauteilen), `jumps` (Anzahl Sprünge), `expedition` (Expeditionstyp abgeschlossen), `system` (Modifikator des aktuellen Systems). Das ist eine generische Erweiterung von `StoryTrigger`, die Texte bleiben in `src/content/story.ts` und `de.ts`.

**Warum Prestige erzählerisch passt:** In allen drei Varianten ist das Sprungtor der Auftrag. Ein fertiges Tor öffnet den Weg in das nächste System. Die alte Station bleibt im Hintergrund in Betrieb (sie gehört jetzt Aurex), du nimmst nur Erfahrung, Ruf und Baupläne mit. Das erklärt, warum du neu anfängst, ohne dass etwas zerstört wird, und passt zur Regel „kein Verlust“.

---

### Variante A – „Das Echo“ (ernst, geheimnisvoll)

**Prämisse:** Aurex hat dich nicht wegen der Erze geschickt. Der Access Point empfängt seit Jahren ein schwaches, regelmäßiges Signal aus dem Gürtel. Je mehr du baust, desto klarer wird es. Es ist kein Notruf, sondern eine Bauanleitung für ein Tor, das nicht von Menschen stammt. Helion weiß davon und will es zuerst entschlüsseln.

**Bogen:**

| # | Station | Trigger |
|---|---|---|
| 1 | Ankunft. Der Bordcomputer meldet ein Rauschen im Gürtel, Aurex nennt es „Hintergrund“. | Start |
| 2 | Die ersten Kristalle schwingen im Takt des Signals. | erste Kristalle |
| 3 | Helion fängt dieselbe Frequenz auf und bietet Zusammenarbeit an. | Besuche ≥ 15 |
| 4 | Eine Expedition findet ein Wrack mit demselben Muster auf der Hülle. Es ist Jahrhunderte alt. | erste Wrack-Expedition |
| 5 | Aurex schickt den Bauplan für das Sprungtor und gibt zu: Das Signal ist eine Anleitung. | Ziel „Sprungtor-Fundament“ |
| 6 | Das Tor ist zur Hälfte fertig. Das Signal antwortet zum ersten Mal auf deine Sendungen. | Tor 50 % |
| 7 | Das Tor öffnet sich. Auf der anderen Seite: ein System, in dem das Signal lauter ist. | erster Sprung |
| 8 | (System 2+) In jedem System ein Fragment mehr. Nach 5 Sprüngen ergeben sie eine Koordinate: die Quelle. | Sprünge 1–5 |

**Beispiel-Funksprüche:**
- *Bordcomputer:* „Kristallprobe 4 schwingt mit 0,73 Hertz. Genau wie das Rauschen vom Access Point. Ich habe das zweimal geprüft. Ich mag Zufälle nicht.“
- *Helion, HD-77:* „Sie hören es auch, nicht wahr? Aurex wird Ihnen nicht sagen, was es ist. Wir schon. Wenn Sie zuhören wollen, unsere Frequenz ist offen.“
- *Aurex Access Point:* „Bauplan freigegeben: Torring, Segment 1. Fragen zur Herkunft der Spezifikation sind nicht vorgesehen.“

**Stärke:** Starker Sog über viele Prestiges, passt zu Expeditionen (Funde) und zum ruhigen Ton des Spiels. **Schwäche:** Braucht ein Ende oder eine bewusst offene Frage, sonst enttäuscht es.

---

### Variante B – „Schicht im Gürtel“ (Arbeiter-Alltag)

**Prämisse:** Du bist Vertragsarbeiter bei Aurex. Dein Vertrag: ein System erschließen, ein Tor bauen, dann gibt es den Heimflugschein und eine Prämie. Auf Funk gibt es Kollegen: Mara, die Disponentin am Access Point, und Okafor, ein alter Schürfer auf einem Helion-Frachter, der schon fünf Systeme gesehen hat. Es geht nicht um Geheimnisse, sondern um Arbeit, Stolz und die Frage, für wen man eigentlich schuftet.

**Bogen:**

| # | Station | Trigger |
|---|---|---|
| 1 | Schichtbeginn. Mara liest dir den Vertrag vor, kurz und trocken. | Start |
| 2 | Erste Quote erfüllt. Aurex schickt eine automatische Dankes-Mail mit falschem Namen. | 500 Erz |
| 3 | Okafor legt an und erzählt, wie Aurex Stationen nach dem Sprung übernimmt. | erster Besuch |
| 4 | Die erste eigene Station: Mara schickt ein Foto aus der Kantine des Access Points. | erste Raumstation |
| 5 | Helion bietet mehr Geld. Okafor rät: „Nimm es nicht, und nimm es auch nicht nicht.“ | Besuche ≥ 200 |
| 6 | Das Tor steht. Mara: „Du könntest heimfliegen. Oder weitermachen.“ | Tor fertig |
| 7 | Sprung: neuer Vertrag, neues System, Dienstjahre zählen (Sternenstaub = Dienstjahre). | erster Sprung |
| 8 | Nach mehreren Sprüngen gründest du mit Okafor eine eigene Gilde. Aurex wird Kunde statt Chef. | Sprünge ≥ 3 |

**Beispiel-Funksprüche:**
- *Mara, Access Point:* „Lieferung angekommen, 2.000 Tonnen. Das System meldet ‚ausreichend‘. Ich melde: gut gemacht. Sag’s niemandem.“
- *Okafor:* „Fünf Systeme, fünf Tore. Weißt du, was nach jedem Sprung bleibt? Die Station gehört Aurex. Die Hände gehören dir.“
- *Aurex, automatisch:* „Sehr geehrte/r Mitarbeiter/in 00417, vielen Dank für Ihre Leistung. Diese Nachricht wurde automatisch erstellt.“

**Stärke:** Sehr nah am Spielgefühl (Quoten, Stationen, Handel), warm, macht Prestige als „neuer Vertrag“ sofort verständlich. **Schwäche:** Weniger Sog, braucht wiederkehrende Figuren mit genug Material.

---

### Variante C – „Formular 7B“ (leicht humorvoll)

**Prämisse:** Das Aurex Consortium ist eine Behörde mit Raumschiffen. Dein Bordcomputer heißt TALLY, ist überkorrekt und kommentiert alles trocken. Aurex will ein Tor, aber vor allem die richtigen Formulare. Helion ist der Nachbar, der immer etwas besser hat und das freundlich erwähnt.

**Bogen:**

| # | Station | Trigger |
|---|---|---|
| 1 | Ankunft. TALLY: „Willkommen. Bitte bestätigen Sie, dass Sie angekommen sind.“ | Start |
| 2 | Die erste Drohne bekommt von TALLY einen Namen und eine Personalakte. | erste Drohne |
| 3 | Aurex verlangt für die erste Station Formular 7B. TALLY hat es schon ausgefüllt, dreifach. | erste Raumstation |
| 4 | Helion schickt einen Präsentkorb. Er enthält eine Preisliste. | Besuche ≥ 15 |
| 5 | Eine Expedition findet eine Kapsel mit Formular 7A. Niemand weiß, was es beantragt. | erste Expedition |
| 6 | Das Tor wird gebaut. Aurex schickt eine Checkliste mit 400 Punkten, TALLY hakt 399 ab. | Tor 50 % |
| 7 | Sprung. Punkt 400: „Bitte Licht ausmachen.“ | erster Sprung |
| 8 | In jedem neuen System wartet ein Aurex-Formular, das immer absurder wird. Am Ende beantragst du selbst eine Abteilung. | Sprünge 1–5 |

**Beispiel-Funksprüche:**
- *TALLY:* „Drohne 1 hat 50 Tonnen Erz gefördert. Ich habe ihr einen Stern ins Logbuch gemalt. Das ist nicht vorgesehen. Ich habe es trotzdem getan.“
- *Aurex:* „Ihr Antrag auf Raumstation wurde bewilligt. Ihr Antrag auf Bewilligung des Antrags ist in Bearbeitung.“
- *Helion:* „Schöne Station! Unsere ist größer, aber Ihre hat Charakter. Charakter ist auch wichtig. Sagt man.“

**Stärke:** Lockert die ruhigen Pausen auf, sehr kurze Texte, leicht zu schreiben. **Schwäche:** Humor nutzt sich ab, Spannung fehlt über viele Prestiges.

### 4.2 Empfehlung

**Variante A als Hauptbogen, mit dem Bordcomputer aus C als trockener Stimme.** Begründung: Das Signal gibt Expeditionen und Prestige einen Grund (jeder Sprung bringt ein Fragment) und erzeugt Neugier über viele Durchläufe. Der Bordcomputer bricht den Ernst gelegentlich und passt zur ruhigen Stimmung. B wäre die zweite Wahl, wenn Julian eher Atmosphäre als Mysterium möchte. Die Wahl steht unter „Offene Fragen an Julian“.

---

## 5. Content-Vorschläge

Alle Listen sind als Datensätze für `src/content/` gedacht. Wo eine neue generische Mechanik nötig ist, steht sie dabei. Zahlen sind Startwerte für `balance.ts` und als TODO zu markieren.

### 5.1 Forschungsbaum (Labor, R5)

**Kostenstufen** (Kristalle + Zeit, läuft offline, Rechenkerne verkürzen bis zu 50 %):

| Stufe | Kristalle | Dauer | ab ungefähr |
|---|---|---|---|
| I | 5 | 10 min | erste Kristalle (~40 min) |
| II | 25 | 30 min | 1 h |
| III | 100 | 1 h | 2 h |
| IV | 400 | 3 h | System 2 |
| V | 1.500 | 8 h | System 3+ |

Effekte sind generisch: `multiplier` (Ressource/Generator), `cap` (Laderaum, Offline-Cap, Slots), `time` (Sonde, Vermessung, Flug, Expedition), `unlock` (Mechanik). Neu im Core ist nur der Effekt-Typ `research` mit diesen vier Arten.

| Ast | Knoten (Stufe: Effekt) |
|---|---|
| **Abbau** | I: Bohrköpfe +10 % Drohnen-Erz · I: Erzsortierung +20 % Kristallchance · II: Schwarmsteuerung +15 % Erz je voller Drohnenslot · III: Tiefbohrung äußere Felder +25 % · III: Drohnen Mk II (R6) · IV: Kometeneis (Eisplaneten ×2 Kristalle) · V: Drohnen Mk III |
| **Energie** | I: Paneelfaltung +10 % Solar · II: Sonnennachführung +1 Paneelstufe (max 11) · II: Verteilerbus +5 % Bonus je Energieverteiler · III: Kondensatoren (Überschuss → +5 % Raffinerie) · IV: Fusionszelle (neuer Generator, sonnenunabhängig) · V: Paneele Mk III |
| **Logistik** | I: Frachtnetze Laderaum +25 % · I: Schnellanflug Flugzeit −15 % · II: Export-Verträge Überlaufpreis 40 → 50 % (R2) · II: Shuttle-Takt (R10) +25 % · III: Fernrelais II Offline-Cap +12 h · IV: Stationsverbund (Container teilen sich Raum) · V: Offline-Cap +24 h |
| **Schiff** | I: Panzerplatten Hülle +100 · I: Reparaturdrohnen 1 → 2 %/min · II: Punktverteidigung Abwehr +10 · II: Zusatzmodul +1 Modulslot · III: Expeditionstriebwerk Expeditionen −20 % Zeit · IV: Zweitschiff (eigener Hangar für Expeditionen) |
| **Stationen** | I: Andockarme +1 Containerbucht · II: Stationsdrohnen +1 Slot je Station · II: Stationsenergie +20 % Solar an Stationen · III: Produktionsnetz +5 % je Station (statt 15 % flach, s. Abschnitt 6) · IV: Stationsbau IV (+1 Station) · V: Orbitalwerft (Torbauteile 20 % billiger) |
| **Handel** | I: Preisanalyse Börse zeigt Tendenz · I: Gebührenordnung +20 % Gebühren · II: Handelsrouten Metallhandel +0,5/s je Stufe · III: Kristallmakler +25 % Kristallpreis · III: Auftragsnetz +1 Auftrag gleichzeitig · IV: Helion-Kanal (Helion-Aufträge mit Sternenstaub-Splittern) |

### 5.2 Schiffsmodule (14)

Neue Kategorien `cargo`, `scanner`, `drive` sind Daten. Der Core braucht dafür nur die Kategorie als Schlüssel für Effekte, die schon generisch sind (Multiplikatoren, Zeiten).

| Modul | Seltenheit | Kategorie | Effekt |
|---|---|---|---|
| Bohrkopf-Satz | gewöhnlich | Abbau | +6 % Erz |
| Präzisionsbohrer | selten | Abbau | +12 % Erz |
| Resonanzbohrer | episch | Abbau | +20 % Erz, +10 % Kristalle |
| Kristallsieb | selten | Abbau | +25 % Kristalle |
| Verstärkte Spanten | gewöhnlich | Hülle | +100 Hülle |
| Verbundpanzer | selten | Hülle | +250 Hülle |
| Selbstheilende Haut | episch | Hülle | +400 Hülle, Reparatur ×2 |
| Ablenkschild | gewöhnlich | Abwehr | +5 Abwehr |
| Punktverteidigung | selten | Abwehr | +12 Abwehr |
| Phasenschild | episch | Abwehr | +25 Abwehr |
| Frachtkassette | gewöhnlich | Fracht | Laderaum +20 % |
| Fernscanner | selten | Scanner | Vermessung −30 % Zeit, Expeditionen +1 Fundwurf |
| Ionentriebwerk | selten | Antrieb | Flug −25 % Zeit |
| Sprungkalibrator | episch | Antrieb | Expeditionen −20 % Zeit |

### 5.3 Expeditionen (10)

Ergebnis immer „Erfolg“, die Anforderung bestimmt nur, ob man starten darf. Bessere Werte als nötig geben einen zusätzlichen Fundwurf. Belohnungen aus seeded RNG mit gespeichertem State.

| Expedition | Dauer | Anforderung | Belohnungen |
|---|---|---|---|
| Gürtelrand-Patrouille | 5 min | – | Erz, kleine Chance auf Kristalle |
| Kometenschweif | 20 min | Hülle 600 | Kristalle, Eis (Story) |
| Wrack im Gürtel | 45 min | Abwehr 15 | Metall, gewöhnliches Modul |
| Mondvermessung | 1 h | Scanner | Credits, Daten (Forschung −10 % Zeit einmalig) |
| Gasriesen-Tauchgang | 2 h | Hülle 800 | Energie-Bonus 4 h (läuft auch offline), Kristalle |
| Alte Relaisstation | 2 h | Abwehr 25 | Rechenkerne, Story-Fragment |
| Helion-Grenzgebiet | 3 h | Abwehr 35, Hülle 900 | seltenes Modul, Helion-Kontakt |
| Trümmerwolke Epsilon-Tief | 4 h | Abwehr 45 | Legierung, episches Modul (Chance) |
| Signalquelle | 6 h | Abwehr 40, Scanner | Story-Fragment, Sternenstaub-Splitter |
| Systemrand-Sprungtest | 8 h | Sprungtor ≥ 50 % | Torbauteil, großer Kristallfund |

### 5.4 Events für die Inbox (14)

Alle warten, keines verfällt, keines bestraft. Höchstens 5 offen, dann pausiert der Zufluss.

| Event | Typ | Entscheidung (≤ 30 s) |
|---|---|---|
| Reisender Händler | Händler | 3 Module ansehen, kaufen oder ziehen lassen |
| Erzaufkäufer | Händler | Erz zu +30 % verkaufen (Menge wählen) |
| Kristallsammler | Händler | 1 Kristallposten gegen Modul tauschen |
| Aurex-Sonderauftrag | Auftrag | Liefern gegen Rechenkerne oder Credits (ohne Frist) |
| Helion-Angebot | Auftrag | Liefern gegen mehr Credits, Story-Weiche (nur Ton) |
| Meteoritenschauer | Fund | Drohnen umleiten: einmalig Erz ×3 an einem Feld für 30 min Spielzeit (startet erst bei Annahme) |
| Treibende Fracht | Fund | einsammeln (Flug nötig) oder per Shuttle |
| Notruf eines Frachters | Notruf | Metall spenden → Dank + kleiner Dauerbonus Gebühren |
| Verirrte Sonde | Notruf | Bergen → Bauplan-Rabatt einmalig |
| Anomalie: Kristallresonanz | Anomalie | Untersuchen (Expedition freischalten) |
| Anomalie: Funkecho | Anomalie | Speichern (Story-Fragment) |
| Sonnenwind | Wetter | annehmen: Solar +50 % für 1 h ab Annahme |
| Drohnen-Veteranen | Personal | Bonus +5 % auf einen gewählten Slot (dauerhaft) |
| Inspektion Aurex | Bürokratie | Bericht abgeben (1 Klick) → Rechenkerne |

### 5.5 Achievements (26)

Jedes gibt einen kleinen permanenten Bonus (+1 % oder +2 %), über Prestige erhalten. Coding-Achievements belohnen Gewohnheit und Nutzung der Wartezeit, nie Tokenmengen.

| Gruppe | Achievements (Bonus) |
|---|---|
| Abbau | Erster Brocken (1 Drohne, +1 % Erz) · Schwarm (50 Drohnen, +1 % Erz) · Volle Hangars (alle Drohnenslots voll, +2 % Erz) · Millionär in Tonnen (1 Mio Erz, +1 % Erz) |
| Verarbeitung | Erste Schmelze (1 Metall, +1 % Metall) · Gießer (erste Legierung, +1 % Metall) · Saubere Bilanz (Energie 1 h ohne Mangel, +1 % Solar) |
| Expansion | Netzwerk (3 Stationen, +2 % Produktion) · Ganzer Gürtel (alle Felder vermessen, +1 % Erz) · Bodenkontakt (erster Außenposten, +1 % Credits) · Gefahrenzone (Epsilon abgebaut, +1 % Abwehr) |
| Handel | Erste Credits (+1 % Credits) · Börsenspekulant (bei Preis > +25 % verkauft, +1 % Credits) · Gastgeber (100 Besucher, +1 % Gebühren) · Zuverlässig (25 Aufträge, +2 % Credits) |
| Expeditionen | Ausflug (1 Expedition, +1 % Expeditionszeit) · Weitgereist (25 Expeditionen, +2 %) · Signalspur (alle Fragmente eines Systems, +2 % Kristalle) |
| Prestige | Torbauer (erstes Tor, +2 % alles) · Reisender (3 Sprünge, +2 % Sternenstaub) · Fremdes Licht (System mit Modifikator abgeschlossen, +2 % Sternenstaub) |
| Coding | Schichtbeginn (erste Claude-Session erkannt, +1 % Rechenkerne-Wirkung) · Stammgast (an 7 verschiedenen Tagen gearbeitet, +1 %) · Langstrecke (30 Tage, +2 %) · Gute Pause (50-mal im Spiel gehandelt, während Claude arbeitete, +1 % Erz) · Hook gesetzt (Hook eingerichtet, +1 % Rechenkerne-Wirkung) |

Die Coding-Achievements zählen Tage und Sessions, nicht Tokens. „Gute Pause“ belohnt genau den Sinn des Spiels: kurze Aktionen in der Wartezeit.

### 5.6 Felder und Systeme für Prestige

**Neue Feldtypen** (pro System 4–6 aus diesem Pool, per Seed):

| Feld | Terrain-Modifikator |
|---|---|
| Eisbrocken | Erz × 0,8, Kristalle × 3, Solar dort −20 % |
| Metallkern | Erz × 1,5, Raffinerie an der Station +20 % |
| Staubwolke | Erz × 1,2, Flugzeit hin +50 % |
| Resonanzfeld | Kristalle × 2, Expedition „Anomalie“ freigeschaltet |
| Trümmerzone | gefährlich (Abwehr), Ertrag × 1,5 bei halber Hülle (wie Epsilon) |
| Doppelasteroid | zwei Stationen an einem Ort erlaubt |
| Sonnennahes Band | Solar × 1,5, Erz × 0,9 |

**Systemmodifikatoren** (beim Sprung 2–3 zur Wahl):

| System | Modifikator | Spielgefühl |
|---|---|---|
| Blasser Stern | Solar −30 %, Kristalle +50 % | Energie wird zum Engpass, Verteiler wichtig |
| Doppelstern | Solar +40 %, Flugzeiten +25 % | Weite Wege, Stationen wichtiger |
| Dichter Gürtel | 7 Felder, Erz +20 %, Vermessung −30 % | Mehr Ausbreitung |
| Leerer Raum | 3 Felder, Planeten-Außenposten +100 % | Planetenspiel |
| Helion-Revier | Helion-Besuche ×3, Börsenpreise +20 %, Aufträge +1 | Handelsspiel |
| Trümmerfeld | 2 gefährliche Felder, Module 30 % billiger | Schiff und Expeditionen |
| Kristallnebel | Kristalle ×2, Erz −20 % | Forschung schnell |
| Signalquelle (Story) | Fragment-Expeditionen ×2 | Story-Finale (Variante A) |

---

## 6. Balancing-Review

### 6.1 Formeln im Einzelnen

**Kostenwachstum der Generatoren** (`base × growth^Besitz`, Besitz zählt global über Schiff und Stationen):

| Generator | Einheit 10 | Einheit 30 | Einheit 50 | Einheit 80 |
|---|---|---|---|---|
| Minen-Drohne (10 × 1,15) | 40 Erz | 662 | 10.837 | 717.509 |
| Schwere Drohne (40 × 1,18) | 209 Metall | 5.735 | 157.094 | 22,5 Mio |
| Raffinerie (150 × 1,25) | 1.397 Erz | 121.169 (Nr. 30) | 1,1 Mio (Nr. 40) | – |
| Solarpaneele (60 × 1,2) | 372 Erz | 14.243 | – | 3,4 Mio (Nr. 60) |

Bewertung: Die Kurven selbst sind gesund. Das Problem ist, dass **Slots früher begrenzen als Kosten** (Abschnitt 2.2). Und: Die Minen-Drohne ist nach der schweren Drohne nutzlos (1 vs. 8 Erz/s pro Platz), sie blockiert nur Slots. Spieler müssen sie von Hand ins Depot räumen.

**Produktion:** Linear mit Multiplikatoren, wie in CLAUDE.md. Multiplikatoren heute: Schwierigkeit × (1 + Claude-Boost + 0,15 × Stationen) × Lizenz (1,5) × Feld (1–5,85) × Module (bis 1,25). Die Feldfaktoren dominieren alles: Delta (× 3,12) ist doppelt so gut wie Beta. Weil Abbau nur vor Ort geht und das Schiff dort parkt, ist „wo parke ich“ die größte Einzelentscheidung, aber nirgends erklärt.

**Nachbarschaftsboni:** Ein Energieverteiler-Slot gibt +15 % an die beiden Nachbar-Raffinerieslots, also bei vollen Slots +3 Raffinerie-Äquivalente. Derselbe Slot mit 10 Raffinerien bringt +10. **Der Verteiler ist eine Falle**: Er kostet einen ganzen Slot und lohnt sich nie. Nur mit dem Layout-Optimierer (+50 %) ist er knapp über 4 Äquivalente.

**Token-Umrechnung** (gewichtete Tokens pro Session ~20.000):

| Tag | Kerne roh | nach Softcap | Boost |
|---|---|---|---|
| 1 Session, 100 Tool-Calls | 63 | 63 | +15,5 % |
| 3 Sessions | 159 | 159 | +24,5 % |
| 8 Sessions | 374 | 287 | +29,7 % |
| 1 Session mit doppelten Tokens | 66 | 66 | +15,9 % |
| 10 Mini-Sessions à 1.000 | 310 | 259 | +28,9 % |

Bewertung: Ziel (+20–40 %) und „doppelte Tokens bringen nicht doppelt so viel“ sind erfüllt. Eine Schwäche: Weil der Logarithmus **pro Session** wirkt, bringen viele kurze Sessions fast so viel wie ein voller Arbeitstag. Das ist kein Anreiz, Tokens zu verschwenden (eher das Gegenteil), aber ein Anreiz, Sessions künstlich zu teilen. Unkritisch, solange der Softcap greift. Der eigentliche Fehler ist, dass der Boost durch Lagergrenzen nicht ankommt (2.6).

**Prestige-Formel:** gibt es nicht. Vorschlag siehe 6.3 und Abschnitt 7.

**Lagergrößen:**

| Lager | Kapazität | gefüllt in … bei typischer Förderung |
|---|---|---|
| Laderaum Stufe 0 | 5.000 je Ressource | ~2 min bei 40 Erz/s (Minute 15) |
| Laderaum Stufe 10 (33.000 Metall) | 288.325 | ~8 min bei 600 Erz/s |
| Einfacher Container Stufe 1 | 4 × 1.000 | ~6 s bei 50 schweren Drohnen an Delta |
| Komplexer Container max. | 96 × 5.000 = 480.000 | ~12 min bei derselben Station |

Bewertung: Container und Laderaum sind um Größenordnungen zu klein für die Förderraten, die das Spiel nach 30 Minuten erreicht. Lager sind damit kein Puffer, sondern eine Bremse. Mit Überlauf-Export (R2) dürfen sie klein bleiben und bekommen eine klare Rolle: „Was ins Lager passt, kannst du zum vollen Preis verkaufen oder verbauen.“

**Stationen:** 4.000 Metall + 1.000 Cr × 3. Bei 60 Metall/s ist die zweite Station nach ~1 min bezahlt. Stationen sind nur durch Baupläne begrenzt. Der flache Bonus +15 % je Station ist dagegen stark.

**Handel:** Metallhandel verkauft höchstens 5 Metall/s (Stufe 10), die Raffinerien machen ~65 Metall/s. 92 % des Metalls sind unverkäuflich, außer per Hand an der Börse. Offline zählt nur der automatische Handel.

**Treibstoff:** `Entfernung / 50 × (1 + 0,3 × Knoten)`. Vom Access Point bis zum Gürtel 25–50 Erz (Softlock, 2.1), mit 26 Knoten das 8,8-Fache. Ab der ersten Station meist gratis.

### 6.2 Zahlenexplosionen und tote Phasen

| Risiko | Wo | Folge |
|---|---|---|
| Explosion | Frachtraum ohne Grenze (× 1,5 pro Stufe) | harmlos, Laderaum in Millionen ist nur eine Zahl |
| Explosion | geplante Mk-Generationen (R6) × Sternenstaub × Achievements | ohne Softcap nach 3–4 Prestiges astronomisch → Mk-Faktor 3 statt 10, Sternenstaub-Bonus additiv |
| Explosion | Kristallpreis 400–450 Cr bei äußeren Feldern | Kristalle sind pro Einheit 90× so viel wert wie Metall. Mit 100 Drohnen an Delta (0,4 Kr/s) ≈ 180 Cr/s, mehr als der ganze Metallhandel |
| tote Phase | Minute 0–4 | drei Wartezeiten mit je einer Pflichtaktion vor der ersten Produktion |
| tote Phase | Stunde 1,5–3 | 5–15 min Warten auf Credits für Knoten der Stufe 7–8 |
| tote Phase | ab Stunde 3–4 | keine Ziele, 30–90 min ohne Entscheidung |
| tote Phase | offline | Lager voll nach Minuten |

### 6.3 Konkrete Anpassungen (alt → neu)

| # | Wert | alt | neu | Begründung |
|---|---|---|---|---|
| B1 | Treibstoff des ersten Flugs vom Access Point | 25–50 Erz | 0 | Softlock (R1) |
| B2 | `storage.fuel.perTech` | 0,3 | entfällt, Treibstoff nach Schiffsgewicht (A4) | Fortschritt soll Fliegen nicht verteuern |
| B3 | Starthilfe bei 0 Drohnen und < 20 Erz | – | +20 Erz von Aurex | Sicherheitsnetz (R1) |
| B4 | Überlauf-Exportpreis | Überschuss verfällt | 40 % des Börsen-Grundpreises (Erz 0,4 · Metall 2 · Kristalle 24 Cr nach C7) | Offline wieder belohnen (R2) |
| B5 | Stationsdrohnen bei vollem Lager | pausieren | fördern weiter, Überschuss geht in den Export | Regel 1 |
| B6 | Energieverteiler | +15 % je Nachbarslot | +5 % je Verteiler-Einheit im Nachbarslot (10 Einheiten = +50 % = Deckel) | ein voller Verteilerslot bringt dann so viel wie ein Raffinerieslot (2 × 5 Äquivalente), mit Layout-Optimierer mehr. Stufen zählen |
| B7 | Minen-Drohne nach schwerer Drohne | bleibt im Slot | „Umrüsten“: 8 Minen-Drohnen eines Slots → 1 schwere Drohne, gratis | toter Platz weg, oder später durch Mk-Generationen ersetzen |
| B8 | Abbau-Module | +1,5 / 3 / 5 %, Deckel 25 % | +6 / 12 / 20 %, Deckel 50 % | sonst wirkungslos (R16) |
| B9 | Lagermiete | 0,01 Cr/s je freiem Platz | ~~streichen~~ bleibt (C7) | Julian: Dienste bleiben |
| B10 | Aufträge `expiresAt` | 1,5–2,5 h | Annahmefrist 8 h, angenommen nie Ablauf, Abbruch 10 % (A3) | Julians Regel |
| B11 | Bonus je Station | +15 % flach, additiv | bleibt bis Station 4, im Forschungsbaum Ausbau statt mehr Prozent | gut, so lassen |
| B12 | Trümmerzone: Hüllenschaden | 2 %/min bei Mindestabwehr | Schaden nur bis 50 % Hülle (Untergrenze), der Bonus bleibt dann aktiv | Abwesenheit kostet sonst den Bonus |
| B13 | Metallhandel-Rate | 0,5 Metall/s je Stufe | 2 Metall/s je Stufe | Handel soll mit der Produktion mithalten (ca. 30 % von 65/s) |
| B14 | Claude-Kerne pro Session | Log pro Session | unverändert, aber Kerne aus Aufträgen gehen in eine eigene Zeile „Kerne (Aufträge)“, die nur Forschung beschleunigt, nicht den Tagesboost | Boost bleibt an echte Claude-Aktivität gebunden |
| B15 | Ankunftstext | ~90 Wörter | ≤ 40 Wörter, Rest in die Zielleiste (R4) | 2.1 |
| B16 | Standard-fps | 60 | ~~30~~ bleibt 60 (A5) | Julian |
| B17 | Kristallpreise | Börse 450, Handel 400 | Börse 60, Handel 50, Export 24 | Kristalle als Forschungswährung (C7) |
| B18 | Container-Kapazität | 4.000 fest | max(4.000, Förderung × 45 min) | A2 |
| B19 | Vermessungskosten | 20/35/1.200 Erz, 300/800 Metall | 20 × 4^n Erz | B2 |

**Prestige-Formel (Vorschlag, Details in Abschnitt 7):**

```
wert        = Credits verdient + 5 × Metall produziert + 450 × Kristalle produziert + 0,4 × Export-Credits
sternenstaub = floor( 25 + 10 × sqrt(wert / 100.000) )    // 25 als Sockel für das fertige Tor
bonus        = +2 % Produktion je Sternenstaub (additiv), dazu Kauf permanenter Boni
```

Grob mit den Simulationswerten nach 3 h aktivem Spiel (Wert ≈ 3–4 Mio): ~85 Sternenstaub, also +170 % im zweiten Durchlauf. Das macht Durchlauf 2 etwa 2–2,5× schneller (Ziel: 60–90 min bis zum zweiten Tor). Die Quadratwurzel bremst lange Läufe: 4× so viel Wert gibt nur 2× so viel Sternenstaub.

### 6.4 Fehlende Balancing-Tests

1. **Start ohne Softlock:** für 500 Seeds × 3 Schwierigkeiten × beide Startfelder ist nach dem Flug Sonde + erste Drohne bezahlbar.
2. **Spielfluss-Korridor** (Bot aus Abschnitt 2 als Test): erste Drohne < 5 min, erste Raffinerie < 15 min, erste Station < 25 min, Sprungtor fertig zwischen 2 und 4 h bei 60-s-Takt.
3. **Offline-Anteil:** 8 h offline nach 20, 45 und 90 min liefern ≥ 80 % des Online-Werts (Lager + Export zusammen).
4. **Claude-Boost kommt an:** Mit +25 % Boost steigt der Credit-Zufluss pro Stunde (inkl. Export) um mindestens 15 %.
5. **Keine Token-Verschwendung:** doppelte Tokens in einer Session → < +10 % Kerne; Tages-Softcap hält bei 50 Sessions.
6. **Prestige-Formel:** monoton, Quadratwurzel-Verlauf, Sockel 25, Bonus additiv; zweiter Durchlauf im Bot ≤ 60 % der Zeit des ersten.
7. **Keine Zahlenexplosion:** nach 10 simulierten Prestiges bleibt die Produktion unter 1e15 pro Sekunde.
8. **Nichts verfällt:** Kein Inhalt in `content/` hat ein Ablaufdatum (statischer Test über Aufträge, Events, Händler).
9. **Jede Ressource hat eine Senke:** statischer Test, dass jede `ResourceId` in mindestens einer Kostenangabe vorkommt (hätte die Rechenkerne gefunden).
10. **Verteiler lohnt sich:** Ein voller Verteilerslot zwischen zwei vollen Raffinerieslots bringt mindestens so viel wie ein dritter Raffinerieslot, mit Layout-Optimierer mehr.

---

## 7. Detail-Specs für die Top 3

Die drei Punkte, die ich als Nächstes umsetzen würde: **Sicherer Start** (R1 + R15), **Überlauf-Export** (R2) und **Sprungtor v1** (R3). Alle drei zusammen ergeben eine Save-Version. Ich schlage vor, sie nacheinander als v17, v18 und v19 zu bauen, damit jede Migration ihren eigenen Test und ihre eigene Fixture bekommt.

### 7.1 Sicherer Start (R1 + R15)

**Ziel und Spielerlebnis:** Jeder Start führt in höchstens 5 Minuten zur ersten fördernden Drohne, egal welche Welt, welches Feld und welche Schwierigkeit. Der Spieler merkt von der Absicherung nichts, außer in dem seltenen Fall, dass er sich verkalkuliert. Dann meldet sich Aurex mit einem kurzen Funkspruch und hilft.

**Regeln:**
1. **Access Point tankt gratis:** In `flightPlan` gilt der Access Point als eigene Station. Abflüge von `access:aurex` kosten keinen Treibstoff. Begründung im Spiel: Aurex betankt dich dort.
2. **Treibstoff ohne Forschungsfaktor:** `fuel.perTech` fällt weg, Treibstoff = `ceil(Entfernung / distancePerOre)`.
3. **Starthilfe:** Im Simulationsschritt gilt: Wenn der Spieler **keine** Drohnen besitzt (Minen- und schwere Drohnen zusammen 0), keine Sonde unterwegs ist und Erz im Laderaum (plus Container der angedockten Station) < `Bedarf` ist, wird das Erz auf `Bedarf` aufgefüllt. `Bedarf` = Sondenkosten des Drohnen-Knotens (falls noch nicht erforscht) + Kosten der ersten Drohne. Das Auffüllen zählt `stats.aid` hoch. Beim ersten Mal erscheint der Logbucheintrag `story.aid` („Aurex hat eine Notration Erz an Bord gebeamt. Sie steht auf deiner Rechnung, sagt Aurex. Sie steht nirgends, sagt der Bordcomputer.“).
4. **Kürzerer Ankunftstext:** `story.arrival.body` auf ≤ 40 Wörter. Die Schritte wandern in die Zielleiste (R4), bis dahin in einen zweiten Eintrag `story.firstSteps`, der nach der ersten Vermessung kommt.

**Betroffene Dateien und Datenmodell:**

| Datei | Änderung |
|---|---|
| `src/content/balance.ts` | `storage.fuel.perTech` entfernen; neu `start: { aidEnabled: true }` |
| `src/core/types.ts` | `StorageBalance.fuel` ohne `perTech`; `GameState.stats.aid: number`; `StoryTrigger` neu `{ kind: "aid" }` |
| `src/core/ship.ts` | `travelFuel` ohne Knotenfaktor; `flightPlan`: `access:aurex` als Gratis-Ort |
| `src/core/start.ts` (neu) | `starterAidNeed(state, rules)`, `applyStarterAid(state, rules)` (rein, gibt dasselbe Objekt zurück, wenn nichts passiert) |
| `src/core/step.ts` | `applyStarterAid` am Ende von `stepChunk` |
| `src/core/story.ts` | Trigger `aid` (`stats.aid ≥ 1`) |
| `src/content/story.ts`, `src/content/i18n/de.ts` | Eintrag `aid`, kürzerer Ankunftstext, `firstSteps` |
| `src/core/save/serialize.ts`, `migrations.ts` | v17: `stats.aid = 0` |
| `tests/fixtures/saves/v16.json` | echter v16-Save als Fixture (aus einem Testlauf erzeugt, anonym) |

**Tests:**
- `tests/start.test.ts`: Für 500 Seeds × 3 Schwierigkeiten × {Alpha, Beta}: Vermessung, Flug, Sonde, erste Drohne sind bezahlbar. Der Test braucht die Distanz aus `SystemGeometry`. Bis R13 importiert er sie aus `src/ui/map/geometry.ts` (rein, keine DOM-Abhängigkeit).
- Starthilfe greift bei 0 Drohnen und 5 Erz und füllt genau auf den Bedarf auf. Sie greift nicht, sobald eine Drohne existiert, nicht während eine Sonde fliegt, nicht doppelt bei mehreren Chunks.
- Abflug vom Access Point kostet 0 Erz, Abflug von einem Feld ohne Station kostet `ceil(d/50)`, unabhängig von der Zahl der Knoten.
- Migration v16 → v17 mit Fixture. Ein festgefahrener alter Save (0 Drohnen, 9 Erz) bekommt beim ersten Schritt nach dem Laden die Starthilfe.
- Ankunftstext ≤ 40 Wörter (Wortzähltest über `de.ts`).

**Edge Cases:**
- Spieler vermisst erst Beta *und* Alpha, bevor er fliegt: Starthilfe greift nach dem Flug, weil Bedarf > Erz.
- Spieler parkt mit 0 Drohnen und verkauft alles: kann man nicht, Erz ist ohne Drohnen nicht verkaufbar. Trotzdem: Starthilfe gibt höchstens auf `Bedarf` auf, nie mehr.
- Hilfe während des Flugs: wartet bis zur Ankunft (Bedingung „nicht unterwegs“ ist nicht nötig, weil Erz auch im Flug im Laderaum ist; die Hilfe darf also sofort kommen).
- Alte Saves mit Drohnen im Depot: Depot zählt als Besitz, keine Hilfe.
- Schwierigkeit Schwer mit `techCost` 1,4: Sondenkosten 14 statt 10, `Bedarf` rechnet mit `techCost()`.

### 7.2 Überlauf-Export (R2)

**Ziel und Spielerlebnis:** Nichts, was gefördert wird, verpufft mehr. Volle Lager sind kein Stillstand, sondern ein Hinweis: „Ab jetzt verkaufst du unter Wert. Bau mehr Lager, Handel oder Verarbeitung, wenn du mehr willst.“ Wer 8 Stunden weg war, sieht im Popup eine große Zahl Credits aus dem Export und weiß, warum.

**Regeln:**
1. **Wo Überlauf entsteht:**
   - Laderaum: Erz, Metall, Kristalle über `cargoCap` (heute: „bleibt im Gestein“).
   - Angedockte Station: Was nicht mehr in ihre Container passt.
   - Station ohne Schiff: Was ihre Drohnen nicht mehr in die Container bekommen (heute: Drohnen pausieren).
   - Raffinerien bei vollem Metall-Laderaum laufen weiter, das Metall geht in den Export.
2. **Preis:** `exportPreis(res) = balance.export.share × balance.export.base[res]`, ohne Börsenschwankung, ohne Ortsfaktor, aber mit Lizenz-Multiplikator „Kontakte im Consortium“. Start: `share = 0,4`, `base = { ore: 1, metal: 5, crystals: 450 }`. Damit gilt immer: Export < automatischer Handel < Börse.
3. **Reihenfolge pro Chunk:** Produktion → Verbrauch der Raffinerien → Handel → Laderaum bis Grenze → Container der angedockten Station → Rest in den Export. Bei Stationen ohne Schiff: Container → Export.
4. **Freischaltung:** von Anfang an aktiv (Aurex holt Schüttgut ab). Kein eigener Knoten, damit Regel 1 ab Minute 1 gilt.
5. **Anzeige:**
   - HUD-Tooltip der Erz-Rate bekommt die Zeile „Export: x/s → y Cr/s“.
   - Stationslager „Lager voll“ wird zu „Lager voll – Überschuss geht in den Export (40 %)“, amber statt rot.
   - Offline-Popup: neue Zeile „Davon Export: +x Credits (Lager waren voll)“.
6. **Kein neuer Klick nötig.** Export ist rein automatisch.

**Betroffene Dateien und Datenmodell:**

| Datei | Änderung |
|---|---|
| `src/content/balance.ts` | `export: { share: 0.4, base: { ore: 1, metal: 5, crystals: 450 } }` (TODO balance) |
| `src/core/types.ts` | `ExportBalance`; `GameRules.export`; `GameState.stats.exported: { ore, metal, crystals, credits }` (Decimal) |
| `src/core/export.ts` (neu) | `exportPrice(state, rules, res)`, `exportOverflow(state, rules, amounts)` → `{ state, credits }` |
| `src/core/step.ts` | `capped()` und `intoStation()` geben den Rest zurück statt ihn zu verwerfen; Rest an `exportOverflow`. `metalShare` entfällt (Raffinerien pausieren nicht mehr) |
| `src/core/production.ts` | `Rates.export` (geschätzte Export-Rate für das HUD) |
| `src/core/offline.ts` | `OfflineReport.exportCredits` |
| `src/core/stations.ts` | `storageFull` bleibt als Anzeige, die Drohnen pausieren nicht mehr |
| `src/ui/App.tsx`, `StationWindow.tsx` | Popup-Zeile, Lager-Hinweis, HUD-Tooltip (nur Anzeige) |
| `src/content/i18n/de.ts` | neue Keys `offline.export`, `storage.fullExport`, `rate.export` |
| `serialize.ts`, `migrations.ts` | v18: `stats.exported` mit Nullen |
| `tests/fixtures/saves/v17.json` | Fixture |

**Tests:**
- Voller Laderaum: 60 s mit 100 Erz/s Überschuss → +6.000 × 0,4 Credits, Erz bleibt auf der Grenze.
- Volle Station ohne Schiff: Drohnen fördern weiter, Credits steigen um Menge × Preis, Container bleiben voll.
- Raum frei: kein Export.
- Invariante: `exportPrice < Handelspreis` für jede Ressource und jeden Ort (Test über alle Felder).
- Chunk-Invarianz: ein 8-h-Schritt ergibt dieselben Credits wie 480 Schritte à 1 min (±0,1 %).
- Offline-Korridor (6.4 Nr. 3): Wert nach 8 h offline ≥ 80 % des Online-Werts.
- Claude-Boost: +25 % Boost → Export-Credits/h +25 % bei vollem Lager.
- Altes Save mit Erz über der Grenze (aus Zeiten vor dem Frachtraum): Bestand wird nicht exportiert, nur neue Förderung.
- Migration v17 → v18 mit Fixture.

**Edge Cases:**
- Schiff fliegt: Schiffsdrohnen sind eingezogen, kein Export vom Schiff. Stationen exportieren weiter.
- Energiemangel: Raffinerien laufen gedrosselt, der Export rechnet mit der tatsächlichen Menge.
- Handelsstation verkauft aus dem Laderaum, bevor exportiert wird. Der Laderaum ist also nie „voll mit Export“, sondern Export nimmt nur den Rest.
- Börse und Aufträge brauchen weiterhin Ware im Laderaum. Export nimmt nur, was über der Grenze ist, also bleibt immer genug für Aufträge.
- Sehr große Zahlen: `stats.exported` als `Decimal`.
- Spieler will keinen Export (selten): kein Schalter in v1. Siehe offene Fragen.

### 7.3 Sprungtor v1 (R3, M5)

**Ziel und Spielerlebnis:** Ab etwa Stunde 1,5 gibt es ein sichtbares großes Ziel: das Sprungtor am Access Point. Man liefert Bauteile in beliebig vielen kleinen Fuhren (jede Lieferung eine Aktion < 30 s, Fortschritt geht nie verloren). Ist das Tor fertig, kann man springen, wann man will. Ein Dialog zeigt, was man mitnimmt (Sternenstaub, Boni, Statistiken, Claude-Daten) und was bleibt (Station und Schiff gehören jetzt Aurex). Der zweite Durchlauf startet mit spürbarem Bonus und ist deutlich schneller.

**Regeln:**
1. **Bauplan:** Neuer Knoten `jumpGate` (Stufe 9, Voraussetzung `stationBuild2` und `planetLanding`, Kosten 25.000 Cr, Sonde 240 s).
2. **Bau:** 5 Segmente am Access Point. Das Schiff muss dort parken. Jedes Segment hat einen Bedarf. Lieferungen nehmen aus dem Laderaum, so viel da ist (Teilmengen erlaubt), und werden gespeichert. Segmente werden der Reihe nach gefüllt.

   | Segment | Metall | Kristalle | Credits |
   |---|---|---|---|
   | 1 Fundament | 10.000 | – | 5.000 |
   | 2 Ringsegment | 25.000 | 25 | – |
   | 3 Ringsegment | 50.000 | – | 25.000 |
   | 4 Feldspulen | 100.000 | 100 | – |
   | 5 Kalibrierung | 200.000 | 200 | 50.000 |

   Summe ~385.000 Metall: bei ~65 Metall/s und Lieferfahrten etwa 1,5–2 h nach dem Produktionsplateau, also Tor fertig nach ~2,5–3,5 h (Ziel 2–4 h). TODO balance, im Flow-Test absichern.
3. **Sprung:** Nur wenn alle Segmente voll sind. Bestätigungsdialog (großes Fenster mit X). Kein Zeitfenster, das Tor bleibt offen, bis man springt.
4. **Sternenstaub** (`src/core/prestige.ts`):
   ```
   runValue(state)  = stats.run.credits + 5 × stats.run.metal + 450 × stats.run.crystals + stats.exported.credits
   stardustFor(v)   = floor(25 + 10 × sqrt(v / 100_000))
   stardustBonus(m) = 1 + 0.02 × m.stardust        // additiv, auf die globale Produktion
   ```
5. **Was bleibt:** `meta = { stardust, jumps, systems: [{ seed, name, value, stardust, at }] }`, Claude-State (Coding-Stats), Einstellungen, Schwierigkeit. **Was neu beginnt:** alles andere, über `newGame(now, startingOre + perk, neuerSeed, null, difficulty)` plus `meta`.
6. **Meilenstein-Boni nach Sternenstaub gesamt** (keine Ausgabe-Entscheidung in v1):
   - 50: Start mit Drohnen-Bauplan und 2 Drohnen.
   - 100: Sonden-Flugzeit −50 %.
   - 200: Start mit Bauplänen der Stufen 1–3.
   - 400: Erste Raumstation kommt mit 10 Drohnen.
7. **Neues System:** v1 mit neuem Seed (aus altem Seed und Sprungzahl abgeleitet, also reproduzierbar). Modifikatoren erst mit R20.
8. **Autosave:** sofort nach dem Sprung (CLAUDE.md), vorher ein Extra-Backup `pre-jump`.

**Betroffene Dateien und Datenmodell:**

| Datei | Änderung |
|---|---|
| `src/content/tech.ts` | Knoten `jumpGate` |
| `src/content/gate.ts` (neu) | Segmente als Daten |
| `src/content/balance.ts` | `prestige: { base: 25, perSqrt: 10, divisor: 100_000, bonusPer: 0.02, perks: [...] }` |
| `src/core/types.ts` | `GameState.gate: { delivered: Record<ResourceId, number>[] } \| null`, `GameState.meta: MetaState`, `stats.run: { credits, metal, crystals }`, `TechUnlock { kind: "gate" }` |
| `src/core/gate.ts` (neu) | `gateProgress`, `canDeliver`, `deliver(state, rules)`, `gateComplete` |
| `src/core/prestige.ts` (neu) | `runValue`, `stardustFor`, `stardustBonus`, `jump(state, rules, now)` |
| `src/core/production.ts` | `productionMultiplier` × `stardustBonus` |
| `src/core/step.ts` | `stats.run.credits` zählt positive Credit-Gewinne mit |
| `src/core/story.ts` | Trigger `gate` (Segmente) und `jumps` |
| `src/ui/GatePanel.tsx` (neu) | Fortschritt, „Liefern“-Button, Sprungdialog (nur Anzeige und Aktionen) |
| `src/ui/map/SolarSystemMap.ts` | Torbaustelle am Access Point, wächst mit Segmenten (Gameplay sichtbar machen) |
| `src/ui/store.ts` | Aktionen `deliverGate`, `jumpGate` (mit `persist()` direkt danach) |
| `src-tauri/src/save.rs` | Extra-Backup `pre-jump` (oder im TS-Teil über `SaveStore`) |
| `serialize.ts`, `migrations.ts` | v19: `gate: null`, `meta: { stardust: 0, jumps: 0, systems: [] }`, `stats.run` aus `producedMetal` vorbelegen |
| `src/content/i18n/de.ts`, `story.ts` | Texte für Tor, Sprung, Bonus-Meilensteine |

**Tests:**
- `prestige.test.ts`: `stardustFor(0) = 25`; monoton; `stardustFor(4v) − 25 ≈ 2 × (stardustFor(v) − 25)`; Bonus additiv.
- Lieferung nimmt Teilmengen, füllt Segmente der Reihe nach, verliert nie etwas (Summe vorher = Summe nachher + geliefert).
- Sprung nur bei vollem Tor; Zustand danach = `newGame` + `meta` + Claude + Einstellungen; Sternenstaub korrekt addiert; `jumps + 1`.
- Meilenstein-Boni greifen beim Start des neuen Systems.
- Neuer Seed ist reproduzierbar (gleicher alter Seed + gleiche Sprungzahl → gleiches System).
- Serialisierung Round-Trip mit `gate` und `meta`; Migration v18 → v19 mit Fixture.
- Flow-Test: Bot erreicht `gateComplete` in 2–4 h (60-s-Takt) und das zweite Tor in ≤ 60 % der Zeit.

**Edge Cases:**
- Sprung während eine Sonde fliegt, eine Vermessung läuft oder das Schiff fliegt: alles verfällt mit dem alten System. Das ist kein Verlust durch Abwesenheit, weil der Spieler aktiv springt. Der Dialog nennt es trotzdem („Die Sonde unterwegs kehrt nicht zurück“).
- Ein Händler wartet in der Inbox: Er wandert ins neue System mit (Inbox gehört zu `meta`, sobald es R8 gibt).
- Heute verdiente Rechenkerne und Tagesboost bleiben erhalten (Claude-State wird übernommen).
- Spieler springt nie: kein Nachteil, das Tor bleibt fertig, Sternenstaub wird erst beim Sprung berechnet (Wert steigt weiter).
- Offline-Popup beim Laden nach dem Sprung: bezieht sich auf das neue System.
- Mehrere Slots: `meta` gehört zum Slot, nicht global.
- Absturz während des Sprungs: Erst schreiben, dann State im Store ersetzen. Das `pre-jump`-Backup erlaubt die Wiederherstellung.

---

## 8. „Später“-Liste

Vorerst niedrige Priorität. Ausnahmen, die Gameplay sichtbar machen, stehen in Abschnitt 3: Torbaustelle auf der Karte (R3), Export-Hinweis am Lager (R2), Zielleiste (R4).

**Figuren (Julian, 2026-12-27: im Hinterkopf behalten)**
- Es soll später mehr Personen geben: Reisende, Händler und Ähnliches, die als Besucher, Events oder Auftraggeber auftauchen.
- Ideen aus den gestrichenen M11-Achievements: ein **Gießer** (Handwerker, der mit Legierung kommt, falls es sie gibt) und ein **Börsenspekulant** (Händler mit schwankenden Angeboten, ohne dass man auf Kurse warten muss). „Hook gesetzt“ bleibt ohne Figur.
- Vorhandene Ansätze dafür: reisender Händler, Helion-Besucher, Kristallsammler und Erzaufkäufer im Eingang.

**Optik und 3D**
- Miner-Modell weiter verfeinern (Julian war mit v2 noch nicht ganz zufrieden).
- Innenräume von Raumstation und Handelsstation passend zu den neuen Außenmodellen.
- Besucherschiffe, die sichtbar an Stationen andocken (offener Punkt aus Runde 8).
- Schiffsfarben per Forschung (Julian, Runde 9).
- Animationen für Sondenstart, Torsprung und Expeditionsabflug.
- Visuelle Stationsansicht mit PixiJS (CLAUDE.md „Danach“).
- Weitere Effekte (Bloom, Atmosphären, Staub) und Texturen.
- Eigene Modelle für Expeditionsziele (Komet, Wrack, Relais).

**Technik ohne akuten Bedarf** (CLAUDE.md: erst messen, dann umbauen)
- Core in einen Web Worker (erst wenn Offline-Berechnung > 200 ms).
- SQLite für Statistik-Historie (erst wenn die Tagesbuckets im JSON stören).
- Rust/WASM für heiße Pfade.
- Cloud-Sync und mehr als 3 Slots.
- Englische Übersetzung (Keys sind schon vorbereitet).

**Ideen ohne klaren Nutzen fürs Spiel (bewusst geparkt)**
- Helion-Spionage als eigene Mechanik (z. B. Gegenspionage). Gefahr von Strafen, passt schlecht zu Regel 1. Besser nur als Story.
- Planeten-Atmosphären und Wetter mit Spielwirkung.
- Frei platzierbare Module im 3D-Raum.
- Sound und Musik (Regel 5). Wenn überhaupt, nur optional und standardmäßig aus.
- Mehrere eigene Schiffe mit Flottensteuerung. Zu viel Mikromanagement für 30-s-Pausen. Ein Expeditionsschiff (R9) reicht.
- Börsen-Charts mit Verlauf. Nett, aber verführt zu Timing-Spiel (Regel 2).

---

## Offene Fragen an Julian

> **Alle beantwortet am 2026-12-19.** Antworten in Abschnitt 0.1 und in `docs/roadmap-antworten.md` (Abschnitt C). Kurz: 1 A + TALLY · 2 ja · 3 Export 40 %, kein Schalter · 4 beides, Bonus nach Gesamt-Sternenstaub · 5 plus Module, Farben, Optik · 6 beides · 7 nur Verteiler umbauen, Dienste bleiben · 8 eigenes Expeditionsschiff · 9 Forschungswährung · 10 Baum bleibt, kein Labor · 11 60 fps, kein festes Budget, 3D pausiert · 12 pro Sprung neu.

**Neue offene Punkte (Plan 0.3):** Sondenflugzeiten ab Stufe 5 verlängern, damit Rechenkerne spürbar wirken? Komplexe Container mit 24 Plätzen = 4,5 h in Ordnung?

1. **Story:** Welche Variante soll es werden: A „Das Echo“ (geheimnisvoll), B „Schicht im Gürtel“ (Arbeiter-Alltag) oder C „Formular 7B“ (humorvoll)? Meine Empfehlung: A mit dem trockenen Bordcomputer aus C.
2. **Reihenfolge:** Darf das Sprungtor (M5) vor den Expeditionen (M4) kommen? Ich empfehle das, weil dem Spiel heute vor allem ein Ziel und ein Ende fehlen. CLAUDE.md sieht M4 vor M5 vor.
3. **Export:** Ist ein automatischer Überlauf-Export zu 40 % des Grundpreises in Ordnung? Oder soll Überschuss stattdessen in ein unbegrenztes, aber langsam abholbares Lager gehen? Soll es einen Schalter zum Abschalten geben?
4. **Sternenstaub:** Boni nach Schwellen (einfach, keine Entscheidung) oder ein Laden, in dem man Sternenstaub ausgibt (mehr Entscheidungen, aber Ausgeben senkt den Produktionsbonus)?
5. **Was überlebt einen Sprung?** Mein Vorschlag: Sternenstaub, Statistiken, Claude-Daten, Einstellungen. Sollen auch Schiffsmodule oder Schiffsfarben mitkommen?
6. **Wachstum nach dem Plateau:** Drohnen-Generationen (Mk II/III pro Slot, mein Vorschlag) oder einfach mehr Slots und höhere Slotgrenzen?
7. **Streichliste:** Darf ich Lagermiete streichen, die Besucher-Dienste auf einen Gebührenschalter reduzieren und den Energieverteiler umbauen (Bonus pro Einheit statt pro Slot)?
8. **Expeditionen:** Mit dem Hauptschiff (dann ruht dessen Abbau) oder mit einem eigenen Expeditionsschiff aus dem Forschungsbaum?
9. **Kristalle:** Weiter hauptsächlich Verkaufsware für 400–450 Cr oder hauptsächlich Forschungswährung mit niedrigerem Verkaufspreis?
10. **Forschung:** Soll der heutige Bauplan-Baum bleiben und ein Labor mit Prozent-Forschung dazukommen (mein Vorschlag), oder soll beides ein gemeinsamer Baum werden?
11. **Leistung:** Soll der Standard wieder auf 30 fps gehen (CLAUDE.md sagt 15)? Ist die 3D-Ansicht mit ~68 % eines Kerns für dich in Ordnung, oder soll sie stärker drosseln, wenn sich nichts bewegt?
12. **Schwierigkeit und Prestige:** Bleibt die Schwierigkeit über Sprünge gleich, oder wählt man sie pro System neu?
