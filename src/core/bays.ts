/**
 * Slots of the ship and the space stations. Every purchase raises the level of one slot.
 * - Ship: solar panels on arms ("ship:solar:i") and interior slots in a row ("ship:slot:i"), one generator kind
 *   each (drones included, then the slot is their hangar), at most `maxLevel` units per slot.
 * - Space station "sN": solar panels ("sN:solar:i") and interior slots for drones ("sN:slot:i"), same limits.
 * Units without a slot wait in the depot; nothing is ever lost.
 */
import { generateSystem, type SystemDef } from "./system/generate";
import { parseLocation } from "./ship";
import { techAllows } from "./tech";
import { dangerAllowed, dangerBonus } from "./vessel";
import { fieldOreMultiplier } from "./fields";
import { shopEffect } from "./prestige";
import type { BaseId, Bay, BayType, GameRules, GameState, GeneratorDef, GeneratorId, SpaceStation } from "./types";

/** The ship first, then the stations in the order they were built. */
export const basesOf = (state: GameState): BaseId[] => ["ship", ...state.stations.map((s) => s.id)];

export const stationById = (state: GameState, id: string): SpaceStation | undefined => state.stations.find((s) => s.id === id);

/** Natural slot type of a generator: solar panels, drones, or null (interior only). */
export function bayType(def: GeneratorDef | undefined): "solar" | "hangar" | null {
  if (!def) return null;
  if (def.mining) return "hangar";
  if (def.energy && def.energy > 0 && !def.consumes) return "solar";
  return null;
}

export const bayTypeOf = (rules: GameRules, kind: GeneratorId) => bayType(rules.generators.find((g) => g.id === kind));

/** Where a kind goes at a base: on the ship everything but solar is in the interior; stations take only solar and drones. */
export function slotTypeAt(rules: GameRules, base: BaseId, kind: GeneratorId): BayType | null {
  const natural = bayTypeOf(rules, kind);
  if (natural === "solar") return "solar";
  if (base === "ship") return rules.generators.some((g) => g.id === kind) ? "slot" : null;
  return natural === "hangar" ? "slot" : null;
}

export const bayKey = (base: BaseId, type: BayType, index: number): string => `${base}:${type}:${index}`;

const BASE_RE = /^(ship|s\d+)$/;

export function parseBayKey(key: string): { base: BaseId; type: BayType; index: number } | null {
  const [base, type, i] = key.split(":");
  if (!base || !BASE_RE.test(base) || (type !== "solar" && type !== "slot") || i === undefined || !/^\d+$/.test(i)) return null;
  return { base, type, index: Number(i) };
}

/** True for an interior slot with drones in it (their hangar). */
export function isHangar(rules: GameRules, key: string, bay: Bay | undefined): boolean {
  const k = parseBayKey(key);
  return !!k && !!bay && k.type === "slot" && bayTypeOf(rules, bay.kind) === "hangar";
}

export function baySlots(state: GameState, rules: GameRules, base: BaseId, type: BayType): number {
  const b = rules.bays;
  if (base === "ship") {
    if (type === "solar") return b.ship.solar + b.solarPerRing * (state.structures.solarRing ?? 0);
    return b.ship.slots + b.slotsPerExpansion * (state.structures.segment ?? 0) + shopEffect(state, rules, "shipSlots");
  }
  if (!stationById(state, base)) return 0;
  return type === "solar" ? b.station.solar : b.station.slots + (state.structures.stationExpansion ?? 0) + shopEffect(state, rules, "stationSlots");
}

export function bayKeys(state: GameState, rules: GameRules, base: BaseId, type: BayType): string[] {
  return Array.from({ length: baySlots(state, rules, base, type) }, (_, i) => bayKey(base, type, i));
}

export function baysOf(state: GameState, base: BaseId, type: BayType): [string, Bay][] {
  return Object.entries(state.bays).filter(([k]) => k.startsWith(`${base}:${type}:`));
}

/** Highest level of a slot: every slot and solar panel holds `maxLevel` units (the key is kept for callers). */
export function maxLevel(rules: GameRules, key?: string): number {
  void key;
  return rules.bays.maxLevel;
}

/** Units of a kind in slots (the ones that work). */
export function placedCount(state: GameState, kind: GeneratorId): number {
  let n = 0;
  for (const b of Object.values(state.bays)) if (b.kind === kind) n += b.level;
  return n;
}

