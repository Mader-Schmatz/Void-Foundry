import { D, type Decimal } from "./decimal";
import type { GameState, GeneratorDef, ResourceId } from "./types";

/**
 * Global production multiplier. Generic hook for later boosts
 * (compute cores, upgrades, prestige); currently always 1.
 */
export function productionMultiplier(state: GameState): Decimal {
  void state;
  return D(1);
}

/** Production per second of one resource, summed over all generators. */
export function ratePerSecond(state: GameState, generators: readonly GeneratorDef[], resource: ResourceId): Decimal {
  let rate = D(0);
  for (const def of generators) {
    if (def.produces !== resource) continue;
    const owned = state.generators[def.id] ?? 0;
    if (owned > 0) rate = rate.add(D(def.baseRate).mul(owned));
  }
  return rate.mul(productionMultiplier(state));
}

export function generatorCost(def: GeneratorDef, owned: number): Decimal {
  return D(def.costGrowth).pow(owned).mul(def.baseCost);
}
