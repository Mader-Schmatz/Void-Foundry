import type { Decimal } from "./decimal";
import { step } from "./step";
import { clampElapsed } from "./time";
import type { GameState, GeneratorDef } from "./types";

export interface OfflineReport {
  /** Time that was actually simulated (after clamping). */
  elapsedMs: number;
  oreGained: Decimal;
}

/** Catches the state up to nowMs, respecting the offline cap. */
export function catchUp(
  state: GameState,
  nowMs: number,
  capMs: number,
  generators: readonly GeneratorDef[],
): { state: GameState; report: OfflineReport } {
  const elapsedMs = clampElapsed(state.lastTickAt, nowMs, capMs);
  const advanced = step(state, elapsedMs, generators);
  // After catching up, "now" is the reference point, even if time was capped or ran backwards.
  const next = { ...advanced, lastTickAt: nowMs };
  return { state: next, report: { elapsedMs, oreGained: advanced.resources.ore.sub(state.resources.ore) } };
}