// ---------- generations (Mk) ----------

/** Generation of a slot (1 = Mk I). It belongs to the slot, not to the units in it. */
export const slotMk = (state: GameState, key: string): number => state.slotMk[key] ?? 1;

/** Output factor of a slot from its generation: Mk n = factor^(n-1). */
export function genFactor(state: GameState, rules: GameRules, key: string): number {
  const mk = slotMk(state, key);
  // Drone veterans (inbox event): a lasting bonus on this slot for the rest of the system.
  const vet = 1 + (state.inbox.slotBonus[key] ?? 0);
  return (mk <= 1 ? 1 : rules.generations.factor ** (mk - 1)) * vet;
}

/** Units of a kind in slots, weighted by their slot's generation (what actually works). */
export function effectiveCount(state: GameState, rules: GameRules, kind: GeneratorId): number {
  let n = 0;
  for (const [key, b] of Object.entries(state.bays)) if (b.kind === kind) n += b.level * genFactor(state, rules, key);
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
  bays[pick] = prev ? { ...prev, level: prev.level + 1 } : { kind, level: 1, target: null };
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
    bays: { ...state.bays, [key]: prev ? { ...prev, level: prev.level + n } : { kind, level: n, target: null } },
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

/** Bonus of a slot (0..cap) before layout strength: a refinery gains per power distributor unit next door. */
export function slotBonus(state: GameState, rules: GameRules, key: string, bay: Bay | { kind: GeneratorId } | undefined = state.bays[key]): number {
  if (!bay || bay.kind !== "refinery") return 0;
  let b = 0;
  for (const n of slotNeighbours(key)) {
    const other = state.bays[n];
    if (other && isSupport(other.kind, rules)) b += rules.layout.distributorPerUnit * other.level * genFactor(state, rules, n);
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
  for (const [key, b] of Object.entries(state.bays)) if (b.kind === kind) extra += b.level * genFactor(state, rules, key) * slotBonus(state, rules, key, b);
  return extra * layoutStrength(state, rules);
}

/** Share of the working output a kind gains from its neighbours (for the UI). */
export function layoutShare(state: GameState, rules: GameRules, kind: GeneratorId): number {
  const placed = effectiveCount(state, rules, kind);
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
    if (!known || (known.base !== "ship" && !stationById(s, known.base)) || known.index >= baySlots(s, rules, known.base, known.type)) {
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
      const base = basesOf(s).find((b) => roomFor(s, rules, def.id, b));
      if (!base) {
        s.depot[def.id] = depotCount(s, def.id) + missing;
        break;
      }
      const key = roomFor(s, rules, def.id, base)!;
      const prev = s.bays[key];
      const n = Math.min(missing, maxLevel(rules, key) - (prev?.level ?? 0));
      s.bays[key] = prev ? { ...prev, level: prev.level + n } : { kind: def.id, level: n, target: legacyTarget(s, bayType(def), base) };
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
  for (const [k, b] of Object.entries(state.bays)) {
    const known = parseBayKey(k);
    if (!known || (known.base !== "ship" && !stationById(state, known.base)) || known.index >= baySlots(state, rules, known.base, known.type) || b.level > maxLevel(rules, k)) return false;
  }
  for (const def of rules.generators) {
    if (placedCount(state, def.id) + depotCount(state, def.id) !== (state.generators[def.id] ?? 0)) return false;
  }
  return true;
}

/** Older saves: ship drones keep mining the field the ship is parked at. */
function legacyTarget(state: GameState, type: "solar" | "hangar" | null, base: BaseId): string | null {
  if (type !== "hangar") return null;
  if (base !== "ship") return stationById(state, base)?.at ?? null;
  const at = state.ship.at;
  return !state.ship.travel && at?.startsWith("field:") && state.fields.scouted.includes(at.slice(6)) ? at : null;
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
    const ore = fieldOreMultiplier(state, rules, f);
    if ((f.radial ?? 0) > 0) return { ore: ore * rules.bays.outerField.ore * danger, crystals: Math.max(f.crystalRate, rules.bays.outerField.crystals) * danger };
    return { ore: ore * danger, crystals: f.crystalRate * danger };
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

// ---------- mining only on site ----------

/** Fields in a fixed ring along the belt (by their angle), so the neighbours never change while everything turns. */
export function fieldRing(rules: GameRules): string[] {
  return [...rules.fields].sort((a, b) => a.angleOffset - b.angleOffset).map((f) => f.id);
}

/** Steps between two fields along the ring (it is closed). */
export function ringDistance(rules: GameRules, a: string, b: string): number {
  const ring = fieldRing(rules);
  const i = ring.indexOf(a);
  const j = ring.indexOf(b);
  if (i < 0 || j < 0) return Infinity;
  const d = Math.abs(i - j);
  return Math.min(d, ring.length - d);
}

/** Drone range in ring steps: 0 = only the own place; research adds 1 per level. */
export function droneRange(state: GameState, rules: GameRules): number {
  return rules.tech.filter((n) => n.unlocks.kind === "droneRange" && state.tech.unlocked.includes(n.id)).length;
}

/** Where a base is: the ship where it is parked (null while flying), a station at its place. */
export function homeOf(state: GameState, base: BaseId): string | null {
  if (base === "ship") return state.ship.travel ? null : state.ship.at;
  return stationById(state, base)?.at ?? null;
}

/** Mining only on site: the own place, or (with range research) fields that many steps along the belt. */
export function inReach(state: GameState, rules: GameRules, base: BaseId, target: string): boolean {
  const home = homeOf(state, base);
  if (!home) return false;
  if (home === target) return true;
  const a = parseLocation(home);
  const b = parseLocation(target);
  if (a?.kind !== "field" || b?.kind !== "field") return false;
  return ringDistance(rules, a.id, b.id) <= droneRange(state, rules);
}

/** Can this drone slot mine at the target? Ship drones need the ship parked; everything must be in reach. */
export function canDeploy(state: GameState, rules: GameRules, key: string, target: string): boolean {
  const bay = state.bays[key];
  const k = parseBayKey(key);
  if (!bay || !k || !isHangar(rules, key, bay) || !inReach(state, rules, k.base, target)) return false;
  const y = targetYield(state, rules, target);
  if (!y) return false;
  if (parseLocation(target)?.kind === "planet" && !planetMiningAllowed(state, rules)) return false;
  return y.ore > 0 || y.crystals > 0;
}

export function deploy(state: GameState, rules: GameRules, key: string, target: string): GameState {
  if (!canDeploy(state, rules, key, target)) return state;
  const bay = state.bays[key]!;
  return { ...state, bays: { ...state.bays, [key]: { ...bay, target } } };
}

export function recall(state: GameState, key: string): GameState {
  const bay = state.bays[key];
  if (!bay?.target) return state;
  return { ...state, bays: { ...state.bays, [key]: { ...bay, target: null } } };
}

/** Departure: all ship drones come back on board. There is no mining without the ship. */
export function recallShipDrones(state: GameState): GameState {
  let changed = false;
  const bays = { ...state.bays };
  for (const [k, b] of Object.entries(bays)) {
    if (k.startsWith("ship:") && b.target) {
      bays[k] = { ...b, target: null };
      changed = true;
    }
  }
  return changed ? { ...state, bays } : state;
}

/** Drones working out of reach (older saves, a lost range) go home: recalled, never deleted. Same object if all is fine. */
export function recallOutOfReach(state: GameState, rules: GameRules): GameState {
  let bays: Record<string, Bay> | null = null;
  for (const [k, b] of Object.entries(state.bays)) {
    const base = parseBayKey(k)?.base;
    if (!b.target || !base || inReach(state, rules, base, b.target)) continue;
    bays ??= { ...state.bays };
    bays[k] = { ...b, target: null };
  }
  return bays ? { ...state, bays } : state;
}

/**
 * Where a deployed drone slot delivers: ship drones into the hold; station drones into the hold while the ship
 * is parked at their station, else into the station's containers.
 */
export function deliveryOf(state: GameState, key: string, bay: Bay): "hold" | { station: string } | null {
  if (!bay.target) return null;
  const base = parseBayKey(key)?.base;
  if (!base) return null;
  const parked = !state.ship.travel ? state.ship.at : null;
  if (base === "ship") return parked ? "hold" : null;
  const st = stationById(state, base);
  if (!st) return null;
  return parked === st.at ? "hold" : { station: st.id };
}
