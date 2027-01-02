# Void Foundry

Ein ruhiges Idle-Spiel im Weltraum für die Wartephasen beim Arbeiten mit Claude Code. Spezifikation: [CLAUDE.md](CLAUDE.md), Stand: [docs/progress.md](docs/progress.md).

```powershell
corepack enable pnpm
pnpm install
pnpm tauri dev   # App starten (braucht Rust + MSVC Build Tools)
pnpm dev         # nur UI im Browser, Spielstand im localStorage
pnpm test
pnpm lint
```
