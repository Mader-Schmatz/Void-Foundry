import { create } from "zustand";
import {
  applyActivity,
  applyClaudeEvents,
  buyGenerator,
  launchProbe,
  reconcileTech,
  catchUp,
  buildOutpost,
  buildStructure,
  buildTradePost,
  buyUpgrade,
  checkStory,
  markStoryRead,
  markAchievementsSeen,
  projectStatuses,
  readNextStory,
  withSettings,
  syncWorld,
  moveBay,
  parseSettings,
  serializeSettings,
  settingsFromCandidates,
  DEFAULT_SETTINGS,
  offlineCapMs,
  setActiveField,
  startSurvey,
  claudeStatus,
  emptyActivity,
  newGame,
  pickValidSave,
  pruneActivity,
  rollClaudeDay,
  recordClaudeTime,
  countAction,
  serialize,
  step,
  generateSystem,
  jump,
} from "../core";
import type { BaseId, ActivityState, Difficulty, JumpTarget, ClaudeStatus, ProjectStatus, Settings, FieldDef, GameState, GeneratorDef, OfflineReport, PlanetRef, StructureDef, TechNode, UpgradeDef } from "../core";
import { activityBalance, balance } from "../content/balance";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { drainClaudeEvents, localDay, notify, windowFocused } from "../bridge/claude";
import { SLOT_COUNT, deleteSlot, loadSettingsCandidates, onBeforeClose, saveSettingsJson, saveStore } from "../bridge/tauri";
import { watchWindowMode, type WindowMode } from "../bridge/window";
import type { CloseTarget } from "./map/SolarSystemMap";

interface GameStore {
  state: GameState | null;
  offline: OfflineReport | null;
  restoredBackup: boolean;
  activity: ActivityState;
  status: ClaudeStatus;
  windowMode: WindowMode;
  projects: ProjectStatus[];
  /** App settings, stored apart from the slots and applied to whatever game is loaded. */
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;
  readNext: () => void;
  buy: (def: GeneratorDef, at?: string, base?: BaseId) => void;
  move: (from: string, to: string) => void;
  /** Open tab of the ship window, or null when closed. */
  shipWindow: ShipTab | null;
  setShipWindow: (tab: ShipTab | null) => void;
  /** Open station window: a space station id ("s1") or "trade" for the trade station. */
  stationWindow: string | null;
  setStationWindow: (id: string | null) => void;
  dismissOffline: () => void;
  survey: (field: FieldDef) => void;
  build: (def: StructureDef) => void;
  license: (def: UpgradeDef) => void;
  outpost: (planet: PlanetRef) => void;
  tradePost: (planet: PlanetRef) => void;
  selectField: (id: string) => void;
  readStory: () => void;
  seeAchievements: () => void;
  launch: (node: TechNode) => void;
  /** Open 3D close-up, null while the map is shown. */
  closeUp: CloseTarget | null;
  screen: "menu" | "game";
  slot: number | null;
  /** null: empty slot. undefined entries while loading. */
  slots: (SlotSummary | null)[] | null;
  setCloseUp: (target: CloseTarget | null) => void;
  /** Start of the gate jump animation (M13), null when none plays. */
  jumpFxAt: number | null;
}

