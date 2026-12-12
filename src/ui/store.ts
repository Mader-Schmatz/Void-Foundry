import { create } from "zustand";
import { buyGenerator, catchUp, newGame, pickValidSave, serialize, step } from "../core";
import type { GameState, GeneratorDef, OfflineReport } from "../core";
import { balance } from "../content/balance";
import { generators } from "../content/generators";
import { onBeforeClose, saveStore } from "../bridge/tauri";

interface GameStore {
  state: GameState | null;
  offline: OfflineReport | null;
  restoredBackup: boolean;
  buy: (def: GeneratorDef) => void;
  dismissOffline: () => void;
}

/** The store only mirrors the core's snapshot; the core owns the rules. */
export const useGame = create<GameStore>((set, get) => ({
  state: null,
  offline: null,
  restoredBackup: false,
  buy: (def) => {
    const s = get().state;
    if (s) set({ state: buyGenerator(s, def) });
  },
  dismissOffline: () => set({ offline: null }),
}));

async function persist(): Promise<void> {
  const s = useGame.getState().state;
  if (s) await saveStore().save(serialize(s, Date.now()));
}

let started = false;

/** Loads the save, applies offline progress and starts the loop. */
export async function startGame(): Promise<void> {
  if (started) return;
  started = true;
  const now = Date.now();
  const loaded = pickValidSave(await saveStore().loadCandidates());
  if (loaded.errors.length > 0) console.warn("Save problems:", loaded.errors);

  let state = loaded.state ?? newGame(now, balance.startingOre);
  let offline: OfflineReport | null = null;
  if (loaded.state) {
    const caught = catchUp(state, now, balance.offlineCapMs, generators);
    state = caught.state;
    if (caught.report.elapsedMs >= balance.offlinePopupMinMs) offline = caught.report;
  }
  useGame.setState({ state, offline, restoredBackup: loaded.usedIndex > 0 });

  // Every tick uses the real elapsed time, so throttled timers never lose progress.
  setInterval(() => {
    const s = useGame.getState().state;
    if (!s) return;
    const t = Date.now();
    const dt = t - s.lastTickAt;
    if (dt > balance.offlineCapMs || dt < 0) {
      // Clock jump while running: same clamping as offline progress.
      useGame.setState({ state: catchUp(s, t, balance.offlineCapMs, generators).state });
    } else {
      useGame.setState({ state: step(s, dt, generators) });
    }
  }, balance.uiTickMs);

  setInterval(() => void persist(), balance.autosaveIntervalMs);
  await onBeforeClose(persist);
}
