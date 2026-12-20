import { geometryOf, parseLocation, planTravel, travel, type GameState, type ShipLocation, type SystemGeometry } from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { useGame } from "./store";

/** Geometry of the loaded game's system (the core caches it per seed). */
export function geometryFor(seed: number): SystemGeometry {
  return geometryOf(seed, rules);
}

/** Fuel and flight time to a location from where the ship is now. */
export function travelPlan(state: GameState, to: ShipLocation, now = Date.now()) {
  return planTravel(state, rules, to, now);
}

export function travelTo(to: ShipLocation): void {
  const s = useGame.getState().state;
  if (!s) return;
  const now = Date.now();
  useGame.setState({ state: travel(s, rules, to, now) });
}

export function locationName(state: GameState, loc: ShipLocation): string {
  const p = parseLocation(loc);
  if (!p) return loc;
  if (p.kind === "access") return t("ship.access");
  if (p.kind === "field") return t(rules.fields.find((f) => f.id === p.id)?.nameKey ?? p.id);
  if (p.kind === "station") return t("station.title");
  return geometryFor(state.systemSeed).system.planets.find((x) => x.id === p.id)?.name ?? p.id;
}
