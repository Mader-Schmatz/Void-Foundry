import { claudeBoost } from "./claude";
import { tradePostMultiplier } from "./colonies";
import { D, type Decimal } from "./decimal";
import { buffFactor } from "./inbox";
import { baysInSync, bayType, deliveryOf, effectiveCount, genFactor, layoutExtra, parseBayKey, placedCount, syncBays, targetYield } from "./bays";
import { panelEnergy, sunFactor } from "./sun";
import { miningBonus } from "./vessel";
import { placePriceFactor } from "./stations";
import { stardustBonus } from "./prestige";
import { concessionBonus } from "./concessions";
import { achievementBonus } from "./achievements";
import { systemEffects } from "./systems";
import type { GameRules, GameState, GeneratorDef, Requirement, UpgradeTarget } from "./types";
import type { StorageStacks } from "./storage";

/** Global production multiplier: 1 + today's Claude boost + station bonuses. */
export function productionMultiplier(state: GameState, rules: GameRules, withClaude = true): number {
  let bonus = withClaude ? claudeBoost(state.claude, rules.claude) : 0;
  for (const def of rules.structures) {
    const level = state.structures[def.id] ?? 0;
    if (level > 0 && def.effect.kind === "productionBonus") bonus += def.effect.perLevel * level;
  }
  // Every space station adds to production.
  bonus += rules.station.productionPerStation * state.stations.length;
  bonus += achievementBonus(state, rules, "production");
  bonus += concessionBonus(state, rules);
  return (1 + bonus) * (rules.difficulty[state.difficulty]?.production ?? 1) * stardustBonus(state, rules);
}

/** Product of bought upgrade multipliers for one target. */
export function upgradeMultiplier(state: GameState, rules: GameRules, target: UpgradeTarget): number {
  let m = 1;
  for (const u of rules.upgrades) if (u.effect.kind === "multiplier" && u.effect.target === target && state.upgrades.includes(u.id)) m *= u.effect.value;
  // Achievement boni (M11) add up and sit on top of the upgrades.
  return m * (1 + achievementBonus(state, rules, target));
}

export function meetsRequirement(state: GameState, req: Requirement | undefined): boolean {
  if (!req) return true;
  switch (req.kind) {
    case "structure":
      return (state.structures[req.structure] ?? 0) >= req.level;
    case "produced":
      return (req.resource === "ore" ? state.stats.producedOre : state.stats.producedMetal).gte(req.amount);
    case "generator":
      return (state.generators[req.generator] ?? 0) >= req.count;
    case "stations":
      return state.stations.length >= req.count;
    case "deals":
      return (state.meta.characters[req.character]?.deals ?? 0) >= req.count;
  }
}


export interface EnergyBalance {
  supply: number;
  demand: number;
  /** Share of demand that is covered (0..1); consumers run at this efficiency. */
  efficiency: number;
}

export function energyBalance(input: GameState, rules: GameRules): EnergyBalance {
  const state = baysInSync(input, rules) ? input : syncBays(input, rules);
  let supply = 0;
  let demand = 0;
  // Solar panels: stronger per level, and stronger the closer their base is to the star.
  const solarM = systemEffects(state, rules).solar * buffFactor(state, "solar") * (1 + achievementBonus(state, rules, "solar"));
  for (const [key, bay] of Object.entries(state.bays)) {
    const def = rules.generators.find((g) => g.id === bay.kind);
    const k = parseBayKey(key);
    if (!def?.energy || def.energy <= 0 || !k || bayType(def) !== "solar") continue;
    supply += panelEnergy(rules, def.energy, bay.level) * genFactor(state, rules, key) * sunFactor(state, rules, k.base) * solarM;
  }
  // Only units in a slot work; the depot just keeps them.
  for (const def of rules.generators) {
    const active = effectiveCount(state, rules, def.id);
    if (!def.energy || def.energy > 0 || active === 0) continue;
    demand -= def.energy * active;
  }
  for (const c of Object.values(state.planets)) {
    const out = rules.colonies.kinds[c.kind]?.output;
    if (out?.resource === "energy") supply += out.rate * c.outpost;
  }
  return { supply, demand, efficiency: demand === 0 ? 1 : Math.min(1, supply / demand) };
}

