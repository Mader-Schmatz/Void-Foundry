import { D, type Decimal } from "./decimal";
import { meetsRequirement } from "./production";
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

export function canBuyUpgrade(state: GameState, def: UpgradeDef): boolean {
  if (state.upgrades.includes(def.id) || !meetsRequirement(state, def.requires)) return false;
  return state.resources[def.cost.resource].gte(def.cost.amount);
}

export function buyUpgrade(state: GameState, def: UpgradeDef): GameState {
  if (!canBuyUpgrade(state, def)) return state;
  return {
    ...state,
    resources: { ...state.resources, [def.cost.resource]: state.resources[def.cost.resource].sub(def.cost.amount) },
    upgrades: [...state.upgrades, def.id],
  };
}
