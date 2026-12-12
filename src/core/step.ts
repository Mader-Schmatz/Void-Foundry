import { emptyClaudeState } from "./claude";
import { D } from "./decimal";
import { generatorCost, isUnlocked, rates } from "./production";
import { hashSeed } from "./rng";
import type { GameRules, GameState, GeneratorDef } from "./types";

/** Longest span simulated in one piece; offline time is simulated in chunks of this size. */
export const MAX_CHUNK_MS = 60_000;

function stepChunk(state: GameState, dt: number, rules: GameRules): GameState {
  const seconds = dt / 1000;
  const r = rates(state, rules);
  const oreGain = r.ore * seconds;
  // Converters can only use ore that is actually there.
  const available = state.resources.ore.toNumber() + oreGain;
  const want = r.oreUse * seconds;
  const share = want > 0 ? Math.min(1, available / want) : 1;
  const oreUsed = want * share;
  const metalGain = r.metal * seconds * share;
  const crystalGain = r.crystals * seconds;

  let fields = state.fields;
  const end = state.lastTickAt + dt;
  if (fields.scouting && end >= fields.scouting.doneAt) {
    const id = fields.scouting.id;
    fields = { ...fields, scouting: null, scouted: fields.scouted.includes(id) ? fields.scouted : [...fields.scouted, id] };
  }

  return {
    ...state,
    lastTickAt: end,
    resources: {
      ...state.resources,
      ore: state.resources.ore.add(oreGain - oreUsed).max(0),
      metal: state.resources.metal.add(metalGain),
      crystals: state.resources.crystals.add(crystalGain),
    },
    stats: {
      producedOre: state.stats.producedOre.add(oreGain),
      producedMetal: state.stats.producedMetal.add(metalGain),
    },
    fields,
  };
}

/**
 * Advances the simulation by dtMs. Pure: returns a new state.
 * Long spans (offline progress) are split into chunks so converters and surveys stay accurate.
 */
export function step(state: GameState, dtMs: number, rules: GameRules): GameState {
  let remaining = Math.max(0, Number.isFinite(dtMs) ? dtMs : 0);
  if (remaining === 0) return state;
  let s = state;
  while (remaining > 0) {
    const dt = Math.min(remaining, MAX_CHUNK_MS);
    s = stepChunk(s, dt, rules);
    remaining -= dt;
  }
  return s;
}

export function canBuy(state: GameState, def: GeneratorDef): boolean {
  if (!isUnlocked(state, def)) return false;
  const cost = generatorCost(def, state.generators[def.id] ?? 0);
  return state.resources[def.cost.resource].gte(cost);
}

/** Buys one generator. Returns the same state object if it is not affordable or locked. */
export function buyGenerator(state: GameState, def: GeneratorDef): GameState {
  if (!canBuy(state, def)) return state;
  const owned = state.generators[def.id] ?? 0;
  const cost = generatorCost(def, owned);
  return {
    ...state,
    resources: { ...state.resources, [def.cost.resource]: state.resources[def.cost.resource].sub(cost) },
    generators: { ...state.generators, [def.id]: owned + 1 },
  };
}

export function newGame(nowMs: number, startingOre: number, systemSeed = hashSeed(nowMs), firstField = "alpha"): GameState {
  return {
    lastTickAt: nowMs,
    resources: { ore: D(startingOre), metal: D(0), crystals: D(0), computeCores: D(0) },
    generators: {},
    stats: { producedOre: D(0), producedMetal: D(0) },
    claude: emptyClaudeState(),
    settings: { notifyWhenWaiting: false },
    systemSeed,
    fields: { scouted: [firstField], active: firstField, scouting: null },
    story: { introSeen: false, log: [], read: 0 },
  };
}
