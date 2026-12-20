import { D } from "./decimal";
import type { GameRules, GameState, LifetimeCounters, MetaState } from "./types";

export const emptyLifetime = (): LifetimeCounters => ({ ore: D(0), metal: D(0), crystals: D(0), credits: D(0), exported: D(0), playMs: 0 });

export const newMeta = (): MetaState => ({ stardust: 0, stardustTotal: 0, jumps: 0, systems: [], lifetime: emptyLifetime() });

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
  };
}

/** Counts credits earned by an action (market, contracts, selling at a station). */
export function earned(state: GameState, credits: number): GameState {
  if (!(credits > 0)) return state;
  return { ...state, stats: { ...state.stats, earnedCredits: state.stats.earnedCredits.add(credits) } };
}
