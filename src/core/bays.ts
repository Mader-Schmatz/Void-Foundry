/**
 * Slots around the ship and the Nexus: solar panels orbit there, drones live in hangars.
 * They never take platform plots. Every purchase raises the level of one slot.
 */
import { generateSystem, type SystemDef } from "./system/generate";
import { parseLocation } from "./ship";
import { techAllows } from "./tech";
import type { BaseId, Bay, BayType, GameRules, GameState, GeneratorDef, GeneratorId } from "./types";

export const BASES: readonly BaseId[] = ["ship", "nexus"];

export function bayType(def: GeneratorDef | undefined): BayType | null {
  if (!def) return null;
  if (def.mining) return "hangar";
  if (def.energy && def.energy > 0 && !def.consumes) return "solar";
  return null;
}

export const bayTypeOf = (rules: GameRules, kind: GeneratorId): BayType | null => bayType(rules.generators.find((g) => g.id === kind));

export const bayKey = (base: BaseId, type: BayType, index: number): string => `${base}:${type}:${index}`;

export function parseBayKey(key: string): { base: BaseId; type: BayType; index: number } | null {
  const [base, type, i] = key.split(":");
  if ((base !== "ship" && base !== "nexus") || (type !== "solar" && type !== "hangar")) return null;
  return { base, type, index: Number(i) };
}

export function baySlots(state: GameState, rules: GameRules, base: BaseId, type: BayType): number {
  const b = rules.bays;
  if (base === "ship") return type === "solar" ? b.ship.solar + b.solarPerRing * (state.structures.solarRing ?? 0) : b.ship.hangar;
  const n = state.structures.nexus ?? 0;
  if (n === 0) return 0;
  return b.nexus[type] + b.nexus.perLevel[type] * (n - 1);
}

export function bayKeys(state: GameState, rules: GameRules, base: BaseId, type: BayType): string[] {
  return Array.from({ length: baySlots(state, rules, base, type) }, (_, i) => bayKey(base, type, i));
}

export function baysOf(state: GameState, base: BaseId, type: BayType): [string, Bay][] {
  return Object.entries(state.bays).filter(([k]) => k.startsWith(`${base}:${type}:`));
}

export function hasBayRoom(state: GameState, rules: GameRules, kind: GeneratorId, base: BaseId): boolean {
  const type = bayTypeOf(rules, kind);
  if (!type) return false;
  return bayKeys(state, rules, base, type).some((k) => !state.bays[k] || state.bays[k]!.kind === kind);
}

/** One more unit: onto `at` (empty or same kind), else the base's module of that kind, else the first free slot. */
export function placeInBay(state: GameState, rules: GameRules, kind: GeneratorId, base: BaseId, at?: string): Record<string, Bay> | undefined {
  const type = bayTypeOf(rules, kind);
  if (!type) return undefined;
  const keys = bayKeys(state, rules, base, type);
  const bays = { ...state.bays };
  const pick =
    at !== undefined
      ? keys.includes(at) && (!bays[at] || bays[at]!.kind === kind)
        ? at
        : undefined
      : (keys.find((k) => bays[k]?.kind === kind) ?? keys.find((k) => !bays[k]));
  if (!pick) return undefined;
  const prev = bays[pick];
  bays[pick] = prev ? { ...prev, level: prev.level + 1 } : { kind, level: 1, target: null, stay: false };
  return bays;
}

/** Owned bay generators = sum of their levels; also moves solar and drones off the platform (older saves). */
export function syncBays(state: GameState, rules: GameRules): GameState {
  let bays = { ...state.bays };
  const modules = { ...state.platform.modules };
  for (const [k, m] of Object.entries(modules)) if (bayTypeOf(rules, m.kind)) delete modules[k];
  let s: GameState = { ...state, platform: { modules }, bays };
  for (const def of rules.generators) {
    const type = bayType(def);
    if (!type) continue;
    const owned = s.generators[def.id] ?? 0;
    let placed = Object.values(bays).filter((b) => b.kind === def.id).reduce((a, b) => a + b.level, 0);
    while (placed < owned) {
      const own = Object.entries(bays).find(([, b]) => b.kind === def.id);
      if (own) {
        bays = { ...bays, [own[0]]: { ...own[1], level: own[1].level + owned - placed } };
        break;
      }
      const free = BASES.flatMap((base) => bayKeys(s, rules, base, type)).find((k) => !bays[k]);
      // No slot left: an extra slot of the ship takes it, nothing is lost.
      const key = free ?? bayKey("ship", type, 100 + Object.keys(bays).length);
      bays = { ...bays, [key]: { kind: def.id, level: 1, ...legacyDeployment(s, type) } };
      placed++;
    }
    while (placed > owned) {
      const [key, b] = Object.entries(bays).filter(([, x]) => x.kind === def.id).sort((a, c) => a[1].level - c[1].level)[0]!;
      bays = { ...bays };
      if (b.level <= 1) delete bays[key];
      else bays[key] = { ...b, level: b.level - 1 };
      placed--;
    }
    s = { ...s, bays };
  }
  return { ...s, bays };
}

