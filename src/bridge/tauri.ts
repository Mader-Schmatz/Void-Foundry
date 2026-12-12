import { invoke } from "@tauri-apps/api/core";
import type { SaveStore } from "../core/save/SaveStore";

/** True when running inside the Tauri shell (false in a plain browser via `pnpm dev`). */
export const isTauri = (): boolean => "__TAURI_INTERNALS__" in window;

/** Savegame in the Tauri AppData folder: atomic write plus 3 rotating backups (see src-tauri/src/save.rs). */
export const tauriSaveStore: SaveStore = {
  save: (json) => invoke<void>("save_game", { json }),
  loadCandidates: () => invoke<string[]>("load_game_candidates"),
};

const LS_KEY = "void-foundry.save";

/** Browser fallback for UI work without Tauri. */
export const localSaveStore: SaveStore = {
  save: async (json) => {
    const prev = localStorage.getItem(LS_KEY);
    if (prev) localStorage.setItem(`${LS_KEY}.bak`, prev);
    localStorage.setItem(LS_KEY, json);
  },
  loadCandidates: async () =>
    [localStorage.getItem(LS_KEY), localStorage.getItem(`${LS_KEY}.bak`)].filter((s): s is string => s !== null),
};

export const saveStore = (): SaveStore => (isTauri() ? tauriSaveStore : localSaveStore);

/** Runs a callback before the window closes (Tauri) or the page unloads (browser). */
export async function onBeforeClose(handler: () => Promise<void>): Promise<void> {
  if (!isTauri()) {
    window.addEventListener("beforeunload", () => void handler());
    return;
  }
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  const win = getCurrentWindow();
  await win.onCloseRequested(async (event) => {
    event.preventDefault();
    try {
      await handler();
    } finally {
      await win.destroy();
    }
  });
}
