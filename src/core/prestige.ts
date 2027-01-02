import { D } from "./decimal";
import type { CountTotals, GameCounters, GameRules, GameState, LifetimeCounters, MetaState, ShopEffect, StardustPerk } from "./types";

export const emptyCounts = (): CountTotals => ({ expeditions: 0, events: 0, contracts: 0, visitors: 0, actions: 0 });
export const newCounters = (): GameCounters => ({ expeditions: 0, events: 0, contracts: 0, actions: 0, energyOkMs: 0, bestEnergyOkMs: 0 });

export const emptyLifetime = (): LifetimeCounters => ({ ore: D(0), metal: D(0), crystals: D(0), credits: D(0), exported: D(0), playMs: 0, counts: emptyCounts() });

/** Plain counters of this system (visitors come from the trade station). */
export function systemCounts(state: GameState): CountTotals {
  const c = state.counters;
  return { expeditions: c.expeditions, events: c.events, contracts: c.contracts, visitors: Math.floor(state.station.visits), actions: c.actions };
}

/** Earlier systems plus this one. */
export function totalCounts(state: GameState): CountTotals {
  const a = state.meta.lifetime.counts;
  const b = systemCounts(state);
  return { expeditions: a.expeditions + b.expeditions, events: a.events + b.events, contracts: a.contracts + b.contracts, visitors: a.visitors + b.visitors, actions: a.actions + b.actions };
}

/** One more player action; counted only while Claude works (the waiting time the game is made for). */
export function countAction(state: GameState): GameState {
  return { ...state, counters: { ...state.counters, actions: state.counters.actions + 1 } };
}

export const newMeta = (): MetaState => ({ stardust: 0, stardustTotal: 0, jumps: 0, systems: [], lifetime: emptyLifetime(), shop: {}, achievements: [], achievementsSeen: 0, characters: {}, paints: ["aurex"], paint: "aurex" });

/** What this system's run is worth: credits earned (export included) plus metal and crystals at fixed values. */
export function runValue(state: GameState, rules: GameRules): number {
  const p = rules.prestige;
  return state.stats.earnedCredits
    .add(state.stats.producedMetal.mul(p.metalValue))
    .add(state.stats.minedCrystals.mul(p.crystalValue))
    .toNumber();
}

/** Stardust for a run value: base + perSqrt x sqrt(value / divisor), rounded down. Four times the value, twice the extra. */
export function stardustFor(value: number, rules: GameRules): number {
  const p = rules.prestige;
  return Math.floor(p.base + p.perSqrt * Math.sqrt(Math.max(0, value) / p.divisor));
}

/** Production factor from stardust: additive, by all stardust ever earned (spending never lowers it). */
export function stardustBonus(state: GameState, rules: GameRules): number {
  return 1 + rules.prestige.bonusPerStardust * state.meta.stardustTotal;
}

/** Lifetime totals: finished systems plus the current one. */
export function lifetimeTotals(state: GameState): LifetimeCounters {
  const l = state.meta.lifetime;
  const s = state.stats;
  return {
    ore: l.ore.add(s.producedOre),
    metal: l.metal.add(s.producedMetal),
    crystals: l.crystals.add(s.minedCrystals),
    credits: l.credits.add(s.earnedCredits),
    exported: l.exported.add(s.exported),
    playMs: l.playMs + s.playMs,
    counts: totalCounts(state),
  };
}

/** Counts credits earned by an action (market, contracts, selling at a station). */
export function earned(state: GameState, credits: number): GameState {
  if (!(credits > 0)) return state;
  return { ...state, stats: { ...state.stats, earnedCredits: state.stats.earnedCredits.add(credits) } };
}

// ---------- perks and shop (C4) ----------

/** True once this perk's stardust (all ever earned) is reached. */
export function hasPerk(state: GameState, rules: GameRules, kind: StardustPerk["kind"]): StardustPerk | undefined {
  return rules.perks.find((p) => p.kind === kind && state.meta.stardustTotal >= p.at);
}

/** Sum of a shop effect over the bought levels. */
export function shopEffect(state: GameState, rules: GameRules, effect: ShopEffect): number {
  let sum = 0;
  for (const item of rules.shop) if (item.effect === effect) sum += item.value * (state.meta.shop[item.id] ?? 0);
  return sum;
}

export function canBuyShop(state: GameState, rules: GameRules, id: string): boolean {
  const item = rules.shop.find((x) => x.id === id);
  return !!item && (state.meta.shop[id] ?? 0) < item.max && state.meta.stardust >= item.cost;
}

/** Spends unspent stardust; the production bonus follows the total and does not drop. */
export function buyShop(state: GameState, rules: GameRules, id: string): GameState {
  const item = rules.shop.find((x) => x.id === id);
  if (!item || !canBuyShop(state, rules, id)) return state;
  return { ...state, meta: { ...state.meta, stardust: state.meta.stardust - item.cost, shop: { ...state.meta.shop, [id]: (state.meta.shop[id] ?? 0) + 1 } } };
}

/** Probe trips: shorter with the 100-stardust perk and the shop's probe drive. */
export function probeTimeFactor(state: GameState, rules: GameRules): number {
  const perk = hasPerk(state, rules, "probeTime")?.value ?? 0;
  return Math.max(0.1, (1 - perk) * (1 - shopEffect(state, rules, "probeTime")));
}