/** The store only mirrors the core's snapshot; the core owns the rules. */
export const useGame = create<GameStore>((set, get) => ({
  state: null,
  offline: null,
  restoredBackup: false,
  activity: emptyActivity(),
  status: "idle",
  windowMode: "focused",
  projects: [],
  settings: { ...DEFAULT_SETTINGS },
  closeUp: null,
  jumpFxAt: null,
  screen: "menu",
  slot: null,
  slots: null,
  setCloseUp: (closeUp) => set({ closeUp }),
  updateSettings: (patch) => {
    const settings = parseSettings({ ...get().settings, ...patch });
    const s = get().state;
    set({ settings, state: s ? withSettings(s, settings) : s });
    // Saved at once, not only on close: nothing is lost on a crash or a Windows restart.
    void saveSettingsJson(serializeSettings(settings)).catch((e) => console.warn("Settings not saved:", e));
  },
  readNext: () => {
    const s = get().state;
    if (s) set({ state: readNextStory(s) });
  },
  buy: (def, at, base) => {
    const s = get().state;
    if (s) set({ state: buyGenerator(s, def, rules, at, base) });
  },
  shipWindow: null,
  stationWindow: null,
  setStationWindow: (stationWindow) => set({ stationWindow }),
  setShipWindow: (shipWindow) => set({ shipWindow }),
  move: (from, to) => {
    const s = get().state;
    if (s) set({ state: moveBay(s, rules, from, to) });
  },
  dismissOffline: () => set({ offline: null }),
  build: (def) => {
    const s = get().state;
    if (s) set({ state: buildStructure(s, def, rules) });
  },
  outpost: (planet) => {
    const s = get().state;
    if (s) set({ state: buildOutpost(s, rules, planet) });
  },
  tradePost: (planet) => {
    const s = get().state;
    if (s) set({ state: buildTradePost(s, rules, planet) });
  },
  license: (def) => {
    const s = get().state;
    if (s) set({ state: buyUpgrade(s, def, rules) });
  },
  survey: (field) => {
    const s = get().state;
    if (s) set({ state: startSurvey(s, field, Date.now(), rules) });
  },
  selectField: (id) => {
    const s = get().state;
    if (s) set({ state: setActiveField(s, rules, id) });
  },
  readStory: () => {
    const s = get().state;
    if (s) set({ state: markStoryRead(s) });
  },
  seeAchievements: () => {
    const s = get().state;
    if (s) set({ state: markAchievementsSeen(s) });
  },
  launch: (node) => {
    const s = get().state;
    if (s) set({ state: launchProbe(s, rules, node, Date.now()) });
  },
}));

/** True while the game itself changes the state (ticks, Claude data), so these are not counted as player actions. */
let ticking = false;

/** Updates the status bar; sends a toast on the switch to "waiting" if the player wants one. */
async function updateStatus(now: number): Promise<void> {
  const { activity, status: before, state } = useGame.getState();
  const after = claudeStatus(activity, now, activityBalance);
  const projects = projectStatuses(activity, now, activityBalance);
  const prevProjects = useGame.getState().projects;
  if (JSON.stringify(projects) !== JSON.stringify(prevProjects)) useGame.setState({ projects });
  if (after === before) return;
  useGame.setState({ status: after });
  if (after === "waiting" && state?.settings.notifyWhenWaiting && !(await windowFocused())) {
    await notify(t("app.title"), t("status.waiting"));
  }
}

async function persist(): Promise<void> {
  const { state: s, slot } = useGame.getState();
  if (s && slot !== null) await saveStore(slot).save(serialize(s, Date.now()));
}

export type ShipTab = "overview" | "interior" | "hangar" | "solar" | "modules";

export interface SlotSummary {
  slot: number;
  systemName: string;
  seed: number;
  difficulty: Difficulty;
  savedAt: number;
  unlocked: number;
  /** Save exists but could not be read (all backups broken). */
  broken: boolean;
}

async function readSlot(slot: number) {
  const loaded = pickValidSave(await saveStore(slot).loadCandidates());
  if (loaded.errors.length > 0) console.warn(`Slot ${slot} problems:`, loaded.errors);
  return loaded;
}

export async function refreshSlots(): Promise<void> {
  const slots = await Promise.all(
    Array.from({ length: SLOT_COUNT }, async (_, i): Promise<SlotSummary | null> => {
      const slot = i + 1;
      try {
        const loaded = await readSlot(slot);
        if (!loaded.state) return loaded.errors.length > 0 ? { slot, systemName: "?", seed: 0, difficulty: "normal", savedAt: 0, unlocked: 0, broken: true } : null;
        const st = loaded.state;
        return { slot, systemName: generateSystem(st.systemSeed).name, seed: st.systemSeed, difficulty: st.difficulty, savedAt: st.lastTickAt, unlocked: st.tech.unlocked.length, broken: false };
      } catch (e) {
        console.warn(`Slot ${slot} unavailable:`, e);
        return null;
      }
    }),
  );
  useGame.setState({ slots });
}

function enter(slot: number, state: GameState, offline: OfflineReport | null, restoredBackup: boolean): void {
  const now = Date.now();
  state = withSettings(checkStory(rollClaudeDay(state, localDay(now), rules.claude), rules.story, now), useGame.getState().settings);
  useGame.setState({ state, slot, offline, restoredBackup, screen: "game", closeUp: null });
  void persist();
}

/** Loads a slot, applies offline progress and shows the game. */
export async function playSlot(slot: number): Promise<void> {
  const now = Date.now();
  const loaded = await readSlot(slot);
  if (!loaded.state) return;
  let state = syncWorld(reconcileTech(loaded.state, rules), rules);
  const caught = catchUp(state, now, offlineCapMs(state, rules, balance.offlineCapMs), rules);
  state = caught.state;
  enter(slot, state, caught.report.elapsedMs >= balance.offlinePopupMinMs ? caught.report : null, loaded.usedIndex > 0);
}

