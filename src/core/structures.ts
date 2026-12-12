import { D, type Decimal } from "./decimal";
import { meetsRequirement, upgradeMultiplier } from "./production";
import { tradePostMultiplier } from "./colonies";
import { shipAt, stationLocation } from "./ship";
import { techAllows } from "./tech";
import type { GameRules, GameState, StructureDef, UpgradeDef } from "./types";

export function structureCost(def: StructureDef, level: number): Decimal {
  return D(def.cost.growth).pow(level).mul(def.cost.base);
}

/** Further levels are built in the build menu; level 1 comes from the tech tree (if the tree gates it). */
export function canBuildStructure(state: GameState, def: StructureDef, rules?: GameRules): boolean {
  const level = state.structures[def.id] ?? 0;
  if (level >= def.maxLevel || !meetsRequirement(state, def.requires)) return false;
  if (rules && !techAllows(state, rules, (u) => u.kind === "structure" && u.id === def.id)) return false;
  return state.resources[def.cost.resource].gte(structureCost(def, level));
}

/** Builds the structure or raises its level by one. */
export function buildStructure(state: GameState, def: StructureDef, rules?: GameRules): GameState {
  if (!canBuildStructure(state, def, rules)) return state;
  const level = state.structures[def.id] ?? 0;
  const cost = structureCost(def, level);
  return {
    ...state,
    resources: { ...state.resources, [def.cost.resource]: state.resources[def.cost.resource].sub(cost) },
    structures: { ...state.structures, [def.id]: level + 1 },
  };
}

export function canBuyUpgrade(state: GameState, def: UpgradeDef, rules?: GameRules): boolean {
  if (state.upgrades.includes(def.id) || !meetsRequirement(state, def.requires)) return false;
  if (rules && !techAllows(state, rules, (u) => u.kind === "upgrade" && u.id === def.id)) return false;
  return state.resources[def.cost.resource].gte(def.cost.amount);
}

export function buyUpgrade(state: GameState, def: UpgradeDef, rules?: GameRules): GameState {
  if (!canBuyUpgrade(state, def, rules)) return state;
  return {
    ...state,
    resources: { ...state.resources, [def.cost.resource]: state.resources[def.cost.resource].sub(def.cost.amount) },
    upgrades: [...state.upgrades, def.id],
  };
}

/** Price per unit when selling by hand at a trade station (same as the automatic trade). */
export function stationPrice(state: GameState, rules: GameRules, def: StructureDef): number {
  if (def.effect.kind !== "trade") return 0;
  return def.effect.price * upgradeMultiplier(state, rules, "credits") * tradePostMultiplier(state, rules);
}

/** Sells a share (0..1) of the station's good from the hold. Only while docked at the station. */
export function sellAtStation(state: GameState, rules: GameRules, def: StructureDef, share: number): GameState {
  if (def.effect.kind !== "trade" || (state.structures[def.id] ?? 0) === 0 || !shipAt(state, stationLocation(def.id))) return state;
  const res = def.effect.resource;
  const amount = Math.floor(state.resources[res].toNumber() * Math.min(1, Math.max(0, share)));
  if (amount <= 0) return state;
  return {
    ...state,
    resources: { ...state.resources, [res]: state.resources[res].sub(amount), credits: state.resources.credits.add(amount * stationPrice(state, rules, def)) },
  };
}
