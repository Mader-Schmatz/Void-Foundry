import { generateSystem, parseLocation, startTravel, travelMs, type GameState, type ShipLocation, type SystemDef } from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { SystemGeometry } from "./map/geometry";
import { useGame } from "./store";

let cache: { seed: number; system: SystemDef; geo: SystemGeometry } | null = null;

export function geometryFor(seed: number): SystemGeometry {
  if (cache?.seed !== seed) {
    const system = generateSystem(seed);
    cache = { seed, system, geo: new SystemGeometry(system, rules.fields, rules.structures) };
  }
  return cache.geo;
}

/** Flight time to a location from where the ship is now. */
export function travelTime(state: GameState, to: ShipLocation, now = Date.now()): number {
  return travelMs(rules, geometryFor(state.systemSeed).distance(state, to, now));
}

export function travelTo(to: ShipLocation): void {
  const s = useGame.getState().state;
  if (!s) return;
  const now = Date.now();
  useGame.setState({ state: startTravel(s, to, travelTime(s, to, now), now) });
}

export function locationName(state: GameState, loc: ShipLocation): string {
  const p = parseLocation(loc);
  if (!p) return loc;
  if (p.kind === "access") return t("ship.access");
  if (p.kind === "field") return t(rules.fields.find((f) => f.id === p.id)?.nameKey ?? p.id);
  if (p.kind === "station") return t(rules.structures.find((s) => s.id === p.id)?.nameKey ?? p.id);
  return geometryFor(state.systemSeed).system.planets.find((x) => x.id === p.id)?.name ?? p.id;
}
