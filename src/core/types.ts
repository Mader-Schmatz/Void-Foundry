import type { ClaudeBalance, ClaudeState } from "./claude";
import type { Decimal } from "./decimal";

export type ResourceId = "ore" | "metal" | "crystals" | "computeCores";
export const RESOURCE_IDS: readonly ResourceId[] = ["ore", "metal", "crystals", "computeCores"];
export type GeneratorId = string;

export interface GameState {
  /** Epoch ms of the last simulated moment. Time always comes from timestamps, never from tick counts. */
  lastTickAt: number;
  resources: Record<ResourceId, Decimal>;
  /** Owned count per generator id. */
  generators: Record<GeneratorId, number>;
  stats: {
    producedOre: Decimal;
    producedMetal: Decimal;
  };
  claude: ClaudeState;
  settings: Settings;
  /** Seed of the procedurally generated solar system; fixed for a playthrough. */
  systemSeed: number;
  fields: FieldState;
  story: StoryState;
}

export interface Settings {
  /** Windows toast when Claude waits for the player. Off by default (the game stays quiet). */
  notifyWhenWaiting: boolean;
}

export interface FieldState {
  scouted: string[];
  /** Field the mining drones work on. */
  active: string;
  /** Running survey; finishes by itself, also while the game is closed. */
  scouting: { id: string; doneAt: number } | null;
}

export interface StoryState {
  introSeen: boolean;
  /** Unlocked log entries in order. */
  log: { id: string; at: number }[];
  /** Number of log entries the player has already opened. */
  read: number;
}

export type Cost = { resource: ResourceId; base: number; growth: number };

export interface GeneratorDef {
  id: GeneratorId;
  nameKey: string;
  descKey: string;
  cost: Cost;
  /** Output per owned unit and second. */
  produces?: { resource: ResourceId; rate: number };
  /** Input per owned unit and second (converters). */
  consumes?: { resource: ResourceId; rate: number };
  /** Positive: supplies energy, negative: needs energy. */
  energy?: number;
  /** Mining drones: output depends on the active asteroid field. */
  mining?: boolean;
  /** Shown and buyable once this many of another generator are owned. */
  requires?: { generator: GeneratorId; count: number };
}

export interface FieldDef {
  id: string;
  nameKey: string;
  /** Position along the belt, relative to the ship's start angle (radians). */
  angleOffset: number;
  oreMultiplier: number;
  /** Crystals per drone and second. */
  crystalRate: number;
  /** null: known from the start. */
  survey: { resource: ResourceId; amount: number; minutes: number } | null;
}

export type StoryTrigger =
  | { kind: "start" }
  | { kind: "owned"; generator: GeneratorId; count: number }
  | { kind: "produced"; resource: "ore" | "metal"; amount: number }
  | { kind: "resource"; resource: ResourceId; amount: number }
  | { kind: "scouted"; count: number };

export interface StoryEntry {
  id: string;
  from: "aurex" | "helion" | "ship";
  titleKey: string;
  bodyKey: string;
  trigger: StoryTrigger;
}

/** Content and balance the core runs on. Passed in so the core never imports content directly. */
export interface GameRules {
  generators: readonly GeneratorDef[];
  fields: readonly FieldDef[];
  story: readonly StoryEntry[];
  claude: ClaudeBalance;
}
