import { checkAchievements } from "./achievements";
import { enforceSolarLimits } from "./solarLimits";
import { emptyClaudeState } from "./claude";
import { D } from "./decimal";
import { generatorCost, isUnlocked, rates, stationStacks } from "./production";
import { hashSeed } from "./rng";
import { finishProbe, techAllows } from "./tech";
import { finishTravel } from "./ship";
import { baysInSync, hasBayRoom, parseBayKey, placeInBay, recallOutOfReach, slotTypeAt, syncBays } from "./bays";
import { adoptLegacy, applyServices, canPay, cargoCap, collectOnArrival, depositContainers, dockedStation, newStation, pay, refreshContracts } from "./stations";
import { DEFAULT_SETTINGS } from "./settings";
import { newVessel, stepHull, stepTrader } from "./vessel";
import { applyStarterAid } from "./start";
import { updateGoals } from "./goals";
import { newCounters, newMeta } from "./prestige";
import { newGate } from "./gate";
import { newInbox, stepInbox } from "./inbox";
import { newExpedition, stepExpedition } from "./expedition";
import { stepShuttles } from "./shuttle";
import type { BaseId, Difficulty, GameRules, GameState, GeneratorDef, SpaceStation } from "./types";


/** Longest span simulated in one piece; offline time is simulated in chunks of this size. */
export const MAX_CHUNK_MS = 60_000;

/** Older saves and fresh loads: stations from the Nexus, slots in sync, drones only on site. */
export function syncWorld(input: GameState, rules: GameRules): GameState {
  const adopted = enforceSolarLimits(adoptLegacy(input, rules), rules);
  const synced = baysInSync(adopted, rules) ? adopted : syncBays(adopted, rules);
  return recallOutOfReach(synced, rules);
}