export interface Rates {
  ore: number;
  metal: number;
  crystals: number;
  /** Metal (or other goods) trade stations want to sell per second, and credits per unit. */
  trade: { resource: string; rate: number; price: number }[];
  /** Credits produced directly (settlements), apart from trade. */
  credits: number;
  /** Ore that converters would like to use per second (at current efficiency). */
  oreUse: number;
  /** Part of ore and crystals the drones bring into the hold (included in ore/crystals). */
  mined: { ore: number; crystals: number };
  /** Drone output that goes into a station's containers (not in ore/crystals). */
  away: { station: string; ore: number; crystals: number }[];
  /** Drones deployed somewhere, by target (for the map and the close-up). */
  deployed: Record<string, number>;
  energy: EnergyBalance;
  /** Foundries (M12): alloy per second and the metal and crystals that takes (if they are there). */
  alloy: number;
  alloyUse: { metal: number; crystals: number };
}

/** Rates per second at the current state (assuming inputs are available). */
export function rates(input: GameState, rules: GameRules): Rates {
  // Generator counts are the truth; slots follow them (older saves, purchases from elsewhere).
  const state = baysInSync(input, rules) ? input : syncBays(input, rules);
  const mult = productionMultiplier(state, rules);
  const energy = energyBalance(state, rules);
  const r: Rates = { ore: 0, metal: 0, crystals: 0, credits: 0, oreUse: 0, energy, trade: [], mined: { ore: 0, crystals: 0 }, away: [], deployed: {}, alloy: 0, alloyUse: { metal: 0, crystals: 0 } };
  const fx = systemEffects(state, rules);
  const oreM = mult * upgradeMultiplier(state, rules, "ore") * fx.ore;
  const metalM = mult * upgradeMultiplier(state, rules, "metal");
  const crystalM = mult * upgradeMultiplier(state, rules, "crystals") * fx.crystals;
  const creditM = upgradeMultiplier(state, rules, "credits");
  for (const def of rules.generators) {
    // Only units in a slot work; the depot just keeps them.
    if (placedCount(state, def.id) === 0) continue;
    const owned = effectiveCount(state, rules, def.id);
    const eff = def.energy && def.energy < 0 ? energy.efficiency : 1;
    if (def.mining) {
      // Drones mine only where a hangar deployed them.
      for (const [key, bay] of Object.entries(state.bays)) {
        if (bay.kind !== def.id || !bay.target) continue;
        const y = targetYield(state, rules, bay.target);
        const dest = deliveryOf(state, key, bay);
        if (!y || !dest) continue;
        const units = bay.level * genFactor(state, rules, key);
        const ore = (def.produces?.rate ?? 0) * units * oreM * y.ore * miningBonus(state, rules) * buffFactor(state, "field", bay.target);
        const crystals = units * y.crystals * crystalM;
        r.deployed[bay.target] = (r.deployed[bay.target] ?? 0) + bay.level;
        if (dest === "hold") {
          r.ore += ore;
          r.crystals += crystals;
          r.mined.ore += ore;
          r.mined.crystals += crystals;
        } else {
          r.away.push({ station: dest.station, ore, crystals });
        }
      }
    } else if (def.smelts) {
      const units = owned * eff;
      r.alloy += def.smelts.rate * units * mult;
      r.alloyUse.metal += def.smelts.metal * units;
      r.alloyUse.crystals += def.smelts.crystals * units;
    } else if (def.consumes && def.produces) {
      // Placement (solar and drones next door) adds throughput on top, outside the multipliers.
      const extra = layoutExtra(state, rules, def.id);
      r.oreUse += def.consumes.rate * (owned + extra) * eff;
      if (def.produces.resource === "metal") r.metal += (def.produces.rate * owned * metalM + def.produces.rate * extra) * eff;
    } else if (def.produces) {
      const base = def.produces.rate * owned * eff;
      if (def.produces.resource === "ore") r.ore += base * oreM;
      if (def.produces.resource === "metal") r.metal += base * metalM;
      if (def.produces.resource === "crystals") r.crystals += base * crystalM;
    }
  }
  // Planet outposts: output depends on the planet type.
  let colonyCredits = 0;
  for (const c of Object.values(state.planets)) {
    const out = rules.colonies.kinds[c.kind]?.output;
    if (!out || c.outpost === 0) continue;
    const amount = out.rate * c.outpost;
    if (out.resource === "ore") r.ore += amount * oreM;
    else if (out.resource === "metal") r.metal += amount * metalM;
    else if (out.resource === "crystals") r.crystals += amount * crystalM;
    else if (out.resource === "credits") colonyCredits += amount * mult;
  }
  const tradeM = creditM * tradePostMultiplier(state, rules);
  for (const def of rules.structures) {
    const level = state.structures[def.id] ?? 0;
    if (level > 0 && def.effect.kind === "trade") {
      if (!state.trade.at) continue;
      r.trade.push({ resource: def.effect.resource, rate: def.effect.ratePerLevel * level, price: def.effect.price * tradeM * placePriceFactor(state, rules, def.effect.resource) });
    }
  }
  r.credits = colonyCredits * tradeM;
  return r;
}

