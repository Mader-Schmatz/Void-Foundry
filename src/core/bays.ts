/**
 * Slots of the ship and the Nexus. Every purchase raises the level of one slot.
 * - Ship: solar panels on arms ("ship:solar:i") and interior slots in a row ("ship:slot:i"), one generator kind
 *   each (drones included, then the slot is their hangar), at most `maxLevel` units per slot.
 * - Nexus: solar panels around it ("nexus:solar:i") and drone hangars ("nexus:hangar:i").
 * Units without a slot wait in the depot; nothing is ever lost.
 */
import { generateSystem, type SystemDef } from "./system/generate";
import { parseLocation } from "./ship";
import { techAllows } from "./tech";
import { dangerAllowed, dangerBonus } from "./vessel";
import type { BaseId, Bay, BayType, GameRules, GameState, GeneratorDef, GeneratorId } from "./types";

export const BASES: readonly BaseId[] = ["ship", "nexus"];

/** Natural slot type of a generator: solar panels, drones (hangars at the Nexus), or null (interior only). */
export function bayType(def: GeneratorDef | undefined): "solar" | "hangar" | null {
  if (!def) return null;
  if (def.mining) return "hangar";
  if (def.energy && def.energy > 0 && !def.consumes) return "solar";
  return null;
}

export const bayTypeOf = (rules: GameRules, kind: GeneratorId) => bayType(rules.generators.find((g) => g.id === kind));

/** Where a kind goes at a base: on the ship everything but solar is in the interior; the Nexus takes only solar and drones. */
export function slotTypeAt(rules: GameRules, base: BaseId, kind: GeneratorId): BayType | null {
  const natural = bayTypeOf(rules, kind);
  if (natural === "solar") return "solar";
  if (base === "ship") return rules.generators.some((g) => g.id === kind) ? "slot" : null;
  return natural === "hangar" ? "hangar" : null;
}

export const bayKey = (base: BaseId, type: BayType, index: number): string => `${base}:${type}:${index}`;

export function parseBayKey(key: string): { base: BaseId; type: BayType; index: number } | null {
  const [base, type, i] = key.split(":");
  if ((base !== "ship" && base !== "nexus") || (type !== "solar" && type !== "hangar" && type !== "slot")) return null;
  return { base, type, index: Number(i) };
}

/** True for a slot that houses drones (a Nexus hangar or an interior slot with drones in it). */
export function isHangar(rules: GameRules, key: string, bay: Bay | undefined): boolean {
  const k = parseBayKey(key);
  if (!k || !bay) return false;
  return k.type === "hangar" || (k.type === "slot" && bayTypeOf(rules, bay.kind) === "hangar");
}

export function baySlots(state: GameState, rules: GameRules, base: BaseId, type: BayType): number {
  const b = rules.bays;
  if (base === "ship") {
    if (type === "solar") return b.ship.solar + b.solarPerRing * (state.structures.solarRing ?? 0);
    if (type === "slot") return b.ship.slots + b.slotsPerExpansion * (state.structures.segment ?? 0);
    return 0;
  }
  const n = state.structures.nexus ?? 0;
  if (n === 0 || type === "slot") return 0;
  return b.nexus[type] + b.nexus.perLevel[type] * (n - 1);
}

export function bayKeys(state: GameState, rules: GameRules, base: BaseId, type: BayType): string[] {
  return Array.from({ length: baySlots(state, rules, base, type) }, (_, i) => bayKey(base, type, i));
}

export function baysOf(state: GameState, base: BaseId, type: BayType): [string, Bay][] {
  return Object.entries(state.bays).filter(([k]) => k.startsWith(`${base}:${type}:`));
}

/** Highest level of a slot: ship slots and all solar panels hold `maxLevel` units, Nexus hangars have no limit. */
export function maxLevel(rules: GameRules, key: string): number {
  const k = parseBayKey(key);
  return k && k.base === "nexus" && k.type === "hangar" ? Infinity : rules.bays.maxLevel;
}

/** Units of a kind in slots (the ones that work). */
export function placedCount(state: GameState, kind: GeneratorId): number {
  let n = 0;
  for (const b of Object.values(state.bays)) if (b.kind === kind) n += b.level;
  return n;
}

export const depotCount = (state: GameState, kind: GeneratorId): number => state.depot[kind] ?? 0;

