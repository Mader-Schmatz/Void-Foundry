# Void Foundry – Analyse und Roadmap

> **Status:** Abschnitt 1 fertig, als Nächstes Abschnitt 2 (Spielfluss-Analyse).
> Stand des Codes: Branch `claude/project-thread-nuz7pl`, Commit `f3cc8e6` (Save v16), 18 Testdateien mit 158 grünen Tests, `tsc` und ESLint sauber (geprüft am 2026-12-13).
> Diese Datei enthält nur Analyse und Planung. Es wurde kein Spielcode geändert.

---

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
