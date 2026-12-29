import type { GameRules, GameState, PaintDef } from "./types";

/** Ship paints (M13): bought once with stardust, kept across jumps, one is on the ship. */
export const paintDef = (rules: GameRules, id: string): PaintDef | undefined => rules.paints.find((p) => p.id === id);

/** The paint on the ship; falls back to the first (free) one if the save names an unknown paint. */
export function currentPaint(state: GameState, rules: GameRules): PaintDef {
  return paintDef(rules, state.meta.paint) ?? rules.paints[0]!;
}

export const ownsPaint = (state: GameState, rules: GameRules, id: string): boolean =>
  state.meta.paints.includes(id) || (paintDef(rules, id)?.cost ?? 1) === 0;

export function canBuyPaint(state: GameState, rules: GameRules, id: string): boolean {
  const def = paintDef(rules, id);
  return !!def && !ownsPaint(state, rules, id) && state.meta.stardust >= def.cost;
}

/** Buying takes from the unspent stardust only (the bonus follows the total) and puts the paint on at once. */
export function buyPaint(state: GameState, rules: GameRules, id: string): GameState {
  const def = paintDef(rules, id);
  if (!def || !canBuyPaint(state, rules, id)) return state;
  return { ...state, meta: { ...state.meta, stardust: state.meta.stardust - def.cost, paints: [...state.meta.paints, id], paint: id } };
}

/** Change to a paint already owned; free and as often as the player likes. */
export function selectPaint(state: GameState, rules: GameRules, id: string): GameState {
  if (!ownsPaint(state, rules, id) || state.meta.paint === id) return state;
  return { ...state, meta: { ...state.meta, paint: id } };
}