function stepChunk(input: GameState, dt: number, rules: GameRules): GameState {
  const state = syncWorld(input, rules);
  const seconds = dt / 1000;
  const r = rates(state, rules);
  const cap = cargoCap(state, rules);
  // Drones of a station where the ship is not fill the station's containers. What fits nowhere goes to Aurex
  // freighters for credits (overflow export); drones never pause (Julian, 2026-12-19).
  const exportPrice = rules.storage.exportPrice;
  let exported = 0;
  let stations: SpaceStation[] = state.stations;
  const intoStation = (id: string, ore: number, crystals: number) => {
    stations = stations.map((st) => {
      if (st.id !== id || (ore <= 0 && crystals <= 0)) return st;
      const stacks = stationStacks(state, rules, st.id);
      const a = depositContainers(st.containers, stacks, "ore", ore);
      const b = depositContainers(a.list, stacks, "crystals", crystals);
      exported += a.left * exportPrice.ore + b.left * exportPrice.crystals;
      return { ...st, containers: b.list };
    });
  };
  for (const a of r.away) intoStation(a.station, a.ore * seconds, a.crystals * seconds);

  // The hold has a limit per resource: refineries pause when the metal hold is full.
  const metalNow = state.resources.metal.toNumber();
  const metalWant = r.metal * seconds;
  const metalRoom = Math.max(0, cap - metalNow);
  const metalShare = metalWant > 0 ? Math.min(1, metalRoom / metalWant) : 1;
  const oreGain = r.ore * seconds;
  // Converters can only use ore that is actually there.
  const available = state.resources.ore.toNumber() + oreGain;
  const want = r.oreUse * seconds * metalShare;
  const share = want > 0 ? Math.min(1, available / want) : 1;
  const oreUsed = want * share;
  const metalGain = metalWant * metalShare * share;
  const crystalGain = r.crystals * seconds;

  // Trade stations sell what is in stock after production; never more than there is.
  const stock: Record<string, number> = {
    ore: state.resources.ore.toNumber() + oreGain - oreUsed,
    metal: metalNow + metalGain,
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

  // Into the hold up to its limit (never below what was there); what the drones bring beyond goes into the
  // containers of the station the ship is parked at, the rest stays in the rock.
  const capped = (now: number, next: number) => Math.max(0, Math.min(next, Math.max(cap, now)));
  const oreNext = (stock.ore ?? 0) - (sold.ore ?? 0);
  const crystalsNext = (stock.crystals ?? 0) - (sold.crystals ?? 0);
  const oreFinal = capped(state.resources.ore.toNumber(), oreNext);
  const crystalsFinal = capped(state.resources.crystals.toNumber(), crystalsNext);
  // Foundries (M12) melt what is left of metal and crystals after trade; the alloy hold has the usual limit.
  const metalLeft = metalNow + metalGain - (sold.metal ?? 0);
  const alloyNow = state.resources.alloy.toNumber();
  const alloyWant = r.alloy * seconds;
  const alloyShare =
    alloyWant > 0
      ? Math.min(1, Math.max(0, cap - alloyNow) / alloyWant, r.alloyUse.metal > 0 ? metalLeft / (r.alloyUse.metal * seconds) : 1, r.alloyUse.crystals > 0 ? crystalsFinal / (r.alloyUse.crystals * seconds) : 1)
      : 0;
  const alloyGain = alloyWant * Math.max(0, alloyShare);
  const alloyMetal = r.alloyUse.metal * seconds * Math.max(0, alloyShare);
  const alloyCrystals = r.alloyUse.crystals * seconds * Math.max(0, alloyShare);
  const docked = dockedStation(state);
  const overOre = Math.min(Math.max(0, oreNext - oreFinal), r.mined.ore * seconds);
  const overCrystals = Math.min(Math.max(0, crystalsNext - crystalsFinal), r.mined.crystals * seconds);
  if (docked) intoStation(docked.id, overOre, overCrystals);
  else exported += overOre * exportPrice.ore + overCrystals * exportPrice.crystals;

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
      ore: D(oreFinal),
      metal: state.resources.metal.add(metalGain - (sold.metal ?? 0) - alloyMetal).max(0),
      crystals: D(Math.max(0, crystalsFinal - alloyCrystals)),
      alloy: alloyGain > 0 ? state.resources.alloy.add(alloyGain) : state.resources.alloy,
      credits: state.resources.credits.add(creditGain + exported),
    },
    stations,
    stats: {
      ...state.stats,
      producedOre: state.stats.producedOre.add(oreGain),
      producedMetal: state.stats.producedMetal.add(metalGain),
      exported: exported > 0 ? state.stats.exported.add(exported) : state.stats.exported,
      minedCrystals: state.stats.minedCrystals.add((r.crystals + r.away.reduce((sum, a) => sum + a.crystals, 0)) * seconds),
      playMs: state.stats.playMs + dt,
    },
    counters: energyStreak(state, r.energy, dt),
    fields,
  };
  const served = stepShuttles(stepExpedition(stepInbox(stepTrader(stepHull(refreshContracts(applyServices(next, rules, seconds), rules, end), rules, seconds), rules, end), rules, end, dt, r.metal), rules, end), rules, end);
  const arrived = finishTravel(finishProbe(served, rules, end), end);
  // Arriving at a station: its containers are collected into the hold.
  const collected = arrived.ship.at !== served.ship.at ? collectOnArrival(arrived, rules) : arrived;
  const done = updateGoals(applyStarterAid(collected, rules), rules);
  // Credits earned in this step: trade, export, visitors, rent, goal rewards (nothing in a step spends credits).
  const gain = done.resources.credits.sub(input.resources.credits).toNumber();
  const counted = gain > 0 ? { ...done, stats: { ...done.stats, earnedCredits: done.stats.earnedCredits.add(gain) } } : done;
  // Aurex automation spends ore or metal only, after the credits are counted.
  return autoBuy(counted, rules);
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
  return checkAchievements(s, rules, s.lastTickAt);
}

/** Where solar panels and drones go by default: the station the ship is parked at (if it has room), else the ship. */
export function defaultBase(state: GameState, rules: GameRules, kind: string): BaseId {
  const st = dockedStation(state);
  return st && slotTypeAt(rules, st.id, kind) && hasBayRoom(state, rules, kind, st.id) ? st.id : "ship";
}

export function canBuy(state: GameState, def: GeneratorDef, rules?: GameRules, base?: BaseId): boolean {
  if (rules ? !generatorAvailable(state, rules, def) : !isUnlocked(state, def)) return false;
  if (rules) {
    // Every unit needs a slot: when all are full, buying is blocked (re-slot or expand the ship).
    if (!hasBayRoom(state, rules, def.id, base ?? defaultBase(state, rules, def.id))) return false;
  }
  // Ore and crystals may also come from the containers of the station the ship is parked at.
  return canPay(state, def.cost.resource, generatorCost(def, state.generators[def.id] ?? 0));
}

/** In the build menu once its tech node is unlocked. */
export function generatorAvailable(state: GameState, rules: GameRules, def: GeneratorDef): boolean {
  return techAllows(state, rules, (u) => u.kind === "generator" && u.id === def.id) && isUnlocked(state, def);
}

/**
 * Buys one generator. With rules it also goes into a slot: `at` if given (empty or same kind),
 * else the kind's slot with room, else an empty slot. Returns the same state object if not possible.
 */
