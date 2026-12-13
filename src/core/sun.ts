/**
 * Distance to the star of the ship, the stations and the fields. Everything moves on circles, so these
 * distances never change over time: the core needs no clock for them.
 * Near the star solar panels give more energy; fields on the outer half of the belt give more ore.
 */
import { stationById, systemOf } from "./bays";
import { parseLocation } from "./ship";
import type { SystemDef } from "./system/generate";
import type { BaseId, FieldDef, GameRules, GameState, ShipLocation } from "./types";

export const beltMid = (system: SystemDef): number => (system.belt.inner + system.belt.outer) / 2;

/** Field distance from the star: the belt middle, moved across the belt by `radial`. */
export function fieldRadius(system: SystemDef, def: FieldDef): number {
  return beltMid(system) + (def.radial ?? 0) * ((system.belt.outer - system.belt.inner) / 2) * 0.8;
}

export function locationRadius(state: GameState, rules: GameRules, loc: ShipLocation): number {
  const system = systemOf(state);
  const p = parseLocation(loc);
  if (!p) return beltMid(system);
  switch (p.kind) {
    case "field": {
      const def = rules.fields.find((f) => f.id === p.id);
      return def ? fieldRadius(system, def) : beltMid(system);
    }
    case "planet": {
      const planet = system.planets.find((x) => x.id === p.id);
      return planet ? planet.orbitRadius - planet.radius - 14 : beltMid(system);
    }
    case "access":
      return Math.hypot(system.accessPoint.x, system.accessPoint.y) - 40;
    case "station":
      // Only in saves from before space stations, until they are adopted.
      return Math.hypot(system.start.x, system.start.y);
  }
}

/** Where a base is: a station at its place; the ship where it is parked (half way while flying). */
export function baseRadius(state: GameState, rules: GameRules, base: BaseId): number {
  if (base !== "ship") {
    const st = stationById(state, base);
    return st ? locationRadius(state, rules, st.at) : beltMid(systemOf(state));
  }
  const tr = state.ship.travel;
  if (tr) return (locationRadius(state, rules, tr.from) + locationRadius(state, rules, tr.to)) / 2;
  return state.ship.at ? locationRadius(state, rules, state.ship.at) : beltMid(systemOf(state));
}

/** Energy factor of the star: belt distance / distance, clamped (Julian, 2026-12-13: 0.5..2). */
export function sunFactor(state: GameState, rules: GameRules, base: BaseId): number {
  const r = Math.max(1, baseRadius(state, rules, base));
  const k = beltMid(systemOf(state)) / r;
  return Math.min(rules.bays.sun.max, Math.max(rules.bays.sun.min, k));
}

/** Energy of one solar panel with `level` units stacked, before the sun factor. */
export function panelEnergy(rules: GameRules, baseEnergy: number, level: number): number {
  return level <= 0 ? 0 : baseEnergy * Math.pow(rules.bays.solarGrowth, level - 1);
}

/** Outer half of the belt: more ore and a chance for crystals. */
export function isOuterField(def: FieldDef): boolean {
  return (def.radial ?? 0) > 0;
}
