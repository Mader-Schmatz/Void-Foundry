import type { ProbeBoostBalance, TechNode } from "../core/types";

/**
 * The development tree. Every first unlock goes through a probe to the Aurex access point.
 * Fixed path: e.g. refineries need solar power first. TODO(balance): costs are first estimates.
 */
const nodes: readonly TechNode[] = [
  { id: "miningDrone", nameKey: "generator.miningDrone", descKey: "tech.miningDrone", tier: 1, row: 1, prerequisites: [], cost: { resource: "ore", amount: 10 }, unlocks: { kind: "generator", id: "miningDrone" } },
  { id: "solarArray", nameKey: "generator.solarArray", descKey: "tech.solarArray", tier: 2, row: 1, prerequisites: ["miningDrone"], cost: { resource: "ore", amount: 60 }, unlocks: { kind: "generator", id: "solarArray" } },
  { id: "refinery", nameKey: "generator.refinery", descKey: "tech.refinery", tier: 3, row: 1, prerequisites: ["solarArray"], cost: { resource: "ore", amount: 200 }, unlocks: { kind: "generator", id: "refinery" } },
  { id: "heavyDrone", nameKey: "generator.heavyDrone", descKey: "tech.heavyDrone", tier: 4, row: 0, prerequisites: ["refinery"], cost: { resource: "metal", amount: 40 }, unlocks: { kind: "generator", id: "heavyDrone" } },
  { id: "nexus", nameKey: "structure.nexus", descKey: "tech.nexus", tier: 4, row: 2, prerequisites: ["refinery"], cost: { resource: "metal", amount: 150 }, unlocks: { kind: "stations" } },
  { id: "cargo", nameKey: "structure.cargoHold", descKey: "tech.cargo", tier: 4, row: 3, prerequisites: ["refinery"], cost: { resource: "metal", amount: 100 }, unlocks: { kind: "structure", id: "cargoHold" } },
  { id: "droneRange1", nameKey: "tech.droneRange1.name", descKey: "tech.droneRange1", tier: 5, row: 0, prerequisites: ["heavyDrone"], cost: { resource: "metal", amount: 600 }, unlocks: { kind: "droneRange" } },
  { id: "droneRange2", nameKey: "tech.droneRange2.name", descKey: "tech.droneRange2", tier: 8, row: 0, prerequisites: ["longRangeRelay", "droneRange1"], cost: { resource: "credits", amount: 20000 }, unlocks: { kind: "droneRange" } },
  { id: "stationBuild1", nameKey: "tech.stationBuild1.name", descKey: "tech.stationBuild", tier: 6, row: 5, prerequisites: ["segment"], cost: { resource: "credits", amount: 3000 }, unlocks: { kind: "stations" } },
  { id: "stationBuild2", nameKey: "tech.stationBuild2.name", descKey: "tech.stationBuild", tier: 7, row: 5, prerequisites: ["stationBuild1"], cost: { resource: "credits", amount: 12000 }, unlocks: { kind: "stations" } },
  { id: "stationBuild3", nameKey: "tech.stationBuild3.name", descKey: "tech.stationBuild", tier: 8, row: 5, prerequisites: ["stationBuild2"], cost: { resource: "credits", amount: 40000 }, unlocks: { kind: "stations" } },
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
  { id: "tradeCrystals", nameKey: "structure.tradeCrystals", descKey: "tech.tradeCrystals", tier: 6, row: 2, prerequisites: ["tradeMetal"], requires: { kind: "stations", count: 1 }, cost: { resource: "credits", amount: 2500 }, unlocks: { kind: "structure", id: "tradeCrystals" } },
  { id: "longRangeRelay", nameKey: "upgrade.longRangeRelay", descKey: "tech.longRangeRelay", tier: 7, row: 0, prerequisites: ["droneFirmware"], cost: { resource: "credits", amount: 3000 }, unlocks: { kind: "upgrade", id: "longRangeRelay" } },
  { id: "aurexContacts", nameKey: "upgrade.aurexContacts", descKey: "tech.aurexContacts", tier: 7, row: 1, prerequisites: ["smelterPatent"], requires: { kind: "stations", count: 1 }, cost: { resource: "credits", amount: 6000 }, unlocks: { kind: "upgrade", id: "aurexContacts" } },
  { id: "planetLanding", nameKey: "tech.planetLanding.name", descKey: "tech.planetLanding", tier: 7, row: 2, prerequisites: ["tradeCrystals"], requires: { kind: "stations", count: 2 }, cost: { resource: "credits", amount: 8000 }, unlocks: { kind: "colonies" } },
  // Mk generations of full slots (M9, roadmap 0.5): Mk II mid game, Mk III after the second station.
  { id: "mk2", nameKey: "tech.mk2.name", descKey: "tech.mk2", tier: 6, row: 4, prerequisites: ["heavyDrone", "smelterPatent"], cost: { resource: "credits", amount: 5000 }, unlocks: { kind: "generation", mk: 2 } },
  { id: "mk3", nameKey: "tech.mk3.name", descKey: "tech.mk3", tier: 8, row: 4, prerequisites: ["mk2", "stationBuild2"], cost: { resource: "credits", amount: 40000 }, unlocks: { kind: "generation", mk: 3 } },
  { id: "aurexAutomation", nameKey: "upgrade.aurexAutomation", descKey: "tech.aurexAutomation", tier: 7, row: 3, prerequisites: ["storageComplex"], cost: { resource: "credits", amount: 5000 }, unlocks: { kind: "upgrade", id: "aurexAutomation" } },
  { id: "expeditionShip", nameKey: "tech.expeditionShip.name", descKey: "tech.expeditionShip", tier: 7, row: 6, prerequisites: ["stationBuild1"], cost: { resource: "credits", amount: 10000 }, unlocks: { kind: "expedition" } },
  { id: "stationExpansion", nameKey: "structure.stationExpansion", descKey: "tech.stationExpansion", tier: 8, row: 6, prerequisites: ["stationBuild2"], cost: { resource: "credits", amount: 20000 }, unlocks: { kind: "structure", id: "stationExpansion" } },
  // The jump gate: after stations II and planet landing, not the whole tree, so it fits 2-4 h (M8 plan).
  { id: "jumpGate", nameKey: "tech.jumpGate.name", descKey: "tech.jumpGate", tier: 9, row: 2, prerequisites: ["stationBuild2", "planetLanding"], cost: { resource: "credits", amount: 50000 }, unlocks: { kind: "gate" } },
  { id: "planetTrade", nameKey: "tech.planetTrade.name", descKey: "tech.planetTrade", tier: 8, row: 2, prerequisites: ["planetLanding", "aurexContacts"], cost: { resource: "credits", amount: 15000 }, unlocks: { kind: "tradePosts" } },
];

/** Crystals on top of the cost from tier 6 on: crystals are the research currency (roadmap 0.3, C7). TODO(balance). */
export const crystalsByTier: Readonly<Record<number, number>> = { 6: 25, 7: 80, 8: 200, 9: 300 };

export const tech: readonly TechNode[] = nodes.map((n) => (crystalsByTier[n.tier] ? { ...n, crystals: crystalsByTier[n.tier] } : n));

/**
 * Round trip of the probe in seconds per tier: 10 s at the start, from tier 5 minutes (2/5/10/20 min), so
 * compute cores are worth something there (roadmap 0.3, A1). TODO(balance).
 */
export const probeSeconds: readonly number[] = [10, 16, 24, 40, 120, 300, 600, 1200, 1800];

/** One compute core cuts 5 s off a probe trip, at most half of it. */
export const probeBoost: ProbeBoostBalance = { msPerCore: 5000, maxShare: 0.5 };
