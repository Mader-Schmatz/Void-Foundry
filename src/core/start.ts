/**
 * Safe start (Julian, 2026-12-19): nobody may get stuck before the first drone. While the player owns no drone at
 * all, Aurex tops the ore in the hold up to what the first steps cost: a survey (if no field is known yet), the drone
 * blueprint (if not researched and not on its way) and the first drone. It cannot be farmed: it never gives more than
 * that, and once any drone exists it stops for good (drones are never lost).
 */
import { generatorCost } from "./production";
import { nodeFor, techCost } from "./tech";
import type { GameRules, GameState } from "./types";

const DRONES = ["miningDrone", "heavyDrone"];

/** Ore the first steps still need, or 0 if the player has drones (or the aid is off). */
export function starterAidNeed(state: GameState, rules: GameRules): number {
  if (!rules.start.aid || DRONES.some((id) => (state.generators[id] ?? 0) > 0)) return 0;
  const drone = rules.generators.find((g) => g.id === "miningDrone");
  if (!drone || drone.cost.resource !== "ore") return 0;
  let need = generatorCost(drone, 0).toNumber();
  const node = nodeFor(rules, (u) => u.kind === "generator" && u.id === drone.id);
  const researched = !node || state.tech.unlocked.includes(node.id) || state.tech.probe?.node === node.id;
  if (node && !researched && node.cost.resource === "ore") need += techCost(state, rules, node);
  if (state.fields.scouted.length === 0 && !state.fields.scouting) {
    const surveys = rules.fields.map((f) => f.survey).filter((x): x is NonNullable<typeof x> => !!x && x.resource === "ore");
    if (surveys.length > 0) need += Math.min(...surveys.map((x) => x.amount));
  }
  return need;
}

/** Tops the ore up to the need. Same object if nothing is missing. */
export function applyStarterAid(state: GameState, rules: GameRules): GameState {
  const need = starterAidNeed(state, rules);
  const have = state.resources.ore.toNumber();
  if (need <= 0 || have >= need) return state;
  return {
    ...state,
    resources: { ...state.resources, ore: state.resources.ore.add(need - have) },
    stats: { ...state.stats, aid: state.stats.aid + 1 },
  };
}
