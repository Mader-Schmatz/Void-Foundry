/**
 * The ship's configuration: hull integrity, defence and module slots. Modules are bought at trade stations
 * or from travelling traders (who wait until the player reacts). Hull and defence never make the player
 * lose anything: they unlock dangerous fields and raise their yield; damage there repairs itself over time.
 */
import { characterPerk, dealWith, meetCharacter } from "./characters";
import { createRng } from "./rng";
import { D } from "./decimal";
import { parseLocation } from "./ship";
import type { FieldDef, GameRules, GameState, ModuleCategory, ModuleOffer, Rarity, ShipModule, VesselState } from "./types";

export const MODULE_CATEGORIES: readonly ModuleCategory[] = ["mining", "hull", "defense"];
export const RARITIES: readonly Rarity[] = ["common", "rare", "epic"];

/** A fresh ship: intact hull, no modules; the first trader is scheduled on the first step. */
export function newVessel(): VesselState {
  return { hull: 1, modules: [], cargo: [], trader: null, nextTraderAt: 0, nextId: 1, bought: [] };
}

/** Module slots: 3 at start, +1 per ship expansion, at most 6. */
export function moduleSlots(state: GameState, rules: GameRules): number {
  const v = rules.vessel;
  return Math.min(v.maxModuleSlots, v.moduleSlots + v.slotsPerExpansion * (state.structures.segment ?? 0));
}

export const moduleValue = (rules: GameRules, m: Pick<ShipModule, "category" | "rarity">): number => rules.vessel.values[m.category][RARITIES.indexOf(m.rarity)] ?? 0;

/** Summed bonus of a category from installed modules, capped. */
export function moduleBonus(state: GameState, rules: GameRules, category: ModuleCategory): number {
  let sum = 0;
  for (const m of state.vessel.modules) if (m.category === category) sum += moduleValue(rules, m);
  return Math.min(rules.vessel.caps[category], sum);
}

export const maxHull = (state: GameState, rules: GameRules): number => rules.vessel.hullBase + moduleBonus(state, rules, "hull");
export const defense = (state: GameState, rules: GameRules): number => rules.vessel.defenseBase + moduleBonus(state, rules, "defense");
/** Multiplier on the ore of drones (mining modules). */
export const miningBonus = (state: GameState, rules: GameRules): number => 1 + moduleBonus(state, rules, "mining");

// ---------- dangerous fields ----------

export const isDangerous = (def: FieldDef | undefined): boolean => !!def?.danger;

/** Enough defence to fly to, scout and mine a dangerous field. */
export function dangerAllowed(state: GameState, rules: GameRules, def: FieldDef | undefined): boolean {
  return !def?.danger || defense(state, rules) >= def.danger.defense;
}

/** Extra yield of a dangerous field: only while the hull holds at least half its integrity. */
export function dangerBonus(state: GameState, rules: GameRules, def: FieldDef): number {
  if (!def.danger) return 1;
  return state.vessel.hull >= rules.vessel.bonusHullShare ? def.danger.bonus : 1;
}

/** Field the ship is parked at, if it is dangerous. */
function dangerHere(state: GameState, rules: GameRules): FieldDef | undefined {
  if (state.ship.travel || !state.ship.at) return undefined;
  const p = parseLocation(state.ship.at);
  if (p?.kind !== "field") return undefined;
  const def = rules.fields.find((f) => f.id === p.id);
  return def?.danger ? def : undefined;
}

/**
 * Hull over time: damage only while parked at a dangerous field (less with more defence),
 * passive repair always. Never below zero; nothing else is ever lost.
 */
export function stepHull(state: GameState, rules: GameRules, seconds: number): GameState {
  const def = dangerHere(state, rules);
  const repair = (rules.vessel.repairPerMinute * seconds) / 60;
  const damage = def?.danger ? ((def.danger.damagePerMinute * seconds) / 60) * Math.min(1, def.danger.defense / Math.max(1, defense(state, rules))) : 0;
  const hull = Math.min(1, Math.max(0, state.vessel.hull + repair - damage));
  return hull === state.vessel.hull ? state : { ...state, vessel: { ...state.vessel, hull } };
}

// ---------- modules: install, remove, buy ----------

export function installModule(state: GameState, rules: GameRules, id: number): GameState {
  const m = state.vessel.cargo.find((x) => x.id === id);
  if (!m || state.vessel.modules.length >= moduleSlots(state, rules)) return state;
  return { ...state, vessel: { ...state.vessel, modules: [...state.vessel.modules, m], cargo: state.vessel.cargo.filter((x) => x.id !== id) } };
}