/** A slot that takes one more unit of this kind: the kind's slot with room first, else an empty one. */
function roomFor(state: GameState, rules: GameRules, kind: GeneratorId, base: BaseId): string | undefined {
  const type = slotTypeAt(rules, base, kind);
  if (!type) return undefined;
  const keys = bayKeys(state, rules, base, type);
  return keys.find((k) => state.bays[k]?.kind === kind && state.bays[k]!.level < maxLevel(rules, k)) ?? keys.find((k) => !state.bays[k]);
}

export function hasBayRoom(state: GameState, rules: GameRules, kind: GeneratorId, base: BaseId): boolean {
  return roomFor(state, rules, kind, base) !== undefined;
}

/** One more unit: onto `at` (empty or same kind, not full), else the kind's slot with room, else the first empty slot. */
export function placeInBay(state: GameState, rules: GameRules, kind: GeneratorId, base: BaseId, at?: string): Record<string, Bay> | undefined {
  const type = slotTypeAt(rules, base, kind);
  if (!type) return undefined;
  const keys = bayKeys(state, rules, base, type);
  const bays = { ...state.bays };
  const fits = (k: string) => keys.includes(k) && (!bays[k] || (bays[k]!.kind === kind && bays[k]!.level < maxLevel(rules, k)));
  const pick = at !== undefined ? (fits(at) ? at : undefined) : roomFor(state, rules, kind, base);
  if (!pick) return undefined;
  const prev = bays[pick];
  bays[pick] = prev ? { ...prev, level: prev.level + 1 } : { kind, level: 1, target: null, stay: false };
  return bays;
}

/** Takes a slot's units out into the depot (drones are recalled). Free. */
export function unslot(state: GameState, key: string): GameState {
  const bay = state.bays[key];
  if (!bay) return state;
  const bays = { ...state.bays };
  delete bays[key];
  return { ...state, bays, depot: { ...state.depot, [bay.kind]: depotCount(state, bay.kind) + bay.level } };
}

/** Puts units from the depot into a slot (empty or same kind), as many as fit. Free. */
export function slotFromDepot(state: GameState, rules: GameRules, kind: GeneratorId, key: string): GameState {
  const k = parseBayKey(key);
  const have = depotCount(state, kind);
  if (!k || have === 0 || slotTypeAt(rules, k.base, kind) !== k.type || !bayKeys(state, rules, k.base, k.type).includes(key)) return state;
  const prev = state.bays[key];
  if (prev && prev.kind !== kind) return state;
  const n = Math.min(have, maxLevel(rules, key) - (prev?.level ?? 0));
  if (n <= 0) return state;
  return {
    ...state,
    bays: { ...state.bays, [key]: prev ? { ...prev, level: prev.level + n } : { kind, level: n, target: null, stay: false } },
    depot: { ...state.depot, [kind]: have - n },
  };
}

/** Free move inside the same group of slots: onto an empty slot, or swap with what is there. */
export function moveBay(state: GameState, rules: GameRules, from: string, to: string): GameState {
  const a = parseBayKey(from);
  const b = parseBayKey(to);
  const bay = state.bays[from];
  if (!a || !b || !bay || from === to || a.base !== b.base || a.type !== b.type || !bayKeys(state, rules, b.base, b.type).includes(to)) return state;
  const bays = { ...state.bays };
  const other = bays[to];
  bays[to] = bay;
  if (other) bays[from] = other;
  else delete bays[from];
  return { ...state, bays };
}

// ---------- neighbourhood bonuses in the interior ----------

const isSupport = (kind: GeneratorId, rules: GameRules) => rules.generators.find((g) => g.id === kind)?.support === true;

/** Interior slots stand in a row: the neighbours are left and right. */
export function slotNeighbours(key: string): string[] {
  const k = parseBayKey(key);
  if (!k || k.type !== "slot") return [];
  return [bayKey(k.base, "slot", k.index - 1), bayKey(k.base, "slot", k.index + 1)];
}

/** Bonus of a slot (0..cap) before layout strength: a refinery gains per power distributor next door. */
export function slotBonus(state: GameState, rules: GameRules, key: string, bay: Bay | { kind: GeneratorId } | undefined = state.bays[key]): number {
  if (!bay || bay.kind !== "refinery") return 0;
  let b = 0;
  for (const n of slotNeighbours(key)) {
    const other = state.bays[n];
    if (other && isSupport(other.kind, rules)) b += rules.layout.distributor;
  }
  return Math.min(rules.layout.capPerModule, b);
}

/** 1 + research: makes neighbourhood bonuses stronger later in the game. */
export function layoutStrength(state: GameState, rules: GameRules): number {
  let s = 1;
  for (const u of rules.upgrades) if (u.effect.kind === "layoutStrength" && state.upgrades.includes(u.id)) s += u.effect.value;
  return s;
}

