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
  projectStatuses,
  readNextStory,
  withSettings,
  offlineCapMs,
  setActiveField,
  startSurvey,
  claudeStatus,
  emptyActivity,
  newGame,
  pickValidSave,
  pruneActivity,
  rollClaudeDay,
  serialize,
  step,
} from "../core";
import type { ActivityState, ClaudeStatus, ProjectStatus, Settings, FieldDef, GameState, GeneratorDef, OfflineReport, PlanetRef, StructureDef, TechNode, UpgradeDef } from "../core";
import { activityBalance, balance } from "../content/balance";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { drainClaudeEvents, localDay, notify, windowFocused } from "../bridge/claude";
import { onBeforeClose, saveStore } from "../bridge/tauri";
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
  updateSettings: (patch: Partial<Settings>) => void;
  readNext: () => void;
  buy: (def: GeneratorDef) => void;
  dismissOffline: () => void;
  survey: (field: FieldDef) => void;
  build: (def: StructureDef) => void;
  license: (def: UpgradeDef) => void;
  outpost: (planet: PlanetRef) => void;
  tradePost: (planet: PlanetRef) => void;
  selectField: (id: string) => void;
  readStory: () => void;
  launch: (node: TechNode) => void;
  /** Open 3D close-up, null while the map is shown. */
  closeUp: CloseTarget | null;
  setCloseUp: (target: CloseTarget | null) => void;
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
  closeUp: null,
  setCloseUp: (closeUp) => set({ closeUp }),
  updateSettings: (patch) => {
    const s = get().state;
    if (s) set({ state: withSettings(s, patch) });
  },
  readNext: () => {
    const s = get().state;
    if (s) set({ state: readNextStory(s) });
  },
  buy: (def) => {
    const s = get().state;
    if (s) set({ state: buyGenerator(s, def, rules) });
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
    if (s) set({ state: buyUpgrade(s, def) });
  },
  survey: (field) => {
    const s = get().state;
    if (s) set({ state: startSurvey(s, field, Date.now()) });
  },
  selectField: (id) => {
    const s = get().state;
    if (s) set({ state: setActiveField(s, rules, id) });
  },
  readStory: () => {
    const s = get().state;
    if (s) set({ state: markStoryRead(s) });
  },
  launch: (node) => {
    const s = get().state;
    if (s) set({ state: launchProbe(s, rules, node, Date.now()) });
  },
}));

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
    state = reconcileTech(state, rules);
    const caught = catchUp(state, now, offlineCapMs(state, rules, balance.offlineCapMs), rules);
    state = caught.state;
    if (caught.report.elapsedMs >= balance.offlinePopupMinMs) offline = caught.report;
  }
  state = checkStory(rollClaudeDay(state, localDay(now), rules.claude), rules.story, now);
  useGame.setState({ state, offline, restoredBackup: loaded.usedIndex > 0 });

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
      useGame.setState({ state: checkStory(rollClaudeDay(next, localDay(t), rules.claude), rules.story, t) });
    }
    setTimeout(tick, tickDelay[useGame.getState().windowMode]);
  };
  tick();
  void watchWindowMode((windowMode) => useGame.setState({ windowMode }));

  // Claude-Code activity: the watcher buffers events, including those from while the game was closed.
  const pollClaude = async () => {
    try {
      const { earning, activity } = await drainClaudeEvents();
      const s = useGame.getState().state;
      if (earning.length > 0 && s) useGame.setState({ state: applyClaudeEvents(s, earning, rules.claude).state });
      const now = Date.now();
      useGame.setState({ activity: pruneActivity(applyActivity(useGame.getState().activity, activity), now, activityBalance) });
      await updateStatus(now);
    } catch (e) {
      console.warn("Claude activity unavailable:", e);
    }
  };
  void pollClaude();
  setInterval(() => void pollClaude(), balance.claudePollMs);

  setInterval(() => void persist(), balance.autosaveIntervalMs);
  await onBeforeClose(persist);
}
