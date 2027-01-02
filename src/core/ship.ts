import { recallShipDrones } from "./bays";
import { systemEffects } from "./systems";
import { dangerAllowed } from "./vessel";
import type { GameRules, GameState, ShipLocation } from "./types";

export const fieldLocation = (id: string): ShipLocation => `field:${id}`;
export const planetLocation = (id: string): ShipLocation => `planet:${id}`;
export const stationLocation = (id: string): ShipLocation => `station:${id}`;
/** The Aurex access point at the system edge: where the ship arrives. */
export const ACCESS_LOCATION: ShipLocation = "access:aurex";

export function parseLocation(loc: ShipLocation): { kind: "field" | "planet" | "station" | "access"; id: string } | null {
  const i = loc.indexOf(":");
  const kind = loc.slice(0, i);
  if (i < 0 || (kind !== "field" && kind !== "planet" && kind !== "station" && kind !== "access")) return null;
  return { kind, id: loc.slice(i + 1) };
}

export const shipAt = (state: GameState, loc: ShipLocation): boolean => state.ship.at === loc;

/** True while the ship is parked at the field the drones work in: ore goes straight into the hold. */
export function shipAtActiveField(state: GameState): boolean {
  return state.fields.active !== "" && state.ship.at === fieldLocation(state.fields.active);
}

/** Travel time in ms for a distance in map units. */
export function travelMs(rules: GameRules, distance: number): number {
  return Math.max(rules.storage.minTravelSeconds, distance / rules.storage.shipSpeed) * 1000;
}

/** Only known places: scouted fields, planets, built stations. */
export function canTravel(state: GameState, to: ShipLocation, rules?: GameRules): boolean {
  if (state.ship.travel || state.ship.at === to) return false;
  const p = parseLocation(to);
  if (!p) return false;
  // Dangerous fields need enough defence.
  if (p.kind === "field") return state.fields.scouted.includes(p.id) && (!rules || dangerAllowed(state, rules, rules.fields.find((f) => f.id === p.id)));
  // Station places are only in saves from before space stations.
  if (p.kind === "station") return false;
  return true;
}

/** Weight of the ship in tonnes: hull, units in its slots, extensions and installed modules. */
export function shipMass(state: GameState, rules: GameRules): number {
  const m = rules.mass;
  let t = m.hull;
  for (const [key, bay] of Object.entries(state.bays)) if (key.startsWith("ship:")) t += (m.perUnit[bay.kind] ?? 0) * bay.level;
  for (const [id, per] of Object.entries(m.perStructureLevel)) t += per * (state.structures[id] ?? 0);
  return t + m.perModule * state.vessel.modules.length;
}

/** Ore a flight over this distance burns: more for a heavier ship, by the square root of its weight. */
export function travelFuel(state: GameState, rules: GameRules, distance: number): number {
  const f = rules.storage.fuel;
  return Math.ceil((Math.max(0, distance) / f.distancePerOre) * Math.sqrt(shipMass(state, rules) / rules.mass.reference));
}

/** Places where the ship refuels for free: the Aurex access point, own space stations, the trade station. */
export function freeFuelAt(state: GameState, at: ShipLocation | null): boolean {
  return !!at && (at === ACCESS_LOCATION || state.stations.some((s) => s.at === at) || state.trade.at === at);
}

/** Fuel and time of a flight: with too little ore in the hold the emergency drive is free but slower. */
export function flightPlan(state: GameState, rules: GameRules, distance: number): { fuel: number; durationMs: number; emergency: boolean } {
  // Free at the access point, own space stations and the trade station.
  const at = state.ship.travel ? null : state.ship.at;
  const fuel = freeFuelAt(state, at) ? 0 : travelFuel(state, rules, distance);
  const durationMs = travelMs(rules, distance) * systemEffects(state, rules).travel;
  if (state.resources.ore.gte(fuel)) return { fuel, durationMs, emergency: false };
  return { fuel: 0, durationMs: durationMs * rules.storage.fuel.emergencySlowdown, emergency: true };
}

/** The UI measures the distance on the map; the core only keeps the times, so arrival also happens offline. Fuel is paid at departure. */
export function startTravel(state: GameState, to: ShipLocation, durationMs: number, nowMs: number, fuel = 0): GameState {
  if (!canTravel(state, to) || !state.ship.at || state.resources.ore.lt(fuel)) return state;
  return {
    ...recallShipDrones(state),
    resources: fuel > 0 ? { ...state.resources, ore: state.resources.ore.sub(fuel) } : state.resources,
    ship: { at: null, travel: { from: state.ship.at, to, departAt: nowMs, arriveAt: nowMs + Math.max(0, durationMs) } },
  };
}

/** Arrival: at a scouted field the drones move there too. */
export function finishTravel(state: GameState, atMs: number): GameState {
  const tr = state.ship.travel;
  if (!tr || atMs < tr.arriveAt) return state;
  const p = parseLocation(tr.to);
  const fields = p?.kind === "field" && state.fields.scouted.includes(p.id) ? { ...state.fields, active: p.id } : state.fields;
  return { ...state, fields, ship: { at: tr.to, travel: null } };
}

/** 0..1 along the current trip, null when parked. */
export function travelProgress(state: GameState, nowMs: number): number | null {
  const tr = state.ship.travel;
  if (!tr) return null;
  const span = tr.arriveAt - tr.departAt;
  return span <= 0 ? 1 : Math.min(1, Math.max(0, (nowMs - tr.departAt) / span));
}
