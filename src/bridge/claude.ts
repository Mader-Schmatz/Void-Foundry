import { invoke } from "@tauri-apps/api/core";
import type { ActivityEvent } from "../core/activity";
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
  | { kind: "toolUse"; sessionId: string; toolUseId: string; name: string; timestamp: number }
  | ActivityEvent;

/** Local calendar day of a timestamp, e.g. "2026-12-12". */
export function localDay(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export interface DrainedEvents {
  /** Usage and tool calls: earn Rechenkerne. */
  earning: ClaudeEvent[];
  /** Transcript lines and hook calls: drive the status bar. */
  activity: ActivityEvent[];
}

/** Takes all events the watcher and the hook inbox collected since the last call. Empty outside Tauri. */
export async function drainClaudeEvents(): Promise<DrainedEvents> {
  const result: DrainedEvents = { earning: [], activity: [] };
  if (!isTauri()) return result;
  for (const e of await invoke<RawEvent[]>("drain_claude_events")) {
    if (e.kind === "usage" || e.kind === "toolUse") result.earning.push({ ...e, day: localDay(e.timestamp) });
    else result.activity.push(e);
  }
  return result;
}

export interface HookStatus {
  installed: boolean;
  settingsPath: string;
}

export const hookStatus = (): Promise<HookStatus> => invoke<HookStatus>("hook_status");
export const installHooks = (): Promise<HookStatus> => invoke<HookStatus>("install_hooks");
export const removeHooks = (): Promise<HookStatus> => invoke<HookStatus>("remove_hooks");

/** Windows toast; asks for permission once. Silently does nothing outside Tauri. */
export async function notify(title: string, body: string): Promise<void> {
  if (!isTauri()) return;
  const n = await import("@tauri-apps/plugin-notification");
  let granted = await n.isPermissionGranted();
  if (!granted) granted = (await n.requestPermission()) === "granted";
  if (granted) n.sendNotification({ title, body });
}

export async function windowFocused(): Promise<boolean> {
  if (!isTauri()) return document.hasFocus();
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  return getCurrentWindow().isFocused();
}
