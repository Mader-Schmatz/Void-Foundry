import type { StructureDef, UpgradeDef } from "../core/types";

/** Stations. TODO(balance): first estimates; Nexus should be reachable after ~30-45 min. */
export const structures: readonly StructureDef[] = [
  {
    id: "nexus",
    nameKey: "structure.nexus",
    descKey: "structure.nexus.desc",
    site: "ship",
    maxLevel: 5,
    cost: { resource: "metal", base: 150, growth: 3 },
    effect: { kind: "productionBonus", perLevel: 0.15 },
  },
  {
    id: "tradeMetal",
    nameKey: "structure.tradeMetal",
    descKey: "structure.tradeMetal.desc",
    site: "space",
    maxLevel: 10,
    cost: { resource: "metal", base: 300, growth: 1.6 },
    effect: { kind: "trade", resource: "metal", ratePerLevel: 0.5, price: 4 },
  },
  {
    id: "tradeCrystals",
    nameKey: "structure.tradeCrystals",
    descKey: "structure.tradeCrystals.desc",
    site: "space",
    maxLevel: 5,
    cost: { resource: "credits", base: 2500, growth: 2 },
    effect: { kind: "trade", resource: "crystals", ratePerLevel: 0.02, price: 400 },
  },
  {
    id: "solarRing",
    nameKey: "structure.solarRing",
    descKey: "structure.solarRing.desc",
    site: "interior",
    maxLevel: 3,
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
];

/** Aurex licences bought with credits. */
export const upgrades: readonly UpgradeDef[] = [
  { id: "droneFirmware", nameKey: "upgrade.droneFirmware", descKey: "upgrade.droneFirmware.desc", cost: { resource: "credits", amount: 500 }, effect: { kind: "multiplier", target: "ore", value: 1.5 } },
  { id: "smelterPatent", nameKey: "upgrade.smelterPatent", descKey: "upgrade.smelterPatent.desc", cost: { resource: "credits", amount: 1500 }, effect: { kind: "multiplier", target: "metal", value: 1.5 } },
  { id: "longRangeRelay", nameKey: "upgrade.longRangeRelay", descKey: "upgrade.longRangeRelay.desc", cost: { resource: "credits", amount: 3000 }, effect: { kind: "offlineCap", hours: 12 } },
  { id: "aurexContacts", nameKey: "upgrade.aurexContacts", descKey: "upgrade.aurexContacts.desc", cost: { resource: "credits", amount: 6000 }, effect: { kind: "multiplier", target: "credits", value: 1.4 } },
  { id: "layoutOptimizer", nameKey: "upgrade.layoutOptimizer", descKey: "upgrade.layoutOptimizer.desc", cost: { resource: "credits", amount: 4000 }, effect: { kind: "layoutStrength", value: 0.5 } },
];
