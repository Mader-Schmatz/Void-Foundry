import type { GenerationBalance, Difficulty, DifficultyDef, StorageBalance, LayoutBalance, BayBalance, StationBalance, VesselBalance, CargoBalance, MassBalance, StartBalance, PrestigeBalance } from "../core/types";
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

/** Neighbourhood bonuses between interior slots (Julian approved 2026-12-12/13). TODO(balance). */
export const layout: LayoutBalance = {
  // Per unit, so levels count: a full distributor slot between two full refinery slots is worth a refinery slot (B6).
  distributorPerUnit: 0.05,
  capPerModule: 0.5,
};

/** Solar and hangar slots, drone range, planet yields (Julian approved 2026-12-12). TODO(balance). */
export const bays: BayBalance = {
  // Interior: 5 slots, +1 per ship expansion (max 3), 10 units per slot; solar 3 x 1.3^(level-1) (Julian, 2026-12-13).
  ship: { solar: 4, slots: 5 },
  slotsPerExpansion: 1,
  maxLevel: 10,
  solarGrowth: 1.3,
  sun: { min: 0.5, max: 2 },
  outerField: { ore: 1.3, crystals: 0.002 },
  // Space stations: 4 solar arms and 5 interior slots for drones (Julian approved 2026-12-13).
  // Solar: ship 4 + 2 from the solar ring = 6 (3 per side), station 8 (4 per side) (Julian, 2026-12-13).
  station: { solar: 8, slots: 5 },
  solarPerRing: 2,
  planets: { rocky: { ore: 1.2, crystals: 0 }, lava: { ore: 2, crystals: 0 }, ice: { ore: 0.3, crystals: 0.006 } },
};

/**
 * Ship weight in tonnes (Julian, 2026-12-19): hull plus what is built in. Heavier ships burn more fuel, but by the
 * square root, so fuel grows slower than income. TODO(balance).
 */
export const mass: MassBalance = {
  hull: 100,
  perUnit: { miningDrone: 1, heavyDrone: 3, refinery: 6, powerNode: 2, solarArray: 2 },
  perStructureLevel: { solarRing: 10, segment: 25, cargoHold: 5 },
  perModule: 3,
  reference: 100,
};

/** Safe start (Julian, 2026-12-19): Aurex tops up ore while the player has no drone at all. */
export const start: StartBalance = { aid: true };

/**
 * Stardust = floor(25 + 10 x sqrt(run value / 100,000)); +1 % production per stardust ever earned, additive
 * (Julian approved the M8 plan, 2026-12-20; the spec had 2 %). TODO(balance).
 */
export const prestige: PrestigeBalance = { base: 25, perSqrt: 10, divisor: 100_000, bonusPerStardust: 0.01, metalValue: 5, crystalValue: 60, leftover: { perLog: 0.1, unit: 1_000_000, max: 0.25 } }; // leftover: M14, 10 M Cr ≈ +10 %. TODO(balance)

/** Ship configuration: hull, defence, modules, traders (Julian approved 2026-12-13, "erstmal testen"). TODO(balance). */
export const vessel: VesselBalance = {
  hullBase: 500,
  defenseBase: 10,
  moduleSlots: 3,
  slotsPerExpansion: 1,
  maxModuleSlots: 6,
  // Mining modules x4 stronger, cap +50 % (R16, M10).
  values: { mining: [0.06, 0.12, 0.2], hull: [50, 100, 200], defense: [5, 10, 20] },
  caps: { mining: 0.5, hull: 1000, defense: 60 },
  prices: [2000, 8000, 30000],
  rarityChance: { rare: 0.25, epic: 0.06 },
  repairPerMinute: 0.01,
  bonusHullShare: 0.5,
  traderMinutes: 45,
  traderCharacter: "mara",
  shopHours: 4,
};

/** Space stations, trade station services and containers (Julian approved 2026-12-12/13). TODO(balance). */
export const station: StationBalance = {
  containerBays: 4,
  containerSize: { simple: 1, complex: 2 },
  visitorsPerHour: 6,
  fees: { low: { credits: 25, traffic: 1.5 }, mid: { credits: 50, traffic: 1 }, high: { credits: 110, traffic: 0.5 } },
  fuel: { amount: 20, price: 3 },
  repair: { metal: 5, credits: 40 },
  rentPerSlotSecond: 0.01,
  // Crystals are the research currency now: sold, they bring much less (Julian, 2026-12-19, C7).
  market: { metal: 5, crystals: 60, swing: 0.35 },
  // Crystals for credits (M14, Julian 2026-12-29). TODO(balance).
  crystalBuy: { price: 400, packet: 100, demandPerPacket: 0.05, halfLifeHours: 2 },
  // Offers wait 8 h, accepted contracts never expire, max 5, cancelling costs 10 % (Julian, 2026-12-19, A3). TODO(balance).
  contracts: { offers: 3, hours: 8, maxAccepted: 5, cancelShare: 0.1, cancelMin: 100, coreValue: 60 },
  // The first space station is free, then 4,000 metal + 1,000 credits, x3 for each further one.
  build: { metal: 4000, credits: 1000, growth: 3 },
  productionPerStation: 0.15,
  relocate: 500,
  placePrices: { metalInner: 0.8, metalOuter: 1.2, crystalsOuter: 1.3 },
};

/** Cargo hold of the ship: 5,000 per resource, +50 % per cargo hold level, no upper limit (Julian, 2026-12-13). */
export const cargo: CargoBalance = { base: 5000, perLevel: 1.5 };

/** Storage stations and ship travel. Slot counts as Julian specified; costs are first estimates. */
export const storage: StorageBalance = {
  kinds: {
    simple: { startSlots: 4, slotsPerLevel: 4, maxSlots: 24, columns: 4, stack: 1000, cost: { resource: "metal", base: 120, growth: 1.8 } },
    complex: { startSlots: 24, slotsPerLevel: 12, maxSlots: 96, columns: 12, stack: 5000, cost: { resource: "metal", base: 1500, growth: 1.9 } },
  },
  shipSpeed: 45,
  // Flights cost ore as fuel, more the further the game has come. Without enough ore the ship flies on its emergency drive (slower, free).
  // Fuel grows with the ship's weight, not with research (Julian, 2026-12-19): ceil(distance / 50 x sqrt(mass / 100)).
  fuel: { distancePerOre: 50, emergencySlowdown: 3 },
  minTravelSeconds: 3,
  // Container = 45 min of the station's output, then overflow export at 40 % (Julian, 2026-12-19, A2/C3).
  bufferSeconds: 2700,
  // 40 % of the base prices ore 1, metal 5, crystals 60 (crystal price after C7). TODO(balance).
  exportPrice: { ore: 0.4, metal: 2, crystals: 24 },
};

/** Mk II/III per full slot (M9, roadmap 0.5). TODO(balance): first estimates, tuned with the bot in step 5. */
export const generations: GenerationBalance = {
  factor: 2.5,
  max: 4,
  costs: [
    { metal: 15_000, crystals: 100, credits: 150_000 },
    { metal: 60_000, crystals: 400, credits: 750_000 },
    // Mk IV (M12): needs alloy and three deals with Henrik (trust 3). TODO(balance).
    { metal: 250_000, crystals: 1_500, credits: 3_000_000, alloy: 3_000 },
  ],
  requiresDeals: [{ mk: 4, character: "henrik", count: 3 }],
  solarShare: 0.5,
};
