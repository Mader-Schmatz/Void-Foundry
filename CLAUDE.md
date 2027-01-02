# CLAUDE.md – Void Foundry (Backseat Idle Game)

> Arbeitstitel „Void Foundry“, darf umbenannt werden.
> Ein Idle/Incremental-Spiel im Weltraum, gedacht für die Wartephasen beim Vibe-Coding mit Claude Code.
> Es läuft als Desktop-App auf dem Zweitmonitor unter Windows 11.

## 1. Vision und harte Design-Regeln

Der Spieler baut eine Bergbau- und Forschungsstation im Asteroidengürtel aus. Daraus wird eine Flotte und später ein ganzes Sonnensystem.
Das Spiel läuft immer weiter, und zwischen zwei Prompts trifft man ein paar sinnvolle Entscheidungen.

Diese Regeln sind nicht verhandelbar:
1. **Es gibt keinen Verlust durch Abwesenheit.** Nichts darf scheitern, ablaufen oder verfallen, weil der Spieler wegtabbt. Abwesenheit wird immer belohnt (Offline-Fortschritt). Einzige Ausnahme: **Angebote dürfen ablaufen, angenommene Aufträge nie.** Ein neues Angebot hat eine großzügige Annahmefrist; was der Spieler angenommen hat, bleibt, bis er es erfüllt oder selbst (gegen Kosten) abbricht.
2. **Das Spiel kommt ohne Echtzeit-Skill aus.** Es gibt keine Reaktionstests und keine Timer, die eine Aktion erzwingen.
3. **Jede Interaktion dauert höchstens 30–60 Sekunden.** Jede Entscheidung muss in eine Claude-Code-Wartephase passen.
4. **Claude-Aktivität ist ein Booster und keine Pflicht.** Das Spiel muss ohne Claude Code voll spielbar sein. Es darf **keinen Anreiz geben, Tokens zu verschwenden** (siehe Balancing in Abschnitt 4).
5. **Das Spiel bleibt ruhig.** Es gibt keine blinkenden Effekte oder Sounds, die vom Coden ablenken. Benachrichtigungen kommen nur, wenn sie für den Spieler nützlich sind.

## 2. Spielsysteme (Zielbild)

### Core Loop
- **Ressourcen:** Erz → Metall (Raffinerie), Energie (Solar/Reaktor), Kristalle (selten, für Forschung) und **Rechenkerne** (nur aus Claude-Code-Aktivität, siehe Abschnitt 4).
- **Generatoren:** Minen-Drohnen, Raffinerien, Solarpaneele usw. Die Kosten wachsen exponentiell (`base * growth^owned`), die Produktion linear mit Multiplikatoren.
- **Upgrades:** Multiplikatoren, Automatisierung (Auto-Kauf) und Effizienz.

### Forschung (Tech-Tree)
- Die Forschung ist der Bauplan-Baum in `src/content/tech.ts`: Abhängigkeiten, Kosten, Freischaltungen. Eine Sonde fliegt die Ware zum Aurex Access Point und bringt den Bauplan zurück (eine Sonde zur Zeit, läuft offline weiter).
- Höhere Knoten kosten zusätzlich Kristalle.
- Rechenkerne verkürzen die Flugzeit der Sonde, höchstens um 50 %. Jeder Knoten ist auch ohne Kerne erreichbar. Kerne aus Aufträgen zählen nur hierfür, nie für den Tagesboost.
- Ein eigenes Labor mit Prozent-Forschung gibt es vorerst nicht (Entscheidung vom 2026-12-19).

### Expeditionen und Events
- Ein eigenes Expeditionsschiff (über Forschung freigeschaltet) fliegt zeitbasierte Missionen (5 min bis 8 h); das Hauptschiff baut währenddessen weiter ab. Das Ergebnis wird beim nächsten Öffnen eingesammelt, und es gibt **kein Ablaufdatum**.
- Events (Meteoritenschauer, Händler, Anomalien) sind optional und lösen nie eine Strafe aus. Angebote haben eine großzügige Annahmefrist; angenommene Aufträge laufen nie ab, können aber gegen Kosten abgebrochen werden. Höchstens 5 Aufträge gleichzeitig.
- Zufall muss **seeded und reproduzierbar** sein. Der RNG-State liegt im Savegame, damit Save-Scumming nicht trivial ist und Tests deterministisch laufen.

