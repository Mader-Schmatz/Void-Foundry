import { claudeBoost } from "./claude";
import { D, type Decimal } from "./decimal";
import type { FieldDef, GameRules, GameState, GeneratorDef } from "./types";

/** Global production multiplier: 1 + today's Claude boost. Later also upgrades and prestige. */
export function productionMultiplier(state: GameState, rules: GameRules): number {
  return 1 + claudeBoost(state.claude, rules.claude);
}

export function activeField(state: GameState, rules: GameRules): FieldDef | undefined {
  return rules.fields.find((f) => f.id === state.fields.active) ?? rules.fields[0];
}

export interface EnergyBalance {
  supply: number;
  demand: number;
  /** Share of demand that is covered (0..1); consumers run at this efficiency. */
  efficiency: number;
}

export function energyBalance(state: GameState, rules: GameRules): EnergyBalance {
  let supply = 0;
  let demand = 0;
  for (const def of rules.generators) {
    const owned = state.generators[def.id] ?? 0;
    if (!def.energy || owned === 0) continue;
    if (def.energy > 0) supply += def.energy * owned;
    else demand -= def.energy * owned;
  }
  return { supply, demand, efficiency: demand === 0 ? 1 : Math.min(1, supply / demand) };
}

export interface Rates {
  ore: number;
  metal: number;
  crystals: number;
  /** Ore that converters would like to use per second (at current efficiency). */
  oreUse: number;
  energy: EnergyBalance;
}

/** Rates per second at the current state (assuming inputs are available). */
export function rates(state: GameState, rules: GameRules): Rates {
  const mult = productionMultiplier(state, rules);
  const field = activeField(state, rules);
  const energy = energyBalance(state, rules);
  const r: Rates = { ore: 0, metal: 0, crystals: 0, oreUse: 0, energy };
  for (const def of rules.generators) {
    const owned = state.generators[def.id] ?? 0;
    if (owned === 0) continue;
    const eff = def.energy && def.energy < 0 ? energy.efficiency : 1;
    if (def.mining) {
      r.ore += (def.produces?.rate ?? 0) * owned * mult * (field?.oreMultiplier ?? 1);
      r.crystals += owned * (field?.crystalRate ?? 0) * mult;
    } else if (def.consumes && def.produces) {
      r.oreUse += def.consumes.rate * owned * eff;
      if (def.produces.resource === "metal") r.metal += def.produces.rate * owned * eff * mult;
    } else if (def.produces) {
      const amount = def.produces.rate * owned * eff * mult;
      if (def.produces.resource === "ore") r.ore += amount;
      if (def.produces.resource === "metal") r.metal += amount;
      if (def.produces.resource === "crystals") r.crystals += amount;
    }
  }
  return r;
}

export function generatorCost(def: GeneratorDef, owned: number): Decimal {
  return D(def.cost.growth).pow(owned).mul(def.cost.base);
}

export function isUnlocked(state: GameState, def: GeneratorDef): boolean {
  return !def.requires || (state.generators[def.requires.generator] ?? 0) >= def.requires.count;
}
