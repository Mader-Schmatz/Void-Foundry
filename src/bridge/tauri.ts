import { invoke } from "@tauri-apps/api/core";
import type { SaveStore } from "../core/save/SaveStore";

/** True when running inside the Tauri shell (false in a plain browser via `pnpm dev`). */
export const isTauri = (): boolean => "__TAURI_INTERNALS__" in window;

export const SLOT_COUNT = 3;

/** One savegame slot in the Tauri AppData folder: atomic write plus 3 rotating backups (see src-tauri/src/save.rs). */
const tauriSlot = (slot: number): SaveStore => ({
  save: (json) => invoke<void>("save_game", { slot, json }),
  loadCandidates: () => invoke<string[]>("load_game_candidates", { slot }),
});

const lsKey = (slot: number) => `void-foundry.slot-${slot}`;

/** Browser fallback for UI work without Tauri. */
const localSlot = (slot: number): SaveStore => ({
  save: async (json) => {
    const prev = localStorage.getItem(lsKey(slot));
    if (prev) localStorage.setItem(`${lsKey(slot)}.bak`, prev);
    localStorage.setItem(lsKey(slot), json);
  },
  loadCandidates: async () => [localStorage.getItem(lsKey(slot)), localStorage.getItem(`${lsKey(slot)}.bak`)].filter((s): s is string => s !== null),
});

export const saveStore = (slot: number): SaveStore => (isTauri() ? tauriSlot(slot) : localSlot(slot));

/** Moves the slot to a trash folder (Tauri) or removes it (browser). */
export async function deleteSlot(slot: number): Promise<void> {
  if (isTauri()) return invoke<void>("delete_slot", { slot });
  localStorage.removeItem(lsKey(slot));
  localStorage.removeItem(`${lsKey(slot)}.bak`);
}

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
