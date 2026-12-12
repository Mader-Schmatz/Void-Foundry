import { claudeBoost } from "./claude";
import { D, type Decimal } from "./decimal";
import type { GameRules, GameState, GeneratorDef, ResourceId } from "./types";

/** Global production multiplier: 1 + today's Claude boost. Later also upgrades and prestige. */
export function productionMultiplier(state: GameState, rules: GameRules): Decimal {
  return D(1 + claudeBoost(state.claude, rules.claude));
}

/** Production per second of one resource, summed over all generators. */
export function ratePerSecond(state: GameState, rules: GameRules, resource: ResourceId): Decimal {
  let rate = D(0);
  for (const def of rules.generators) {
    if (def.produces !== resource) continue;
    const owned = state.generators[def.id] ?? 0;
    if (owned > 0) rate = rate.add(D(def.baseRate).mul(owned));
  }
  return rate.mul(productionMultiplier(state, rules));
}

export function generatorCost(def: GeneratorDef, owned: number): Decimal {
  return D(def.costGrowth).pow(owned).mul(def.baseCost);
}
