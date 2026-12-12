/**
 * Build platform: modules on a hex grid. Placement only adds bonuses (never penalties),
 * moving is free, and the bonus is added on top of the base output, not multiplied with upgrades.
 */
import { createRng } from "./rng";
import { bayType, syncBays } from "./bays";
import type { GameRules, GameState, GeneratorId, PlatformModule, PlatformState, PlotTerrain } from "./types";

export interface Hex {
  q: number;
  r: number;
}

const DIRS: readonly Hex[] = [
  { q: 1, r: 0 }, { q: 1, r: -1 }, { q: 0, r: -1 }, { q: -1, r: 0 }, { q: -1, r: 1 }, { q: 0, r: 1 },
];

export const hexKey = (h: Hex): string => `${h.q},${h.r}`;
export function parseHex(key: string): Hex {
  const [q, r] = key.split(",").map(Number);
  return { q: q ?? 0, r: r ?? 0 };
}

/** Plots in spiral order from the centre: the platform grows ring by ring. */
export function plotOrder(count: number): string[] {
  const out: string[] = ["0,0"];
  for (let ring = 1; out.length < count; ring++) {
    let h: Hex = { q: DIRS[4]!.q * ring, r: DIRS[4]!.r * ring };
    for (let side = 0; side < 6 && out.length < count; side++) {
      for (let step = 0; step < ring && out.length < count; step++) {
        out.push(hexKey(h));
        h = { q: h.q + DIRS[side]!.q, r: h.r + DIRS[side]!.r };
      }
    }
  }
  return out.slice(0, count);
}

export function neighbours(key: string): string[] {
  const h = parseHex(key);
  return DIRS.map((d) => hexKey({ q: h.q + d.q, r: h.r + d.r }));
}

export function plotCount(state: GameState, rules: GameRules): number {
  const l = rules.layout;
  return l.startPlots + l.plotsPerNexusLevel * (state.structures.nexus ?? 0) + l.plotsPerSegment * (state.structures.segment ?? 0);
}

export function plots(state: GameState, rules: GameRules): string[] {
  return plotOrder(plotCount(state, rules));
}

/** Terrain comes from the system seed: every system is a new placement puzzle. The centre is plain. */
export function terrainAt(seed: number, key: string, rules: GameRules): PlotTerrain {
  if (key === "0,0") return null;
  const h = parseHex(key);
  const roll = createRng((seed ^ Math.imul(h.q + 101, 73856093) ^ Math.imul(h.r + 101, 19349663)) >>> 0)();
  if (roll < rules.layout.sunwardShare) return "sunward";
  if (roll < rules.layout.sunwardShare + rules.layout.crystalShare) return "crystal";
  return null;
}

const isSupport = (kind: GeneratorId, rules: GameRules) => rules.generators.find((g) => g.id === kind)?.support === true;

/** Bonus of the module on a plot (0..cap), before layout strength. Moving it elsewhere changes it. */
export function plotBonus(state: GameState, rules: GameRules, key: string, module: PlatformModule | undefined = state.platform.modules[key]): number {
  if (!module) return 0;
  const l = rules.layout;
  let b = 0;
  if (module.kind === "refinery") {
    // Power distributors next door feed the refinery; on a sunward plot they deliver more.
    for (const n of neighbours(key)) {
      const other = state.platform.modules[n];
      if (other && isSupport(other.kind, rules)) b += terrainAt(state.systemSeed, n, rules) === "sunward" ? l.distributorSunward : l.distributor;
    }
  }
  return Math.min(l.capPerModule, b);
}

/** 1 + research: makes neighbourhood bonuses stronger later in the game. */
export function layoutStrength(state: GameState, rules: GameRules): number {
  let s = 1;
  for (const u of rules.upgrades) if (u.effect.kind === "layoutStrength" && state.upgrades.includes(u.id)) s += u.effect.value;
  return s;
}

/** Extra units of a generator kind from placement: added to the base output, outside all multipliers. */
export function layoutExtra(state: GameState, rules: GameRules, kind: GeneratorId): number {
  let extra = 0;
  for (const [key, m] of Object.entries(state.platform.modules)) if (m.kind === kind) extra += m.level * plotBonus(state, rules, key, m);
  return extra * layoutStrength(state, rules);
}

/** Share of the base output a kind gains from the layout (for the UI). */
export function layoutShare(state: GameState, rules: GameRules, kind: GeneratorId): number {
  const owned = state.generators[kind] ?? 0;
  return owned > 0 ? layoutExtra(state, rules, kind) / owned : 0;
}

