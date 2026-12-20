/**
 * Flights planned in the core: the distance comes from the map geometry (positions move with the clock),
 * so the core can work out fuel and flight time by itself (UI, tests and the flow bot use the same path).
 */
import { SystemGeometry } from "./geometry";
import { generateSystem } from "./system/generate";
import { flightPlan, startTravel } from "./ship";
import type { GameRules, GameState, ShipLocation } from "./types";

const cache = new Map<number, SystemGeometry>();

/** Geometry of a system seed (cached). */
export function geometryOf(seed: number, rules: GameRules): SystemGeometry {
  let g = cache.get(seed);
  if (!g) {
    g = new SystemGeometry(generateSystem(seed), rules.fields, rules.structures);
    cache.set(seed, g);
  }
  return g;
}

/** Distance in map units from where the ship is now to a place. */
export function travelDistance(state: GameState, rules: GameRules, to: ShipLocation, nowMs: number): number {
  return geometryOf(state.systemSeed, rules).distance(state, to, nowMs);
}

/** Fuel, flight time and emergency flag of a flight from here to `to`. */
export function planTravel(state: GameState, rules: GameRules, to: ShipLocation, nowMs: number) {
  return flightPlan(state, rules, travelDistance(state, rules, to, nowMs));
}

/** Starts a flight with the fuel and time the core works out. Same object if not possible. */
export function travel(state: GameState, rules: GameRules, to: ShipLocation, nowMs: number): GameState {
  const plan = planTravel(state, rules, to, nowMs);
  return startTravel(state, to, plan.durationMs, nowMs, plan.fuel);
}
