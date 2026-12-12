import type { Difficulty, DifficultyDef, StorageBalance, LayoutBalance } from "../core/types";
import type { ActivityBalance } from "../core/activity";
import type { ClaudeBalance } from "../core/claude";

/** All balancing constants in one place. Values marked TODO still need tuning. */
export const balance = {
  startingOre: 15,
  /** Offline progress cap. Later raised by research. */
  offlineCapMs: 24 * 60 * 60 * 1000,
  /** Offline time below this is not worth a popup. */
  offlinePopupMinMs: 60 * 1000,
  autosaveIntervalMs: 30 * 1000,
  /** UI renders at most 10 times per second. */
  uiTickMs: 100,
  claudePollMs: 1000,
} as const;

/** Status bar timing. TODO(balance): tune against real sessions. */
export const activityBalance: ActivityBalance = {
  waitingQuietMs: 8_000,
  idleAfterMs: 10 * 60_000,
} as const;

/**
 * Claude Code activity → Rechenkerne. TODO(balance): first estimates from the spike
 * (typical response: ~300 output, ~80k cache-read, 1–40k cache-creation tokens).
 * A normal day of work should give roughly +20–40 % production.
 */
export const claudeBalance: ClaudeBalance = {
  // Output counts most; cache reads are huge numbers and almost ignored.
  weights: { output: 1, input: 0.1, cacheCreation: 0.02, cacheRead: 0.001 },
  coresPerLog: 10,
  dailySoftcap: 150,
  toolBonusPerCall: 0.2,
  toolBonusDailyCap: 30,
  maxBoost: 0.4,
  boostHalfPoint: 100,
  sessionRetentionDays: 2,
};

/** Difficulty levels chosen in the world settings. TODO(balance): first estimates. */
export const difficulty: Readonly<Record<Difficulty, DifficultyDef>> = {
  easy: { production: 1.5, techCost: 0.75, startingOre: 95 },
  normal: { production: 1, techCost: 1, startingOre: 85 },
  hard: { production: 0.7, techCost: 1.4, startingOre: 90 },
};

/** Build platform: plots and neighbourhood bonuses, as Julian approved (2026-12-12). TODO(balance). */
export const layout: LayoutBalance = {
  startPlots: 5,
  plotsPerNexusLevel: 2,
  plotsPerSegment: 4,
  perSolarNeighbour: 0.1,
  perMineNeighbour: 0.1,
  sunward: 0.25,
  capPerModule: 0.5,
  sunwardShare: 0.22,
  crystalShare: 0.1,
};

/** Storage stations and ship travel. Slot counts as Julian specified; costs are first estimates. */
export const storage: StorageBalance = {
  kinds: {
    simple: { startSlots: 4, slotsPerLevel: 4, maxSlots: 24, columns: 4, stack: 1000, cost: { resource: "metal", base: 120, growth: 1.8 } },
    complex: { startSlots: 24, slotsPerLevel: 12, maxSlots: 96, columns: 12, stack: 5000, cost: { resource: "metal", base: 1500, growth: 1.9 } },
  },
  shipSpeed: 45,
  // Flights cost ore as fuel, more the further the game has come. Without enough ore the ship flies on its emergency drive (slower, free).
  fuel: { distancePerOre: 50, perTech: 0.3, emergencySlowdown: 3 },
  minTravelSeconds: 3,
};
