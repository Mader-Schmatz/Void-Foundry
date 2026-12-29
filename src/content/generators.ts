import type { GeneratorDef } from "../core/types";

/** TODO(balance): first rough values. Target: first refinery after ~10 min, first prestige after 2-4 h. */
export const generators: readonly GeneratorDef[] = [
  {
    id: "miningDrone",
    nameKey: "generator.miningDrone",
    descKey: "generator.miningDrone.desc",
    cost: { resource: "ore", base: 10, growth: 1.15 },
    produces: { resource: "ore", rate: 1 },
    mining: true,
  },
  {
    id: "solarArray",
    nameKey: "generator.solarArray",
    descKey: "generator.solarArray.desc",
    cost: { resource: "ore", base: 60, growth: 1.2 },
    energy: 3,
  },
  {
    id: "refinery",
    nameKey: "generator.refinery",
    descKey: "generator.refinery.desc",
    cost: { resource: "ore", base: 150, growth: 1.25 },
    consumes: { resource: "ore", rate: 3 },
    produces: { resource: "metal", rate: 1 },
    energy: -2,
  },
  {
    id: "heavyDrone",
    nameKey: "generator.heavyDrone",
    descKey: "generator.heavyDrone.desc",
    cost: { resource: "metal", base: 40, growth: 1.18 },
    produces: { resource: "ore", rate: 8 },
    mining: true,
    energy: -1,
  },
  {
    id: "powerNode",
    nameKey: "generator.powerNode",
    descKey: "generator.powerNode.desc",
    cost: { resource: "ore", base: 120, growth: 1.6 },
    support: true,
  },
  // Henrik's foundry (M12, Julian 2026-12-29): blueprint after the first deal with him. TODO(balance).
  {
    id: "foundry",
    nameKey: "generator.foundry",
    descKey: "generator.foundry.desc",
    cost: { resource: "metal", base: 20_000, growth: 1.35 },
    smelts: { metal: 20, crystals: 0.2, rate: 1 },
    energy: -3,
    requiresDeals: { character: "henrik", count: 1 },
  },
];