export function freePlots(state: GameState, rules: GameRules): string[] {
  return plots(state, rules).filter((k) => !state.platform.modules[k]);
}

/** Room to buy one more on the platform: an existing module of the kind grows, or a free plot takes a new one. */
export function hasRoom(state: GameState, rules: GameRules, kind: GeneratorId): boolean {
  return Object.values(state.platform.modules).some((m) => m.kind === kind) || freePlots(state, rules).length > 0;
}

/** Best free plot for a new module of this kind (highest bonus, then closest to the centre). */
export function bestFreePlot(state: GameState, rules: GameRules, kind: GeneratorId): string | undefined {
  let best: string | undefined;
  let bestB = -1;
  for (const k of freePlots(state, rules)) {
    const b = plotBonus(state, rules, k, { kind, level: 1 });
    if (b > bestB) {
      best = k;
      bestB = b;
    }
  }
  return best;
}

/**
 * Where one more unit goes: the given free plot (new module), else the kind's best module grows,
 * else a new module on the best free plot. Undefined when there is no room.
 */
export function placeOne(state: GameState, rules: GameRules, kind: GeneratorId, at?: string): PlatformState | undefined {
  const modules = { ...state.platform.modules };
  if (at !== undefined) {
    if (modules[at] || !plots(state, rules).includes(at)) return undefined;
    modules[at] = { kind, level: 1 };
    return { modules };
  }
  let target: string | undefined;
  for (const [k, m] of Object.entries(modules)) {
    if (m.kind !== kind) continue;
    if (!target || plotBonus(state, rules, k) > plotBonus(state, rules, target) || (plotBonus(state, rules, k) === plotBonus(state, rules, target) && m.level > modules[target]!.level)) target = k;
  }
  if (target) {
    modules[target] = { kind, level: modules[target]!.level + 1 };
    return { modules };
  }
  const free = bestFreePlot(state, rules, kind);
  if (!free) return undefined;
  modules[free] = { kind, level: 1 };
  return { modules };
}

/** Free move: onto an empty plot, or swap with the module there. */
export function moveModule(state: GameState, rules: GameRules, from: string, to: string): GameState {
  const m = state.platform.modules[from];
  if (!m || from === to || !plots(state, rules).includes(to)) return state;
  const modules = { ...state.platform.modules };
  const other = modules[to];
  modules[to] = m;
  if (other) modules[from] = other;
  else delete modules[from];
  return { ...state, platform: { modules } };
}

/**
 * Keeps module levels equal to the owned generators (old saves, offline purchases).
 * Missing units go to the kind's module or a free plot; surplus is taken from the smallest modules.
 */
export function syncPlatform(state: GameState, rules: GameRules): GameState {
  // Solar panels and drones live on their own slots, not on the platform.
  let s = syncBays(state, rules);
  for (const def of rules.generators) {
    if (bayType(def)) continue;
    const owned = s.generators[def.id] ?? 0;
    let placed = Object.values(s.platform.modules).filter((m) => m.kind === def.id).reduce((a, m) => a + m.level, 0);
    while (placed < owned) {
      const existing = Object.entries(s.platform.modules).find(([, m]) => m.kind === def.id);
      if (existing) {
        // The rest goes onto the kind's module at once.
        s = { ...s, platform: { modules: { ...s.platform.modules, [existing[0]]: { kind: def.id, level: existing[1].level + owned - placed } } } };
        break;
      }
      s = { ...s, platform: placeOne(s, rules, def.id) ?? overflow(s, def.id) };
      placed++;
    }
    while (placed > owned) {
      const modules = { ...s.platform.modules };
      const [key, m] = Object.entries(modules).filter(([, x]) => x.kind === def.id).sort((a, b) => a[1].level - b[1].level)[0]!;
      if (m.level <= 1) delete modules[key];
      else modules[key] = { ...m, level: m.level - 1 };
      s = { ...s, platform: { modules } };
      placed--;
    }
  }
  return s;
}

/** No plot left (should not happen): the next plot outside the platform takes it, so nothing is lost. */
function overflow(state: GameState, kind: GeneratorId): PlatformState {
  const used = new Set(Object.keys(state.platform.modules));
  const key = plotOrder(used.size + 64).find((k) => !used.has(k))!;
  return { modules: { ...state.platform.modules, [key]: { kind, level: 1 } } };
}