export function generatorCost(def: GeneratorDef, owned: number): Decimal {
  return D(def.cost.growth).pow(owned).mul(def.cost.base);
}

export function isUnlocked(state: GameState, def: GeneratorDef): boolean {
  if (def.requiresDeals && (state.meta.characters[def.requiresDeals.character]?.deals ?? 0) < def.requiresDeals.count) return false;
  return !def.requires || (state.generators[def.requires.generator] ?? 0) >= def.requires.count;
}

/** Offline cap including research/licence upgrades. */
export function offlineCapMs(state: GameState, rules: GameRules, baseMs: number): number {
  let hours = 0;
  for (const u of rules.upgrades) if (u.effect.kind === "offlineCap" && state.upgrades.includes(u.id)) hours += u.effect.hours;
  return baseMs + hours * 3_600_000;
}

/**
 * Ore per second that a station's own drones mine, wherever they deliver right now and without the Claude boost,
 * so the container size does not change with the day's coding.
 */
export function stationOutput(state: GameState, rules: GameRules, stationId: string): number {
  const oreM = productionMultiplier(state, rules, false) * upgradeMultiplier(state, rules, "ore") * systemEffects(state, rules).ore;
  let ore = 0;
  for (const [key, bay] of Object.entries(state.bays)) {
    if (!bay.target || parseBayKey(key)?.base !== stationId) continue;
    const def = rules.generators.find((g) => g.id === bay.kind);
    if (!def?.mining) continue;
    const y = targetYield(state, rules, bay.target);
    if (y) ore += (def.produces?.rate ?? 0) * bay.level * genFactor(state, rules, key) * oreM * y.ore * miningBonus(state, rules);
  }
  return ore;
}

/**
 * Stack size per container kind at a station: its 4 start slots hold `bufferSeconds` of its output, at least the
 * kind's own stack. Complex containers use the same stack. Fewer drones shrink it; stored goods always stay.
 */
export function stationStacks(state: GameState, rules: GameRules, stationId: string): StorageStacks {
  const k = rules.storage.kinds;
  const perSlot = Math.ceil((stationOutput(state, rules, stationId) * rules.storage.bufferSeconds) / k.simple.startSlots);
  return { simple: Math.max(k.simple.stack, perSlot), complex: Math.max(k.complex.stack, perSlot) };
}
