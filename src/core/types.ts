import type { ClaudeBalance, ClaudeState } from "./claude";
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
  claude: ClaudeState;
}

/** Content and balance the core runs on. Passed in so the core never imports content directly. */
export interface GameRules {
  generators: readonly GeneratorDef[];
  claude: ClaudeBalance;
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