/** Starts a new game in an empty slot with the world settings. */
export async function createSlot(slot: number, seed: number, difficulty: Difficulty): Promise<void> {
  const state = newGame(Date.now(), rules.difficulty[difficulty].startingOre, seed, null, difficulty);
  enter(slot, state, null, false);
}

/**
 * Jumps through the finished gate. The old system is saved first (it becomes a backup with the next save), then
 * the new one is saved right away (CLAUDE.md: autosave after prestige).
 */
export async function jumpGate(target: JumpTarget, difficulty: Difficulty): Promise<void> {
  const before = useGame.getState().state;
  if (!before) return;
  await persist();
  const after = jump(before, rules, target, difficulty, Date.now());
  if (after === before) return;
  useGame.setState({ state: after, closeUp: null, offline: null, jumpFxAt: after.settings.animations ? Date.now() : null });
  await persist();
}

export async function exitToMenu(): Promise<void> {
  await persist();
  useGame.setState({ state: null, slot: null, screen: "menu", closeUp: null, offline: null });
  await refreshSlots();
}

export async function removeSlot(slot: number): Promise<void> {
  await deleteSlot(slot);
  await refreshSlots();
}

let started = false;

/** Starts the loops once; the game itself starts from the slot screen. */
export async function startApp(): Promise<void> {
  if (started) return;
  started = true;
  try {
    useGame.setState({ settings: settingsFromCandidates(await loadSettingsCandidates()) });
  } catch (e) {
    console.warn("Settings unavailable, using defaults:", e);
  }
  await refreshSlots();

  // Every tick uses the real elapsed time, so throttled or paused timers never lose progress.
  // The UI updates less often in the background and barely at all while minimized.
  const tickDelay: Record<WindowMode, number> = { focused: balance.uiTickMs, background: 250, hidden: 2000 };
  const tick = () => {
    const s = useGame.getState().state;
    if (s) {
      const t = Date.now();
      const dt = t - s.lastTickAt;
      // Clock jump while running: same clamping as offline progress.
      const next = dt > offlineCapMs(s, rules, balance.offlineCapMs) || dt < 0 ? catchUp(s, t, offlineCapMs(s, rules, balance.offlineCapMs), rules).state : step(s, dt, rules);
      const timed = recordClaudeTime(next, useGame.getState().status, dt, localDay(t));
      ticking = true;
      useGame.setState({ state: checkStory(rollClaudeDay(timed, localDay(t), rules.claude), rules.story, t) });
      ticking = false;
    }
    setTimeout(tick, tickDelay[useGame.getState().windowMode]);
  };
  tick();
  // "Gute Pause": every change of the game that is not a tick or Claude data is a player action. Counted only
  // while Claude works, which is the waiting time the game is made for.
  useGame.subscribe((now, before) => {
    if (ticking || !now.state || !before.state || now.state === before.state || now.status !== "working") return;
    if (now.state.claude !== before.state.claude) return;
    ticking = true;
    useGame.setState({ state: countAction(now.state) });
    ticking = false;
  });
  void watchWindowMode((windowMode) => useGame.setState({ windowMode }));

  // Claude-Code activity: the watcher buffers events, including those from while the game was closed.
  // In the slot screen nothing is drained, so the earnings go to the game that is opened next.
  const pollClaude = async () => {
    if (!useGame.getState().state) return;
    try {
      const { earning, activity } = await drainClaudeEvents();
      const s = useGame.getState().state;
      if (earning.length > 0 && s) {
        ticking = true;
        useGame.setState({ state: applyClaudeEvents(s, earning, rules.claude).state });
        ticking = false;
      }
      const now = Date.now();
      useGame.setState({ activity: pruneActivity(applyActivity(useGame.getState().activity, activity), now, activityBalance) });
      await updateStatus(now);
    } catch (e) {
      console.warn("Claude activity unavailable:", e);
    }
  };
  setInterval(() => void pollClaude(), balance.claudePollMs);

  setInterval(() => void persist(), balance.autosaveIntervalMs);
  await onBeforeClose(persist);
}

// Screenshot builds only (VITE_EXPOSE_STORE=1): lets a test script open windows and the close-up directly.
if (import.meta.env.VITE_EXPOSE_STORE) (window as unknown as { __vf: typeof useGame }).__vf = useGame;
