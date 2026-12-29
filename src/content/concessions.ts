import type { ConcessionBalance } from "../core/types";

/** Aurex concessions (M14 plan 0.10, Julian 2026-12-29). First estimates. TODO(balance). */
export const concessions: ConcessionBalance = { base: 250_000, growth: 2.2, perLevel: 0.05 };
