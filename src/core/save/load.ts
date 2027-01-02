import type { GameState } from "../types";
import { deserialize } from "./serialize";

export interface LoadResult {
  state: GameState | null;
  /** Index of the candidate used: 0 = main save, >0 = a backup. */
  usedIndex: number;
  errors: string[];
}

/** Returns the first candidate that parses and migrates cleanly. */
export function pickValidSave(candidates: readonly string[]): LoadResult {
  const errors: string[] = [];
  for (const [i, json] of candidates.entries()) {
    try {
      return { state: deserialize(json), usedIndex: i, errors };
    } catch (e) {
      errors.push(`#${i}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return { state: null, usedIndex: -1, errors };
}
