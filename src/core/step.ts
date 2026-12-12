import { emptyClaudeState } from "./claude";
import { D } from "./decimal";
import { generatorCost, isUnlocked, rates } from "./production";
import { hashSeed } from "./rng";
import { finishProbe, techAllows } from "./tech";
import { finishTravel } from "./ship";
import { depositInto, storageStacks } from "./storage";
import { hasRoom, placeOne, syncPlatform } from "./platform";
import { bayType, baysInSync, hasBayRoom, parseBayKey, placeInBay } from "./bays";
import { applyServices, depositNexus, newStation, refreshContracts, syncNexusStorage } from "./nexus";
import { DEFAULT_SETTINGS } from "./settings";
import type { BaseId, Difficulty, GameRules, GameState, GeneratorDef } from "./types";


/** Longest span simulated in one piece; offline time is simulated in chunks of this size. */
export const MAX_CHUNK_MS = 60_000;

function stepChunk(input: GameState, dt: number, rules: GameRules): GameState {
  const state = baysInSync(input, rules) ? input : syncPlatform(input, rules);
  const seconds = dt / 1000;
  const r = rates(state, rules);
  // Drones deployed elsewhere fill the storage there (a field's storage or the Nexus containers);
  // what does not fit stays in the rock.
  let storages = state.storages;
  let nexusStorage = state.nexusStorage;
  const stacks = storageStacks(rules);
  for (const a of r.away) {
    if (a.dest === "nexus") {
      nexusStorage = depositNexus(depositNexus(nexusStorage, stacks, "ore", a.ore * seconds).list, stacks, "crystals", a.crystals * seconds).list;
    } else {
      const here = storages[a.dest.field];
      if (!here) continue;
      const x = depositInto(here, stacks, "ore", a.ore * seconds);
      const y = depositInto(x.storage, stacks, "crystals", a.crystals * seconds);
      storages = { ...storages, [a.dest.field]: y.storage };
    }
  }
  const oreGain = r.ore * seconds;
  // Converters can only use ore that is actually there.
  const available = state.resources.ore.toNumber() + oreGain;
  const want = r.oreUse * seconds;
  const share = want > 0 ? Math.min(1, available / want) : 1;
  const oreUsed = want * share;
  const metalGain = r.metal * seconds * share;
  const crystalGain = r.crystals * seconds;

  // Trade stations sell what is in stock after production; never more than there is.
  const stock: Record<string, number> = {
    ore: state.resources.ore.toNumber() + oreGain - oreUsed,
    metal: state.resources.metal.toNumber() + metalGain,
    crystals: state.resources.crystals.toNumber() + crystalGain,
  };
  const sold: Record<string, number> = { ore: 0, metal: 0, crystals: 0 };
  let creditGain = r.credits * seconds;
  for (const tr of r.trade) {
    const avail = Math.max(0, (stock[tr.resource] ?? 0) - (sold[tr.resource] ?? 0));
    const amount = Math.min(avail, tr.rate * seconds);
    sold[tr.resource] = (sold[tr.resource] ?? 0) + amount;
    creditGain += amount * tr.price;
  }

  let fields = state.fields;
  const end = state.lastTickAt + dt;
  if (fields.scouting && end >= fields.scouting.doneAt) {
    const id = fields.scouting.id;
    fields = { ...fields, scouting: null, scouted: fields.scouted.includes(id) ? fields.scouted : [...fields.scouted, id] };
  }

  const next: GameState = {
    ...state,
    lastTickAt: end,
    resources: {
      ...state.resources,
      ore: state.resources.ore.add(oreGain - oreUsed - (sold.ore ?? 0)).max(0),
      metal: state.resources.metal.add(metalGain - (sold.metal ?? 0)).max(0),
      crystals: state.resources.crystals.add(crystalGain - (sold.crystals ?? 0)).max(0),
      credits: state.resources.credits.add(creditGain),
    },
    storages,
    nexusStorage,
    stats: {
      producedOre: state.stats.producedOre.add(oreGain),
      producedMetal: state.stats.producedMetal.add(metalGain),
    },
    fields,
  };
  const served = refreshContracts(applyServices(syncNexusStorage(next, rules), rules, seconds), rules, end);
  return finishTravel(finishProbe(served, rules, end), end);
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

/** Where solar panels and drones go by default: the Nexus while docked there (if it has room), else the ship. */
export function defaultBase(state: GameState, rules: GameRules, kind: string): BaseId {
  return state.ship.at === "station:nexus" && hasBayRoom(state, rules, kind, "nexus") ? "nexus" : "ship";
}

export function canBuy(state: GameState, def: GeneratorDef, rules?: GameRules, base?: BaseId): boolean {
  if (rules ? !generatorAvailable(state, rules, def) : !isUnlocked(state, def)) return false;
  if (rules) {
    const room = bayType(def) ? hasBayRoom(state, rules, def.id, base ?? defaultBase(state, rules, def.id)) : hasRoom(state, rules, def.id);
    if (!room) return false;
  }
  const cost = generatorCost(def, state.generators[def.id] ?? 0);
  return state.resources[def.cost.resource].gte(cost);
}

/** In the build menu once its tech node is unlocked. */
export function generatorAvailable(state: GameState, rules: GameRules, def: GeneratorDef): boolean {
  return techAllows(state, rules, (u) => u.kind === "generator" && u.id === def.id) && isUnlocked(state, def);
}

/**
 * Buys one generator. With rules it also goes onto the platform: a new module on `at`,
 * else one level more on the kind's module. Returns the same state object if not possible.
 */
export function buyGenerator(state: GameState, def: GeneratorDef, rules?: GameRules, at?: string, base?: BaseId): GameState {
  const b: BaseId = rules ? (base ?? (at ? parseBayKey(at)?.base : undefined) ?? defaultBase(state, rules, def.id)) : "ship";
  if (!canBuy(state, def, rules, b)) return state;
  const owned = state.generators[def.id] ?? 0;
  const cost = generatorCost(def, owned);
  let platform = state.platform;
  let bays = state.bays;
  if (rules && bayType(def)) {
    const next = placeInBay(state, rules, def.id, b, at);
    if (!next) return state;
    bays = next;
  } else if (rules) {
    const next = placeOne(state, rules, def.id, at);
    if (!next) return state;
    platform = next;
  }
  return {
    ...state,
    platform,
    bays,
    resources: { ...state.resources, [def.cost.resource]: state.resources[def.cost.resource].sub(cost) },
    generators: { ...state.generators, [def.id]: owned + 1 },
  };
}

export function newGame(nowMs: number, startingOre: number, systemSeed = hashSeed(nowMs), firstField: string | null = "alpha", difficulty: Difficulty = "normal"): GameState {
  return {
    lastTickAt: nowMs,
    resources: { ore: D(startingOre), metal: D(0), crystals: D(0), credits: D(0), computeCores: D(0) },
    generators: {},
    stats: { producedOre: D(0), producedMetal: D(0) },
    claude: emptyClaudeState(),
    settings: { ...DEFAULT_SETTINGS },
    systemSeed,
    // Without a first field the ship arrives at the access point and the player scouts one.
    fields: firstField ? { scouted: [firstField], active: firstField, scouting: null } : { scouted: [], active: "", scouting: null },
    story: { introSeen: false, log: [], read: 0 },
    structures: {},
    upgrades: [],
    planets: {},
    tech: { unlocked: [], probe: null },
    difficulty,
    ship: { at: firstField ? `field:${firstField}` : "access:aurex", travel: null },
    storages: {},
    platform: { modules: {} },
    bays: {},
    nexusStorage: [],
    station: newStation(),
  };
}
