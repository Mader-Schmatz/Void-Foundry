# Fortschritt

Reihenfolge laut Absprache (2026-12-12): Fokus auf die Claude-Integration (M2), dafür nur ein schlankes M0 + Mini-Core vorab.

| Schritt | Stand |
|---|---|
| 1. Spike Transcripts (M2-Teil) | ✓ Ergebnisse in `docs/transcript-format.md`, Fixture in `tests/fixtures/transcript-sample.jsonl` |
| 2. Gerüst (M0) + Mini-Core | ✓ Tauri 2 + React + Vite + Vitest, Save/Load mit Version, Migrationen, atomarem Schreiben und 3 Backups, Fenster-State, 1 Generator, Offline-Fortschritt mit Popup |
| 3. Transcript-Watcher + Rechenkerne | offen |
| 4. Statusleiste + Hook-Setup | offen |

## Offene Punkte
- Lokaler Start unter Windows noch nicht getestet: Rust (rustup) und MSVC Build Tools fehlen auf dem PC.
- `productionMultiplier` in `src/core/production.ts` ist der Anknüpfungspunkt für den Rechenkern-Boost (Schritt 3).
- Fixture enthält noch keine `end_turn`-Zeile (für die „wartet“-Heuristik in Schritt 4 nachziehen).