### Prestige
- „Sprungtor“: Man setzt die Station zurück und erhält dafür **Sternenstaub** (permanente Währung).
- Sternenstaub schaltet permanente Boni und neue Sonnensysteme frei. Jedes System bekommt Modifikatoren für Abwechslung.
- Produktionsbonus und Schwellen-Boni richten sich nach dem **insgesamt verdienten** Sternenstaub. Ein Laden zieht nur vom aktuellen Guthaben ab, Ausgeben senkt den Bonus also nie.
- Einen Sprung überleben: Sternenstaub, Statistiken, Claude-Daten, Einstellungen, eingebaute Schiffsmodule, Schiffsfarben und Optik. Zielsystem und Schwierigkeit wählt man bei jedem Sprung neu.
- Die Formel steht zentral in `src/core/prestige.ts` und ist getestet. Ein erster Prestige-Reset ist nach ca. 2–4 h aktiver Spielzeit das Ziel.

### Achievements und Statistiken
- Spiel-Stats: produzierte Ressourcen, Prestiges, Expeditionen.
- **Coding-Stats aus Claude Code:** Tokens (nach Typ getrennt), Tool-Calls, Sessions und Wartezeiten. Die Ansicht zeigt Tag, Woche und Gesamt.
- Achievements werden datengetrieben definiert und geben kleine permanente Boni.

## 3. Tech-Stack und Architektur

### Stack
| Schicht | Wahl | Grund |
|---|---|---|
| Desktop-Shell | **Tauri 2** | Klein und RAM-sparsam neben Claude Code. Das Rust-Backend übernimmt File-Watching und System-Notifications. |
| Frontend | **TypeScript + React + Vite** | Für UI-lastige Idle-Spiele ideal. Claude Code beherrscht den Stack sehr gut. |
| State/UI-Bindung | **Zustand** | Er spiegelt den Snapshot der Engine nur. Die Wahrheit liegt im Core. |
| Große Zahlen | **break_eternity.js** (`Decimal`) | Idle-Zahlen sprengen `number` schnell. |
| Tests | **Vitest** | Für Core-Logik und Balancing-Formeln. |
| Package Manager | **pnpm** | |

### Schichten (strikt einhalten)
```
src/core/      Reine Spiel-Simulation in TypeScript. KEIN DOM, KEIN React, KEIN Tauri-Import.
               Deterministisch: step(state, dtMs, rng) -> state. Vollständig unit-testbar.
src/content/   Datendefinitionen: Generatoren, Upgrades, Research, Achievements, Events, Systeme.
               Neue Inhalte kommen hierher, nicht als Sonderfall in die Logik.
src/bridge/    Einzige Stelle mit Tauri-IPC (invoke/listen). Typisierte Wrapper.
src/ui/        React-Komponenten. Lesen den Snapshot, senden Actions an den Core.
src-tauri/     Rust: Transcript-Watcher, Hook-Event-Inbox, Save-IO, Notifications, Fenster-State.
tests/         Vitest für core/ und content/ (z. B. "kein Research ist unerreichbar").
```

### Ausbaupfad (der nächste sinnvolle Schritt, wenn das Spiel wächst)
Die Architektur ist so gebaut, dass jeder Schritt **isoliert** passiert, ohne Rewrite:
- **Visuelle Stationsansicht oder Animationen** → **PixiJS**-Canvas als zusätzliche Komponente in `src/ui/`. Der Core bleibt unverändert.
- **Tick über ~4 ms oder Offline-Berechnung über ~200 ms** → Core in einen **Web Worker** verschieben. Das ist möglich, weil der Core rein ist.
- **Die Simulation wird richtig schwer** → nur die heißen Pfade nach Rust/WASM portieren, mit der gleichen `step`-Schnittstelle.
- **Die Statistik-Historie wird groß** → `tauri-plugin-sql` (SQLite) statt JSON für Stats. Das Savegame bleibt JSON.
- **Mehrere Saves oder Cloud-Sync** → Save-IO hinter das Interface `SaveStore` legen, das von Anfang an existiert.

Vor jedem dieser Schritte gilt: Erst messen, dann umbauen. Kein Schritt kommt auf Vorrat.

## 4. Claude-Code-Integration