/** Extra units of a kind from neighbours: added to the base output, outside all multipliers. */
export function layoutExtra(state: GameState, rules: GameRules, kind: GeneratorId): number {
  let extra = 0;
  for (const [key, b] of Object.entries(state.bays)) if (b.kind === kind) extra += b.level * slotBonus(state, rules, key, b);
  return extra * layoutStrength(state, rules);
}

/** Share of the working output a kind gains from its neighbours (for the UI). */
export function layoutShare(state: GameState, rules: GameRules, kind: GeneratorId): number {
  const placed = placedCount(state, kind);
  return placed > 0 ? layoutExtra(state, rules, kind) / placed : 0;
}

// ---------- keeping slots, depot and owned counts together ----------

/**
 * Owned = in slots + in the depot. Missing units (older saves, tests) go into free room, the ship first
 * (drones and solar at the Nexus if the ship is full), the rest into the depot. Surplus leaves the depot first.
 * Levels above the slot limit move to the depot.
 */
export function syncBays(state: GameState, rules: GameRules): GameState {
  const s: GameState = { ...state, bays: { ...state.bays }, depot: { ...state.depot } };
  for (const [k, b] of Object.entries(s.bays)) {
    const max = maxLevel(rules, k);
    const known = parseBayKey(k);
    if (!known) {
      delete s.bays[k];
      s.depot[b.kind] = (s.depot[b.kind] ?? 0) + b.level;
    } else if (b.level > max) {
      s.bays[k] = { ...b, level: max };
      s.depot[b.kind] = (s.depot[b.kind] ?? 0) + b.level - max;
    }
  }
  for (const def of rules.generators) {
    const owned = s.generators[def.id] ?? 0;
    let missing = owned - placedCount(s, def.id) - depotCount(s, def.id);
    while (missing > 0) {
      const base = BASES.find((b) => roomFor(s, rules, def.id, b));
      if (!base) {
        s.depot[def.id] = depotCount(s, def.id) + missing;
        break;
      }
      const key = roomFor(s, rules, def.id, base)!;
      const prev = s.bays[key];
      const n = Math.min(missing, maxLevel(rules, key) - (prev?.level ?? 0));
      s.bays[key] = prev ? { ...prev, level: prev.level + n } : { kind: def.id, level: n, ...legacyDeployment(s, bayType(def)) };
      missing -= n;
    }
    if (missing < 0) {
      const fromDepot = Math.min(-missing, depotCount(s, def.id));
      s.depot[def.id] = depotCount(s, def.id) - fromDepot;
      missing += fromDepot;
    }
    while (missing < 0) {
      const [key, b] = Object.entries(s.bays).filter(([, x]) => x.kind === def.id).sort((a, c) => a[1].level - c[1].level)[0]!;
      const n = Math.min(-missing, b.level);
      if (b.level <= n) delete s.bays[key];
      else s.bays[key] = { ...b, level: b.level - n };
      missing += n;
    }
  }
  for (const [k, n] of Object.entries(s.depot)) if (!n) delete s.depot[k];
  return s;
}

/** True when slots plus depot hold exactly the owned units and no slot is over its limit. */
export function baysInSync(state: GameState, rules: GameRules): boolean {
  for (const [k, b] of Object.entries(state.bays)) if (!parseBayKey(k) || b.level > maxLevel(rules, k)) return false;
  for (const def of rules.generators) {
    if (placedCount(state, def.id) + depotCount(state, def.id) !== (state.generators[def.id] ?? 0)) return false;
  }
  return true;
}

/** Older saves: drones keep mining the field they worked at (left there if the ship is away and a storage exists). */
function legacyDeployment(state: GameState, type: "solar" | "hangar" | null): { target: string | null; stay: boolean } {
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
    if (!f || !state.fields.scouted.includes(f.id) || !dangerAllowed(state, rules, f)) return null;
    const danger = dangerBonus(state, rules, f);
    // Outer half of the belt: more ore and a chance for crystals (Julian, 2026-12-13).
    if ((f.radial ?? 0) > 0) return { ore: f.oreMultiplier * rules.bays.outerField.ore * danger, crystals: Math.max(f.crystalRate, rules.bays.outerField.crystals) * danger };
    return { ore: f.oreMultiplier * danger, crystals: f.crystalRate * danger };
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
  if (!bay || !k || !isHangar(rules, key, bay) || !inRange) return false;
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
    if (k.startsWith("ship:") && b.target && !b.stay) {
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
