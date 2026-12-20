# Spike M2: Claude-Code-Transcripts auf Julians PC (2026-12-12)

## Speicherort
- `%USERPROFILE%\.claude\projects\<slug>\<sessionId>.jsonl`; slug = cwd mit `-` statt `:\` und `\`.
- Auch die Code-Sessions der Claude-Desktop-App schreiben dorthin (`entrypoint: "claude-desktop"`).
  Die App legt unter `%LOCALAPPDATA%\Claude-Data\…\claude-code-sessions\…\local_<uuid>.json` nur Metadaten ab; deren `cliSessionId` = JSONL-Dateiname.
- Alte Transcripts werden nach ca. 30 Tagen gelöscht (`cleanupPeriodDays`). Das Spiel muss Statistiken selbst speichern.

## Format (version "2.1.345")
- Relevante Zeilen: `type: "assistant"` und `type: "user"`. Alle anderen Typen ignorieren
  (attachment, api-request*, data-flow-*, last-prompt, atis-latch, queue-operation, tools-used, file-history-snapshot, derived-from …).
  `api-request*`-Zeilen enthalten Prompt-/Code-Inhalte und dürfen nie gespeichert werden.
- assistant: **ein Content-Block pro Zeile**, alle Zeilen einer API-Antwort teilen `message.id` mit identischer `usage`.
  → Tokens genau **einmal pro message.id** zählen; Tool-Calls pro `tool_use.id`.
- usage: input_tokens (≈2), output_tokens (190–1057), cache_read_input_tokens (40k–89k), cache_creation_input_tokens (0,4k–40k),
  output_tokens_details.thinking_tokens, cache_creation.ephemeral_{1h,5m}_input_tokens, server_tool_use.{web_search,web_fetch}_requests.
- tool_use: `{type, id, name, input, caller}`; MCP-Tools heißen `mcp__<server>__<tool>`.
- user: `message.content` ist String (Prompt) oder Array aus `tool_result`.
- „Wartet“-Heuristik: letzte assistant-Zeile mit `stop_reason: "end_turn"` und danach Ruhe.

## Toolchain auf dem PC
node 24 ✓, git ✓, WebView2 ✓, corepack ✓ (pnpm via `corepack enable pnpm`).
Fehlt: Rust (rustup) und MSVC Build Tools („Desktop development with C++“).

## settings.json
Existiert, Keys: enabledPlugins, extraKnownMarketplaces, effortLevel, tui, theme. Noch keine `hooks`.

## Fixture
`transcript-sample.jsonl`: gekürzte, anonymisierte Echtzeilen (IDs gehasht, Inhalte ersetzt). Noch ohne `end_turn`-Zeile.