### Datenquelle 1: Transcripts (primär, ohne Konfiguration)
- Claude Code schreibt Session-Transcripts als JSONL nach `%USERPROFILE%\.claude\projects\<projekt>\<session>.jsonl`.
- Der Rust-Watcher (`notify` crate) liest **inkrementell ab einem gespeicherten Byte-Offset pro Datei**.
- Assistant-Einträge enthalten `message.usage` (`input_tokens`, `output_tokens`, `cache_read_input_tokens`, `cache_creation_input_tokens`). Tool-Calls sind `tool_use`-Blöcke in `message.content`.
- **Das Format ist nicht offiziell spezifiziert und kann sich ändern.** Der Parser muss deshalb defensiv sein: unbekannte Felder ignorieren, kaputte oder halbe Zeilen überspringen (eine Datei kann mitten im Schreiben gelesen werden) und ein **Adapter-Interface** mit Versionserkennung vorsehen. Fehler werden geloggt und dürfen das Spiel nie crashen.
- **Deduplizieren** nach Message-ID, weil dieselbe Message mehrfach geloggt sein kann.
- **Meilenstein-Spike (M2):** Erst prüfen, ob die Claude-Desktop-App auf diesem Rechner dort schreibt und welche Struktur die Dateien haben. Den Pfad konfigurierbar machen und echte Beispielzeilen als Test-Fixtures nach `tests/fixtures/` legen (anonymisiert).

### Datenquelle 2: Hooks (für „Claude wartet auf dich“)
- `Notification`- und `Stop`-Hooks in `%USERPROFILE%\.claude\settings.json` hängen eine JSON-Zeile an `%USERPROFILE%\.void-foundry\inbox.jsonl` an. Ein kleines Skript oder Binary liegt unter `tools/hook-writer`.
- Das Spiel bietet einen „Hook einrichten“-Button. Er **mergt** die Einträge in die bestehende `settings.json` (vorher Backup, nie überschreiben) und kann sie wieder entfernen.
- **Fallback ohne Hooks:** eine Heuristik aus dem Transcript. Wenn der letzte Eintrag eine Assistant-Antwort ohne offenen `tool_use` ist und danach X Sekunden Ruhe herrscht, gilt der Status als „wartet“.
- Anzeige im Spiel: eine dezente Statusleiste („Claude arbeitet…“ / „Claude wartet auf dich“) und optional ein Windows-Toast (`tauri-plugin-notification`), der einstellbar ist und standardmäßig **aus** ist.

### Balancing: Tokens → Rechenkerne
- Output-Tokens zählen am meisten. Input zählt gering, Cache-Reads fast gar nicht, weil sie riesige Zahlen liefern und sonst alles dominieren würden.
- **Logarithmische Umrechnung und ein Tages-Softcap**, z. B. `kerne = k * log10(1 + gewichteteTokens)` pro Session. Ab dem Softcap gibt es stark abnehmende Erträge.
- Tool-Calls geben einen kleinen Flat-Bonus („Drohnen-Einsatz“), ebenfalls gecappt.
- Ziel: Normales Arbeiten mit Claude bringt einen spürbaren Boost von etwa +20–40 % Fortschritt. Doppelt so viele Tokens bringen **nicht** doppelt so viel.
- Alle Gewichte stehen in `src/content/balance.ts` und sind in Vitest abgedeckt.

## 5. Technische Pflichtregeln (Fehlerquellen)

- **Zeit kommt immer aus Timestamps, nie aus gezählten Ticks.** WebView-Timer werden gedrosselt, wenn das Fenster minimiert oder verdeckt ist. Jeder Step bekommt den echten `dtMs` aus `Date.now()`-Differenzen.
- **Offline-Fortschritt:** Beim Start wird `now - lastSave` berechnet und analytisch oder in groben Chunks simuliert. Die Obergrenze liegt anfangs bei 24 h und lässt sich per Forschung erhöhen. Danach erscheint ein Popup „Während du weg warst…“.
- **Uhr-Manipulation und Zeitsprünge:** Negative `dt` werden auf 0 geklemmt. Unplausibel große Sprünge werden auf das Offline-Cap begrenzt.
- **Savegame:**
  - JSON mit `version`-Feld. **Jede Formatänderung braucht eine Migration** in `src/core/save/migrations.ts` und einen Test mit dem alten Save als Fixture.
  - Die Datei liegt im Tauri-AppData-Verzeichnis. Autosave alle 30 s, beim Schließen und nach Prestige.
  - Geschrieben wird **atomar** (erst in eine Temp-Datei, dann umbenennen) mit 3 rotierenden Backups. Ist ein Save korrupt, wird automatisch das letzte gültige Backup geladen.
  - `Decimal`-Werte werden als String serialisiert.
