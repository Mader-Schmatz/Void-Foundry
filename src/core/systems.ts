import type { GameRules, GameState, SystemEffects } from "./types";

const NONE: SystemEffects = { solar: 1, ore: 1, crystals: 1, travel: 1, visitors: 1, market: 1 };

/** Effects of the current system's modifier; all 1 without one. */
export function systemEffects(state: GameState, rules: GameRules): SystemEffects {
  const m = rules.systems.find((x) => x.id === state.modifier);
  return m ? { ...NONE, ...m.effects } : NONE;
}
