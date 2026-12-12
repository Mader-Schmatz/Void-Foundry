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
    requires: { kind: "produced", resource: "metal", amount: 100 },
  },
  {
    id: "tradeMetal",
    nameKey: "structure.tradeMetal",
    descKey: "structure.tradeMetal.desc",
    site: "space",
    maxLevel: 10,
    cost: { resource: "metal", base: 300, growth: 1.6 },
    effect: { kind: "trade", resource: "metal", ratePerLevel: 0.5, price: 4 },
    requires: { kind: "structure", structure: "nexus", level: 1 },
  },
  {
    id: "tradeCrystals",
    nameKey: "structure.tradeCrystals",
    descKey: "structure.tradeCrystals.desc",
    site: "space",
    maxLevel: 5,
    cost: { resource: "credits", base: 2500, growth: 2 },
    effect: { kind: "trade", resource: "crystals", ratePerLevel: 0.02, price: 400 },
    requires: { kind: "structure", structure: "nexus", level: 2 },
  },
];

/** Aurex licences bought with credits. */
export const upgrades: readonly UpgradeDef[] = [
  { id: "droneFirmware", nameKey: "upgrade.droneFirmware", descKey: "upgrade.droneFirmware.desc", cost: { resource: "credits", amount: 500 }, effect: { kind: "multiplier", target: "ore", value: 1.5 }, requires: { kind: "structure", structure: "tradeMetal", level: 1 } },
  { id: "smelterPatent", nameKey: "upgrade.smelterPatent", descKey: "upgrade.smelterPatent.desc", cost: { resource: "credits", amount: 1500 }, effect: { kind: "multiplier", target: "metal", value: 1.5 }, requires: { kind: "structure", structure: "tradeMetal", level: 1 } },
  { id: "longRangeRelay", nameKey: "upgrade.longRangeRelay", descKey: "upgrade.longRangeRelay.desc", cost: { resource: "credits", amount: 3000 }, effect: { kind: "offlineCap", hours: 12 }, requires: { kind: "structure", structure: "tradeMetal", level: 2 } },
  { id: "aurexContacts", nameKey: "upgrade.aurexContacts", descKey: "upgrade.aurexContacts.desc", cost: { resource: "credits", amount: 6000 }, effect: { kind: "multiplier", target: "credits", value: 1.4 }, requires: { kind: "structure", structure: "nexus", level: 2 } },
];
