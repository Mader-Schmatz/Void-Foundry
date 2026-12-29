import type { StructureDef, UpgradeDef } from "../core/types";

/** Trade station parts and ship extensions. TODO(balance): first estimates. */
export const structures: readonly StructureDef[] = [
  {
    id: "tradeMetal",
    nameKey: "structure.tradeMetal",
    descKey: "structure.tradeMetal.desc",
    site: "trade",
    maxLevel: 10,
    cost: { resource: "metal", base: 300, growth: 1.6 },
    effect: { kind: "trade", resource: "metal", ratePerLevel: 0.5, price: 4 },
  },
  {
    id: "tradeCrystals",
    nameKey: "structure.tradeCrystals",
    descKey: "structure.tradeCrystals.desc",
    site: "trade",
    maxLevel: 5,
    cost: { resource: "credits", base: 2500, growth: 2 },
    effect: { kind: "trade", resource: "crystals", ratePerLevel: 0.02, price: 50 },
  },
  {
    id: "solarRing",
    nameKey: "structure.solarRing",
    descKey: "structure.solarRing.desc",
    site: "interior",
    // One level: 4 + 2 = 6 panels on the ship, 3 per side.
    maxLevel: 1,
    cost: { resource: "metal", base: 120, growth: 2.5 },
    effect: { kind: "solarSlots" },
  },
  {
    id: "segment",
    nameKey: "structure.segment",
    descKey: "structure.segment.desc",
    site: "interior",
    maxLevel: 3,
    cost: { resource: "metal", base: 400, growth: 3 },
    effect: { kind: "shipSlots" },
  },
  {
    // Two levels: 5 -> 7 interior slots in every space station (M9, roadmap 0.5).
    id: "stationExpansion",
    nameKey: "structure.stationExpansion",
    descKey: "structure.stationExpansion.desc",
    site: "interior",
    maxLevel: 2,
    cost: { resource: "credits", base: 50_000, growth: 4 },
    effect: { kind: "stationSlots" },
  },
  {
    id: "cargoHold",
    nameKey: "structure.cargoHold",
    descKey: "structure.cargoHold.desc",
    site: "interior",
    // No real limit: the hold grows with the game (Julian, 2026-12-13).
    maxLevel: 999,
    cost: { resource: "metal", base: 300, growth: 1.6 },
    effect: { kind: "cargo" },
  },
];

/** Aurex licences bought with credits. */
export const upgrades: readonly UpgradeDef[] = [
  { id: "droneFirmware", nameKey: "upgrade.droneFirmware", descKey: "upgrade.droneFirmware.desc", cost: { resource: "credits", amount: 500 }, effect: { kind: "multiplier", target: "ore", value: 1.5 } },
  { id: "smelterPatent", nameKey: "upgrade.smelterPatent", descKey: "upgrade.smelterPatent.desc", cost: { resource: "credits", amount: 1500 }, effect: { kind: "multiplier", target: "metal", value: 1.5 } },
  { id: "longRangeRelay", nameKey: "upgrade.longRangeRelay", descKey: "upgrade.longRangeRelay.desc", cost: { resource: "credits", amount: 3000 }, effect: { kind: "offlineCap", hours: 12 } },
  { id: "aurexContacts", nameKey: "upgrade.aurexContacts", descKey: "upgrade.aurexContacts.desc", cost: { resource: "credits", amount: 6000 }, effect: { kind: "multiplier", target: "credits", value: 1.4 } },
  // Late upgrades paid in alloy (M12); Henrik shows them from trust 3 (4 deals). TODO(balance).
  { id: "alloyDrills", nameKey: "upgrade.alloyDrills", descKey: "upgrade.alloyDrills.desc", cost: { resource: "alloy", amount: 2_000 }, effect: { kind: "multiplier", target: "ore", value: 1.3 }, requires: { kind: "deals", character: "henrik", count: 4 } },
  { id: "alloyCrucibles", nameKey: "upgrade.alloyCrucibles", descKey: "upgrade.alloyCrucibles.desc", cost: { resource: "alloy", amount: 4_000 }, effect: { kind: "multiplier", target: "metal", value: 1.3 }, requires: { kind: "deals", character: "henrik", count: 4 } },
  { id: "alloyHulls", nameKey: "upgrade.alloyHulls", descKey: "upgrade.alloyHulls.desc", cost: { resource: "alloy", amount: 6_000 }, effect: { kind: "multiplier", target: "credits", value: 1.25 }, requires: { kind: "deals", character: "henrik", count: 4 } },
  { id: "aurexAutomation", nameKey: "upgrade.aurexAutomation", descKey: "upgrade.aurexAutomation.desc", cost: { resource: "credits", amount: 25_000 }, effect: { kind: "automation" } },
  { id: "layoutOptimizer", nameKey: "upgrade.layoutOptimizer", descKey: "upgrade.layoutOptimizer.desc", cost: { resource: "credits", amount: 4000 }, effect: { kind: "layoutStrength", value: 0.5 } },
];
