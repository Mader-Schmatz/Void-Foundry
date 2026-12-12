import { D } from "./decimal";
import { generatorCost, ratePerSecond } from "./production";
import { emptyClaudeState } from "./claude";
import { hashSeed } from "./rng";
import type { GameRules, GameState, GeneratorDef } from "./types";

/**
 * Advances the simulation by dtMs. Pure: returns a new state.
 * Production is linear in time, so one call handles any dt exactly
 * (offline progress uses the same path).
 */
export function step(state: GameState, dtMs: number, rules: GameRules): GameState {
  const dt = Math.max(0, Number.isFinite(dtMs) ? dtMs : 0);
  if (dt === 0) return state;
  const seconds = dt / 1000;
  const oreGain = ratePerSecond(state, rules, "ore").mul(seconds);
  return {
    ...state,
    lastTickAt: state.lastTickAt + dt,
    resources: { ...state.resources, ore: state.resources.ore.add(oreGain) },
    stats: { ...state.stats, producedOre: state.stats.producedOre.add(oreGain) },
  };
}

export function canBuy(state: GameState, def: GeneratorDef): boolean {
  const cost = generatorCost(def, state.generators[def.id] ?? 0);
  return state.resources[def.costResource].gte(cost);
}

/** Buys one generator. Returns the same state object if it is not affordable. */
export function buyGenerator(state: GameState, def: GeneratorDef): GameState {
  const owned = state.generators[def.id] ?? 0;
  const cost = generatorCost(def, owned);
  const have = state.resources[def.costResource];
  if (have.lt(cost)) return state;
  return {
    ...state,
    resources: { ...state.resources, [def.costResource]: have.sub(cost) },
    generators: { ...state.generators, [def.id]: owned + 1 },
  };
}

export function newGame(nowMs: number, startingOre: number, systemSeed = hashSeed(nowMs)): GameState {
  return {
    lastTickAt: nowMs,
    resources: { ore: D(startingOre), computeCores: D(0) },
    generators: {},
    stats: { producedOre: D(0) },
    claude: emptyClaudeState(),
    settings: { notifyWhenWaiting: false },
    systemSeed,
  };
}
