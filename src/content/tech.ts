import type { TechNode } from "../core/types";

/**
 * The development tree. Every first unlock goes through a probe to the Aurex access point.
 * Fixed path: e.g. refineries need solar power first. TODO(balance): costs are first estimates.
 */
export const tech: readonly TechNode[] = [
  { id: "miningDrone", nameKey: "generator.miningDrone", descKey: "tech.miningDrone", tier: 1, row: 1, prerequisites: [], cost: { resource: "ore", amount: 10 }, unlocks: { kind: "generator", id: "miningDrone" } },
  { id: "solarArray", nameKey: "generator.solarArray", descKey: "tech.solarArray", tier: 2, row: 1, prerequisites: ["miningDrone"], cost: { resource: "ore", amount: 60 }, unlocks: { kind: "generator", id: "solarArray" } },
  { id: "refinery", nameKey: "generator.refinery", descKey: "tech.refinery", tier: 3, row: 1, prerequisites: ["solarArray"], cost: { resource: "ore", amount: 200 }, unlocks: { kind: "generator", id: "refinery" } },
  { id: "heavyDrone", nameKey: "generator.heavyDrone", descKey: "tech.heavyDrone", tier: 4, row: 0, prerequisites: ["refinery"], cost: { resource: "metal", amount: 40 }, unlocks: { kind: "generator", id: "heavyDrone" } },
  { id: "nexus", nameKey: "structure.nexus", descKey: "tech.nexus", tier: 4, row: 2, prerequisites: ["refinery"], cost: { resource: "metal", amount: 150 }, unlocks: { kind: "structure", id: "nexus" } },
  { id: "tradeMetal", nameKey: "structure.tradeMetal", descKey: "tech.tradeMetal", tier: 5, row: 2, prerequisites: ["nexus"], cost: { resource: "metal", amount: 300 }, unlocks: { kind: "structure", id: "tradeMetal" } },
  { id: "storageSimple", nameKey: "tech.storageSimple.name", descKey: "tech.storageSimple", tier: 5, row: 3, prerequisites: ["nexus"], cost: { resource: "metal", amount: 200 }, unlocks: { kind: "storage", id: "simple" } },
  { id: "storageComplex", nameKey: "tech.storageComplex.name", descKey: "tech.storageComplex", tier: 6, row: 3, prerequisites: ["storageSimple", "tradeMetal"], cost: { resource: "credits", amount: 2000 }, unlocks: { kind: "storage", id: "complex" } },
  { id: "powerNode", nameKey: "generator.powerNode", descKey: "tech.powerNode", tier: 4, row: 1, prerequisites: ["refinery"], cost: { resource: "ore", amount: 300 }, unlocks: { kind: "generator", id: "powerNode" } },
  { id: "solarRing", nameKey: "structure.solarRing", descKey: "tech.solarRing", tier: 5, row: 1, prerequisites: ["powerNode"], cost: { resource: "metal", amount: 80 }, unlocks: { kind: "structure", id: "solarRing" } },
  { id: "planetMining", nameKey: "tech.planetMining.name", descKey: "tech.planetMining", tier: 8, row: 3, prerequisites: ["planetLanding"], cost: { resource: "credits", amount: 10000 }, unlocks: { kind: "planetMining" } },
  { id: "segment", nameKey: "structure.segment", descKey: "tech.segment", tier: 5, row: 4, prerequisites: ["nexus"], cost: { resource: "metal", amount: 250 }, unlocks: { kind: "structure", id: "segment" } },
  { id: "layoutOptimizer", nameKey: "upgrade.layoutOptimizer", descKey: "tech.layoutOptimizer", tier: 7, row: 4, prerequisites: ["segment", "smelterPatent"], cost: { resource: "credits", amount: 4000 }, unlocks: { kind: "upgrade", id: "layoutOptimizer" } },
  { id: "droneFirmware", nameKey: "upgrade.droneFirmware", descKey: "tech.droneFirmware", tier: 6, row: 0, prerequisites: ["tradeMetal", "heavyDrone"], cost: { resource: "credits", amount: 500 }, unlocks: { kind: "upgrade", id: "droneFirmware" } },
  { id: "smelterPatent", nameKey: "upgrade.smelterPatent", descKey: "tech.smelterPatent", tier: 6, row: 1, prerequisites: ["tradeMetal"], cost: { resource: "credits", amount: 1500 }, unlocks: { kind: "upgrade", id: "smelterPatent" } },
  { id: "tradeCrystals", nameKey: "structure.tradeCrystals", descKey: "tech.tradeCrystals", tier: 6, row: 2, prerequisites: ["tradeMetal"], requires: { kind: "structure", structure: "nexus", level: 2 }, cost: { resource: "credits", amount: 2500 }, unlocks: { kind: "structure", id: "tradeCrystals" } },
  { id: "longRangeRelay", nameKey: "upgrade.longRangeRelay", descKey: "tech.longRangeRelay", tier: 7, row: 0, prerequisites: ["droneFirmware"], cost: { resource: "credits", amount: 3000 }, unlocks: { kind: "upgrade", id: "longRangeRelay" } },
  { id: "aurexContacts", nameKey: "upgrade.aurexContacts", descKey: "tech.aurexContacts", tier: 7, row: 1, prerequisites: ["smelterPatent"], requires: { kind: "structure", structure: "nexus", level: 2 }, cost: { resource: "credits", amount: 6000 }, unlocks: { kind: "upgrade", id: "aurexContacts" } },
  { id: "planetLanding", nameKey: "tech.planetLanding.name", descKey: "tech.planetLanding", tier: 7, row: 2, prerequisites: ["tradeCrystals"], requires: { kind: "structure", structure: "nexus", level: 3 }, cost: { resource: "credits", amount: 8000 }, unlocks: { kind: "colonies" } },
  { id: "planetTrade", nameKey: "tech.planetTrade.name", descKey: "tech.planetTrade", tier: 8, row: 2, prerequisites: ["planetLanding", "aurexContacts"], cost: { resource: "credits", amount: 15000 }, unlocks: { kind: "tradePosts" } },
];

/** Round trip of the probe in seconds per tier: 10 s at the start, minutes later on. */
export const probeSeconds: readonly number[] = [10, 16, 24, 40, 60, 90, 150, 240];
