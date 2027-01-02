import { D, type Decimal } from "./decimal";
import type { GameRules, GameState } from "./types";

/**
 * Aurex concessions (M14, Julian 2026-12-29): the late credit sink. Each level costs more (base x growth^level)
 * and adds a fixed share to production in this system; the jump starts again at 0. Never needed, never lost.
 */
export const concessionCost = (state: GameState, rules: GameRules): Decimal => D(rules.concessions.base).mul(D(rules.concessions.growth).pow(state.concessions));

export const concessionBonus = (state: GameState, rules: GameRules): number => rules.concessions.perLevel * state.concessions;

export const canBuyConcession = (state: GameState, rules: GameRules): boolean => state.resources.credits.gte(concessionCost(state, rules));

export function buyConcession(state: GameState, rules: GameRules): GameState {
  if (!canBuyConcession(state, rules)) return state;
  return { ...state, concessions: state.concessions + 1, resources: { ...state.resources, credits: state.resources.credits.sub(concessionCost(state, rules)) } };
}
