import type { Decimal } from "./decimal";

export type ResourceId = "ore" | "computeCores";
export type GeneratorId = string;

export interface GameState {
  /** Epoch ms of the last simulated moment. Time always comes from timestamps, never from tick counts. */
  lastTickAt: number;
  resources: Record<ResourceId, Decimal>;
  /** Owned count per generator id. */
  generators: Record<GeneratorId, number>;
  stats: {
    producedOre: Decimal;
  };
}

export interface GeneratorDef {
  id: GeneratorId;
  nameKey: string;
  produces: ResourceId;
  /** Units per second for one owned generator. */
  baseRate: number;
  costResource: ResourceId;
  baseCost: number;
  /** Cost = baseCost * costGrowth^owned. */
  costGrowth: number;
}