/** Takes a module out into the cargo hold (free); the hull keeps its share of integrity. */
export function removeModule(state: GameState, id: number): GameState {
  const m = state.vessel.modules.find((x) => x.id === id);
  if (!m) return state;
  return { ...state, vessel: { ...state.vessel, modules: state.vessel.modules.filter((x) => x.id !== id), cargo: [...state.vessel.cargo, m] } };
}

export const modulePrice = (rules: GameRules, rarity: Rarity): number => rules.vessel.prices[RARITIES.indexOf(rarity)] ?? 0;

/** Offers of a trade station: change every few hours, the same for everyone docked in that window. */
export function stationOffers(state: GameState, rules: GameRules, stationId: string, nowMs: number): ModuleOffer[] {
  const window = Math.floor(nowMs / (rules.vessel.shopHours * 3_600_000));
  const rng = createRng((state.systemSeed ^ Math.imul(window + 7, 2654435761) ^ stationId.length * 977) >>> 0);
  return makeOffers(rules, rng, 3, `${stationId}:${window}`);
}

/** `better` raises the chance of rare and epic offers (as a factor - 1), `discount` lowers the price. */
function makeOffers(rules: GameRules, rng: () => number, n: number, key: string, better = 0, discount = 0): ModuleOffer[] {
  const epic = rules.vessel.rarityChance.epic * (1 + better);
  const rare = rules.vessel.rarityChance.rare * (1 + better);
  return Array.from({ length: n }, (_, i) => {
    const category = MODULE_CATEGORIES[Math.floor(rng() * MODULE_CATEGORIES.length)]!;
    const roll = rng();
    const rarity: Rarity = roll < epic ? "epic" : roll < epic + rare ? "rare" : "common";
    return { key: `${key}:${i}`, category, rarity, price: Math.round(modulePrice(rules, rarity) * (1 - discount)) };
  });
}

/** Buys an offer into the cargo hold; offers can be bought once. */
export function buyModule(state: GameState, offer: ModuleOffer, rules?: GameRules, nowMs = 0): GameState {
  if (state.vessel.bought.includes(offer.key) || state.resources.credits.lt(offer.price)) return state;
  const m: ShipModule = { id: state.vessel.nextId, category: offer.category, rarity: offer.rarity };
  const trader = state.vessel.trader ? { ...state.vessel.trader, offers: state.vessel.trader.offers.filter((o) => o.key !== offer.key) } : null;
  // A purchase from the travelling trader is a deal with the person who runs it (M12).
  const who = rules?.vessel.traderCharacter;
  const fromTrader = !!state.vessel.trader?.offers.some((o) => o.key === offer.key);
  const after: GameState = {
    ...state,
    resources: { ...state.resources, credits: state.resources.credits.sub(D(offer.price)) },
    vessel: { ...state.vessel, cargo: [...state.vessel.cargo, m], nextId: m.id + 1, bought: [...state.vessel.bought.slice(-30), offer.key], trader: trader && trader.offers.length > 0 ? trader : null },
  };
  return rules && who && fromTrader ? dealWith(after, rules, who, nowMs) : after;
}

/** A travelling trader arrives on schedule (also offline) and waits until the player reacts. One at a time. */
export function stepTrader(state: GameState, rules: GameRules, nowMs: number): GameState {
  const v = state.vessel;
  if (v.nextTraderAt === 0) return { ...state, vessel: { ...v, nextTraderAt: nowMs + rules.vessel.traderMinutes * 60_000 } };
  if (v.trader || nowMs < v.nextTraderAt) return state;
  const rng = createRng((state.systemSeed ^ Math.imul(v.nextId + Math.floor(v.nextTraderAt / 60_000), 2246822519)) >>> 0);
  const who = rules.vessel.traderCharacter;
  const offers = makeOffers(rules, rng, 3, `trader:${v.nextTraderAt}`, characterPerk(state, rules, who, "rareModules"), characterPerk(state, rules, who, "moduleDiscount"));
  const s = { ...state, vessel: { ...v, trader: { arrivedAt: v.nextTraderAt, offers } } };
  return who ? meetCharacter(s, rules, who, v.nextTraderAt) : s;
}

/** Sends the trader away; the next one comes after the usual interval. */
export function dismissTrader(state: GameState, rules: GameRules, nowMs: number): GameState {
  if (!state.vessel.trader) return state;
  return { ...state, vessel: { ...state.vessel, trader: null, nextTraderAt: nowMs + rules.vessel.traderMinutes * 60_000 } };
}
