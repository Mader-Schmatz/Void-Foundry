import type { GameState, Settings, TextureQuality } from "./types";

/** Frame rate choices in the settings. Only rendering uses them; the simulation runs on real time. */
export const FPS_OPTIONS: readonly number[] = [30, 60, 120, 144];

export const DEFAULT_SETTINGS: Settings = { notifyWhenWaiting: false, maxFps: 60, throttleBackground: true, textureQuality: "medium", autoReserve: 0.5, animations: true };

/** Reserve choices for the Aurex automation. */
export const RESERVE_OPTIONS: readonly number[] = [0.25, 0.5, 0.75];

const QUALITIES: readonly TextureQuality[] = ["low", "medium", "high"];

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Reads settings key by key: a missing or invalid value falls back to its default
 * without touching the others (e.g. after an update).
 */
export function parseSettings(value: unknown): Settings {
  const v = isRecord(value) ? value : {};
  return {
    notifyWhenWaiting: typeof v.notifyWhenWaiting === "boolean" ? v.notifyWhenWaiting : DEFAULT_SETTINGS.notifyWhenWaiting,
    maxFps: typeof v.maxFps === "number" && FPS_OPTIONS.includes(v.maxFps) ? v.maxFps : DEFAULT_SETTINGS.maxFps,
    throttleBackground: typeof v.throttleBackground === "boolean" ? v.throttleBackground : DEFAULT_SETTINGS.throttleBackground,
    textureQuality: QUALITIES.includes(v.textureQuality as TextureQuality) ? (v.textureQuality as TextureQuality) : DEFAULT_SETTINGS.textureQuality,
    animations: typeof v.animations === "boolean" ? v.animations : DEFAULT_SETTINGS.animations,
    autoReserve: typeof v.autoReserve === "number" && RESERVE_OPTIONS.includes(v.autoReserve) ? v.autoReserve : DEFAULT_SETTINGS.autoReserve,
  };
}

export function serializeSettings(settings: Settings): string {
  return JSON.stringify({ version: 1, ...settings });
}

/** First candidate (main file, then backups) that is a JSON object; defaults when there is none. */
export function settingsFromCandidates(candidates: readonly string[]): Settings {
  for (const c of candidates) {
    try {
      const v: unknown = JSON.parse(c);
      if (isRecord(v)) return parseSettings(v);
    } catch {
      // try the next backup
    }
  }
  return { ...DEFAULT_SETTINGS };
}

export function withSettings(state: GameState, patch: Partial<Settings>): GameState {
  return { ...state, settings: parseSettings({ ...state.settings, ...patch }) };
}