export function buyGenerator(state: GameState, def: GeneratorDef, rules?: GameRules, at?: string, base?: BaseId): GameState {
  const b: BaseId = rules ? (base ?? (at ? parseBayKey(at)?.base : undefined) ?? defaultBase(state, rules, def.id)) : "ship";
  if (!canBuy(state, def, rules, b)) return state;
  const owned = state.generators[def.id] ?? 0;
  const cost = generatorCost(def, owned);
  let bays = state.bays;
  if (rules) {
    const next = placeInBay(state, rules, def.id, b, at);
    if (!next) return state;
    bays = next;
  }
  const paid = pay(state, def.cost.resource, cost);
  return { ...paid, bays, generators: { ...state.generators, [def.id]: owned + 1 } };
}

export function newGame(nowMs: number, startingOre: number, systemSeed = hashSeed(nowMs), firstField: string | null = "alpha", difficulty: Difficulty = "normal"): GameState {
  return {
    lastTickAt: nowMs,
    resources: { ore: D(startingOre), metal: D(0), crystals: D(0), credits: D(0), computeCores: D(0), alloy: D(0) },
    generators: {},
    stats: { producedOre: D(0), producedMetal: D(0), aid: 0, exported: D(0), earnedCredits: D(0), minedCrystals: D(0), playMs: 0 },
    meta: newMeta(),
    gate: newGate(),
    modifier: "calm",
    claude: emptyClaudeState(),
    settings: { ...DEFAULT_SETTINGS },
    systemSeed,
    // Without a first field the ship arrives at the access point and the player scouts one.
    fields: firstField ? { scouted: [firstField], active: firstField, scouting: null } : { scouted: [], active: "", scouting: null },
    story: { introSeen: false, log: [], read: 0 },
    goals: { done: [], seeded: true },
    structures: {},
    upgrades: [],
    planets: {},
    tech: { unlocked: [], probe: null },
    difficulty,
    ship: { at: firstField ? `field:${firstField}` : "access:aurex", travel: null },
    storages: {},
    bays: {},
    depot: {},
    slotMk: {},
    concessions: 0,
    inbox: newInbox(nowMs),
    expedition: newExpedition(),
    counters: newCounters(),
    stations: [],
    trade: { at: null },
    station: newStation(),
    vessel: newVessel(),
  };
}

/** Time without energy shortage while something needs energy (for the statistics and an achievement). */
function energyStreak(state: GameState, e: { demand: number; efficiency: number }, dt: number): GameState["counters"] {
  const c = state.counters;
  if (e.demand <= 0) return c;
  const ok = e.efficiency >= 1 ? c.energyOkMs + dt : 0;
  return { ...c, energyOkMs: ok, bestEnergyOkMs: Math.max(c.bestEnergyOkMs, ok) };
}

// ---------- comfort: buy max, Aurex automation (R14) ----------

/** Buys units for one slot until it is full or the money runs out. */
export function buyMax(state: GameState, def: GeneratorDef, rules: GameRules, at: string): GameState {
  let s = state;
  for (;;) {
    const next = buyGenerator(s, def, rules, at);
    if (next === s) return s;
    s = next;
  }
}

/** How many units "buy max" would get right now (for the button). */
export function maxAffordable(state: GameState, def: GeneratorDef, rules: GameRules, at: string): number {
  let n = 0;
  let s = state;
  for (;;) {
    const next = buyGenerator(s, def, rules, at);
    if (next === s) return n;
    s = next;
    n += 1;
  }
}

export const automationOwned = (state: GameState, rules: GameRules): boolean =>
  rules.upgrades.some((u) => u.effect.kind === "automation" && state.upgrades.includes(u.id));

/** Switches "fill by itself" for a filled slot (needs the licence to switch on). */
export function setAuto(state: GameState, rules: GameRules, key: string, on: boolean): GameState {
  const bay = state.bays[key];
  if (!bay || (on && !automationOwned(state, rules)) || (bay.auto === true) === on) return state;
  const next = { ...bay };
  if (on) next.auto = true;
  else delete next.auto;
  return { ...state, bays: { ...state.bays, [key]: next } };
}

/**
 * Slots switched to automatic buy their units, only from the hold and only while the reserve share of the
 * paying resource stays there afterwards, so saving for a goal is never disturbed.
 */
export function autoBuy(state: GameState, rules: GameRules): GameState {
  if (!automationOwned(state, rules)) return state;
  const keep = 1 - state.settings.autoReserve;
  let s = state;
  for (const [key, bay] of Object.entries(state.bays)) {
    if (!bay.auto) continue;
    const def = rules.generators.find((g) => g.id === bay.kind);
    if (!def) continue;
    for (;;) {
      const cost = generatorCost(def, s.generators[def.id] ?? 0).toNumber();
      if (cost > s.resources[def.cost.resource].toNumber() * keep) break;
      const next = buyGenerator(s, def, rules, key);
      if (next === s) break;
      s = next;
    }
  }
  return s;
}