- **Fenster:** Position und Größe für den Zweitmonitor werden gespeichert. Ist der Monitor beim Start nicht vorhanden, wird das Fenster auf den Primärmonitor zurückgesetzt (`tauri-plugin-window-state` plus Prüfung).
- **Performance:** Die UI rendert höchstens 10 Mal pro Sekunde. Die Simulation darf öfter laufen, React aber nicht bei jedem Tick neu rendern. Zahlen werden formatiert ausgegeben (1.23e45 bzw. 1,23 Qa, einstellbar).
- **Ressourcen-Budget:** Das Spiel darf so viel RAM und CPU nutzen, wie es für flüssiges Spielen ohne Lags braucht (Julian, 2026-12-19; die alte Grenze von ~450 MB gilt nicht mehr). Standard 60 fps. Ohne Fokus und minimiert drosselt das Spiel stark, die 3D-Ansicht rendert nicht, solange sich nichts bewegt. Die Simulation macht keine unnötige Arbeit im heißen Pfad. Das Spiel darf Claude Code nicht ausbremsen.

## 6. Konventionen

- Code, Bezeichner und Kommentare sind **englisch**. **UI-Texte sind deutsch** und liegen in `src/content/i18n/de.ts` (Keys statt Hardcoding, damit Englisch später leicht dazukommt).
- TypeScript `strict`, kein `any` ohne Begründung im Kommentar.
- Neue Spielinhalte (Generator, Research, Achievement) gehören **nur** nach `src/content/`. Muss dafür die Core-Logik angefasst werden, fehlt dem Core eine generische Mechanik, und genau die wird ergänzt.
- Jede Balancing-Formel und jede Migration hat einen Test.
- Commits sind klein und thematisch, Commit-Messages englisch (Conventional Commits).

## 7. Befehle

```powershell
pnpm install          # Abhängigkeiten
pnpm tauri dev        # App im Dev-Modus starten
pnpm test             # Vitest (core + content)
pnpm lint             # ESLint + tsc --noEmit
pnpm tauri build      # Release-Build (.msi / .exe)
```
Voraussetzungen unter Windows 11: Rust (rustup, MSVC-Toolchain), Visual Studio Build Tools („Desktop development with C++“), Node 20+ und pnpm. WebView2 ist auf Windows 11 vorinstalliert.

## 8. Meilensteine

Die Reihenfolge ist einzuhalten. Ein Meilenstein ist erst fertig, wenn Tests und Lint grün sind und das Spiel startet. M0–M5 sind umgesetzt (Sprungtor in Roadmap-Paket M8, Expeditionen und Events in M10, Statistiken und Achievements (M6) in M11); wie es weitergeht, steht in `docs/roadmap.md` (Pakete M7–M11, Abschnitt 0). **Prestige (M5) kommt vor Expeditionen (M4)** (Julian, 2026-12-19).

- **M0 – Gerüst:** Tauri + React + Vite + Vitest aufsetzen, Ordnerstruktur aus Abschnitt 3 anlegen, ein leeres Fenster mit Fenster-State, Save/Load samt Versionierung und Backups.
- **M1 – Core Loop:** Erz, Metall und Energie, 4–5 Generatoren, erste Upgrades, Offline-Fortschritt mit Popup, Zahlenformatierung.
- **M2 – Claude-Integration:** Spike zum Transcript-Pfad und -Format, Rust-Watcher, Rechenkerne mit Balancing, Statusleiste „arbeitet/wartet“, Hook-Setup-Button mit Fallback-Heuristik.
- **M3 – Forschung:** Datengetriebener Tech-Tree mit UI (Liste zuerst, Graph-Ansicht später) und einem Test, dass jeder Knoten erreichbar ist.
- **M5 – Prestige:** Sprungtor, Sternenstaub, permanente Boni, ein zweites Sonnensystem mit Modifikatoren. (kommt vor M4, siehe Roadmap-Paket M8)
- **M4 – Expeditionen und Events:** Expeditionsschiff, Missionen, seeded RNG, Event-Inbox ohne Strafen. (Roadmap-Paket M10)
- **M6 – Achievements und Statistiken:** Spiel- und Coding-Stats, Achievement-Boni.
- **Danach:** visuelle Stationsansicht mit PixiJS und weitere Ausbaustufen laut Abschnitt 3.

## 9. Arbeitsweise für Claude Code

- Vor größeren Features zuerst einen kurzen Plan zeigen: welche Dateien betroffen sind, welche Mechanik generisch wird und welche Tests dazukommen.
- Balancing-Werte nicht raten. Lieber eine Formel mit benannten Konstanten in `balance.ts` anlegen und als TODO markieren, wenn Tuning nötig ist.
- Den aktuellen Meilenstein-Stand in `docs/progress.md` pflegen, damit neue Sessions sofort wissen, wo es weitergeht.