/** True when the slots hold exactly the owned solar panels and drones. */
export function baysInSync(state: GameState, rules: GameRules): boolean {
  for (const def of rules.generators) {
    if (!bayType(def)) continue;
    let placed = 0;
    for (const b of Object.values(state.bays)) if (b.kind === def.id) placed += b.level;
    if (placed !== (state.generators[def.id] ?? 0)) return false;
  }
  return true;
}

/** Older saves: drones keep mining the field they worked at (left there if the ship is away and a storage exists). */
function legacyDeployment(state: GameState, type: BayType): { target: string | null; stay: boolean } {
  const active = state.fields.active;
  if (type !== "hangar" || !active || !state.fields.scouted.includes(active)) return { target: null, stay: false };
  const target = `field:${active}`;
  if (state.ship.at === target && !state.ship.travel) return { target, stay: false };
  return state.storages[active] ? { target, stay: true } : { target: null, stay: false };
}

// ---------- drones: deploy, recall, yield ----------

const systems = new Map<number, SystemDef>();
export function systemOf(state: GameState): SystemDef {
  let s = systems.get(state.systemSeed);
  if (!s) {
    s = generateSystem(state.systemSeed);
    systems.set(state.systemSeed, s);
  }
  return s;
}

/** Ore multiplier and crystals per drone at a target, or null if drones cannot mine there. */
export function targetYield(state: GameState, rules: GameRules, target: string): { ore: number; crystals: number } | null {
  const p = parseLocation(target);
  if (!p) return null;
  if (p.kind === "field") {
    const f = rules.fields.find((x) => x.id === p.id);
    return f && state.fields.scouted.includes(f.id) ? { ore: f.oreMultiplier, crystals: f.crystalRate } : null;
  }
  if (p.kind === "planet") {
    const planet = systemOf(state).planets.find((x) => x.id === p.id);
    return planet ? (rules.bays.planets[planet.kind] ?? null) : null;
  }
  return null;
}

/** Planet mining needs the Aurex certificate from the skill tree. */
export function planetMiningAllowed(state: GameState, rules: GameRules): boolean {
  return rules.tech.some((n) => n.unlocks.kind === "planetMining") && techAllows(state, rules, (u) => u.kind === "planetMining");
}

/**
 * Can this hangar mine at the target? The distance check (range) is done by the UI with the map geometry,
 * which passes `inRange`. Ship hangars need the ship parked.
 */
export function canDeploy(state: GameState, rules: GameRules, key: string, target: string, inRange: boolean): boolean {
  const bay = state.bays[key];
  const k = parseBayKey(key);
  if (!bay || !k || k.type !== "hangar" || !inRange) return false;
  if (k.base === "ship" && (state.ship.travel || !state.ship.at)) return false;
  const y = targetYield(state, rules, target);
  if (!y) return false;
  if (parseLocation(target)?.kind === "planet" && !planetMiningAllowed(state, rules)) return false;
  return y.ore > 0 || y.crystals > 0;
}

export function deploy(state: GameState, rules: GameRules, key: string, target: string, inRange: boolean): GameState {
  if (!canDeploy(state, rules, key, target, inRange)) return state;
  const bay = state.bays[key]!;
  return { ...state, bays: { ...state.bays, [key]: { ...bay, target, stay: false } } };
}

export function recall(state: GameState, key: string): GameState {
  const bay = state.bays[key];
  if (!bay?.target) return state;
  return { ...state, bays: { ...state.bays, [key]: { ...bay, target: null, stay: false } } };
}

/** Leaving drones behind only works at a field with a storage station: they fill it while the ship is away. */
export function canStay(state: GameState, key: string): boolean {
  const bay = state.bays[key];
  const p = bay?.target ? parseLocation(bay.target) : null;
  return key.startsWith("ship:") && p?.kind === "field" && !!state.storages[p.id];
}

export function setStay(state: GameState, key: string, stay: boolean): GameState {
  const bay = state.bays[key];
  if (!bay || (stay && !canStay(state, key))) return state;
  return { ...state, bays: { ...state.bays, [key]: { ...bay, stay } } };
}

/** Departure: ship drones come along unless they were left at a field with storage. */
export function recallShipDrones(state: GameState): GameState {
  let changed = false;
  const bays = { ...state.bays };
  for (const [k, b] of Object.entries(bays)) {
    if (k.startsWith("ship:hangar:") && b.target && !b.stay) {
      bays[k] = { ...b, target: null };
      changed = true;
    }
  }
  return changed ? { ...state, bays } : state;
}

/** Where a deployed hangar delivers: the hold, a field's storage, or the Nexus containers. */
export function deliveryOf(state: GameState, key: string, bay: Bay): "hold" | "nexus" | { field: string } | null {
  if (!bay.target) return null;
  if (key.startsWith("nexus:")) return "nexus";
  const parked = !state.ship.travel && state.ship.at;
  if (bay.stay) {
    const p = parseLocation(bay.target);
    if (parked && state.ship.at === bay.target) return "hold";
    return p?.kind === "field" ? { field: p.id } : null;
  }
  return parked ? "hold" : null;
}
