import { planetLocation, shipAt } from "./ship";
import { D, type Decimal } from "./decimal";
import { meetsRequirement } from "./production";
import { techAllows } from "./tech";
import type { GameRules, GameState, PlanetKindId } from "./types";

export interface PlanetRef {
  id: string;
  kind: PlanetKindId;
  index: number;
}

export function outpostCost(rules: GameRules, planet: PlanetRef, level: number): Decimal {
  const c = rules.colonies.outpostCost;
  return D(c.growth).pow(level).mul(c.base * (1 + planet.index * c.perIndex));
}

export function tradePostCost(rules: GameRules, planet: PlanetRef): Decimal {
  const c = rules.colonies.tradePostCost;
  return D(c.base * (1 + planet.index * c.perIndex));
}

export function planetsReachable(state: GameState, rules: GameRules): boolean {
  return meetsRequirement(state, rules.colonies.requires) && techAllows(state, rules, (u) => u.kind === "colonies");
}

export function tradePostsAllowed(state: GameState, rules: GameRules): boolean {
  return techAllows(state, rules, (u) => u.kind === "tradePosts");
}

export function canBuildOutpost(state: GameState, rules: GameRules, planet: PlanetRef): boolean {
  const level = state.planets[planet.id]?.outpost ?? 0;
  if (!shipAt(state, planetLocation(planet.id))) return false;
  if (!planetsReachable(state, rules) || level >= rules.colonies.outpostMaxLevel) return false;
  return state.resources[rules.colonies.outpostCost.resource].gte(outpostCost(rules, planet, level));
}

/** Founds or expands the outpost on a planet. */
export function buildOutpost(state: GameState, rules: GameRules, planet: PlanetRef): GameState {
  if (!canBuildOutpost(state, rules, planet)) return state;
  const colony = state.planets[planet.id] ?? { kind: planet.kind, index: planet.index, outpost: 0, tradePost: false };
  const res = rules.colonies.outpostCost.resource;
  return {
    ...state,
    resources: { ...state.resources, [res]: state.resources[res].sub(outpostCost(rules, planet, colony.outpost)) },
    planets: { ...state.planets, [planet.id]: { ...colony, outpost: colony.outpost + 1 } },
  };
}

export function canBuildTradePost(state: GameState, rules: GameRules, planet: PlanetRef): boolean {
  const colony = state.planets[planet.id];
  if (!colony || colony.outpost < 1 || colony.tradePost || !tradePostsAllowed(state, rules)) return false;
  if (!shipAt(state, planetLocation(planet.id))) return false;
  return state.resources[rules.colonies.tradePostCost.resource].gte(tradePostCost(rules, planet));
}

export function buildTradePost(state: GameState, rules: GameRules, planet: PlanetRef): GameState {
  if (!canBuildTradePost(state, rules, planet)) return state;
  const res = rules.colonies.tradePostCost.resource;
  return {
    ...state,
    resources: { ...state.resources, [res]: state.resources[res].sub(tradePostCost(rules, planet)) },
    planets: { ...state.planets, [planet.id]: { ...state.planets[planet.id]!, tradePost: true } },
  };
}

export function outpostCount(state: GameState): number {
  return Object.values(state.planets).filter((c) => c.outpost > 0).length;
}

/** Credits multiplier from planetary trade posts. */
export function tradePostMultiplier(state: GameState, rules: GameRules): number {
  return 1 + Object.values(state.planets).filter((c) => c.tradePost).length * rules.colonies.tradePostBonus;
}
