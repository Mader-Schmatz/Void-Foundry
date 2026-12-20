import type { Decimal } from "./decimal";
import { step } from "./step";
import { clampElapsed } from "./time";
import type { GameRules, GameState } from "./types";

export interface OfflineReport {
  /** Time that was actually simulated (after clamping). */
  elapsedMs: number;
  oreGained: Decimal;
  metalGained: Decimal;
  crystalsGained: Decimal;
  creditsGained: Decimal;
  /** Part of the credits that came from overflow export. */
  exportCredits: Decimal;
}

/** Catches the state up to nowMs, respecting the offline cap. */
export function catchUp(
  state: GameState,
  nowMs: number,
  capMs: number,
  rules: GameRules,
): { state: GameState; report: OfflineReport } {
  const elapsedMs = clampElapsed(state.lastTickAt, nowMs, capMs);
  const advanced = step(state, elapsedMs, rules);
  // After catching up, "now" is the reference point, even if time was capped or ran backwards.
  const next = { ...advanced, lastTickAt: nowMs };
  return { state: next, report: {
      elapsedMs,
      // Net values: ore used by refineries is not counted as gained.
      oreGained: advanced.resources.ore.sub(state.resources.ore).max(0),
      metalGained: advanced.resources.metal.sub(state.resources.metal).max(0),
      crystalsGained: advanced.resources.crystals.sub(state.resources.crystals).max(0),
      creditsGained: advanced.resources.credits.sub(state.resources.credits),
      exportCredits: advanced.stats.exported.sub(state.stats.exported).max(0),
    },
  };
}
