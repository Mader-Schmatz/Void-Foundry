import { invoke } from "@tauri-apps/api/core";
import type { ClaudeEvent } from "../core/claude";
import { isTauri } from "./tauri";

/** Event as the Rust transcript watcher reports it (see src-tauri/src/transcripts). */
type RawEvent =
  | {
      kind: "usage";
      sessionId: string;
      messageId: string;
      timestamp: number;
      inputTokens: number;
      outputTokens: number;
      cacheReadTokens: number;
      cacheCreationTokens: number;
      stopReason: string | null;
    }
  | { kind: "toolUse"; sessionId: string; toolUseId: string; name: string; timestamp: number };

/** Local calendar day of a timestamp, e.g. "2026-12-12". */
export function localDay(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Takes all events the watcher collected since the last call. Empty outside Tauri. */
export async function drainClaudeEvents(): Promise<ClaudeEvent[]> {
  if (!isTauri()) return [];
  const raw = await invoke<RawEvent[]>("drain_claude_events");
  return raw.map((e) => ({ ...e, day: localDay(e.timestamp) }));
}
