import { create } from "zustand";
import { applyClaudeEvents, buyGenerator, catchUp, newGame, pickValidSave, rollClaudeDay, serialize, step } from "../core";
import type { GameState, GeneratorDef, OfflineReport } from "../core";
import { balance } from "../content/balance";
import { rules } from "../content/rules";
import { drainClaudeEvents, localDay } from "../bridge/claude";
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
    const caught = catchUp(state, now, balance.offlineCapMs, rules);
    state = caught.state;
    if (caught.report.elapsedMs >= balance.offlinePopupMinMs) offline = caught.report;
  }
  state = rollClaudeDay(state, localDay(now), rules.claude);
  useGame.setState({ state, offline, restoredBackup: loaded.usedIndex > 0 });

  // Every tick uses the real elapsed time, so throttled timers never lose progress.
  setInterval(() => {
    const s = useGame.getState().state;
    if (!s) return;
    const t = Date.now();
    const dt = t - s.lastTickAt;
    // Clock jump while running: same clamping as offline progress.
    const next = dt > balance.offlineCapMs || dt < 0 ? catchUp(s, t, balance.offlineCapMs, rules).state : step(s, dt, rules);
    useGame.setState({ state: rollClaudeDay(next, localDay(t), rules.claude) });
  }, balance.uiTickMs);

  // Claude-Code activity: the watcher buffers events, including those from while the game was closed.
  const pollClaude = async () => {
    try {
      const events = await drainClaudeEvents();
      const s = useGame.getState().state;
      if (events.length > 0 && s) useGame.setState({ state: applyClaudeEvents(s, events, rules.claude).state });
    } catch (e) {
      console.warn("Claude activity unavailable:", e);
    }
  };
  void pollClaude();
  setInterval(() => void pollClaude(), balance.claudePollMs);

  setInterval(() => void persist(), balance.autosaveIntervalMs);
  await onBeforeClose(persist);
}
