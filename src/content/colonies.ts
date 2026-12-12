import type { ColonyBalance } from "../core/types";

/** Planetary expansion. TODO(balance): first estimates. */
export const colonies: ColonyBalance = {
  kinds: {
    lava: { output: { resource: "metal", rate: 3 }, descKey: "colony.lava" },
    rocky: { output: { resource: "ore", rate: 40 }, descKey: "colony.rocky" },
    ocean: { output: { resource: "credits", rate: 8 }, descKey: "colony.ocean" },
    ice: { output: { resource: "crystals", rate: 0.03 }, descKey: "colony.ice" },
    gas: { output: { resource: "energy", rate: 25 }, descKey: "colony.gas" },
  },
  outpostCost: { resource: "credits", base: 8000, growth: 2.2, perIndex: 0.6 },
  outpostMaxLevel: 5,
  tradePostCost: { resource: "credits", base: 20000, perIndex: 0.5 },
  tradePostBonus: 0.2,
  requires: { kind: "structure", structure: "nexus", level: 3 },
};
