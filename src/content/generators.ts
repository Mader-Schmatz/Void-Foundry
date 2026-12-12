import type { GeneratorDef } from "../core/types";

/** TODO(balance): first rough values, tune together with M1. */
export const generators: readonly GeneratorDef[] = [
  {
    id: "miningDrone",
    nameKey: "generator.miningDrone",
    produces: "ore",
    baseRate: 1,
    costResource: "ore",
    baseCost: 10,
    costGrowth: 1.15,
  },
];
