import type { ClaudeBalance, ClaudeState } from "./claude";
import type { Decimal } from "./decimal";

export type ResourceId = "ore" | "metal" | "crystals" | "credits" | "computeCores";
export const RESOURCE_IDS: readonly ResourceId[] = ["ore", "metal", "crystals", "credits", "computeCores"];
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
  /** Level per structure id (0 or missing: not built). */
  structures: Record<string, number>;
  /** Bought upgrade ids. */
  upgrades: string[];
  /** Settlements on planets, keyed by planet id of the generated system. */
  planets: Record<string, PlanetColony>;
  tech: TechState;
  difficulty: Difficulty;
  ship: ShipState;
  /** Modules on the build platform, keyed by hex plot ("q,r"). */
  platform: PlatformState;
  /** Storage stations per asteroid field. */
  storages: Record<string, FieldStorage>;
}

/**
 * Where the ship is: "field:<id>", "planet:<id>" or "station:<structureId>".
 * At the active field the drones deliver straight into the hold.
 */
export type ShipLocation = string;

export interface ShipState {
  /** null while travelling. */
  at: ShipLocation | null;
  travel: { from: ShipLocation; to: ShipLocation; departAt: number; arriveAt: number } | null;
}

export type StorageKind = "simple" | "complex";
export type StorageItem = "ore" | "crystals";
export type StorageSlot = { item: StorageItem; amount: number } | null;

export interface StorageStation {
  level: number;
  slots: StorageSlot[];
}

export type FieldStorage = Partial<Record<StorageKind, StorageStation>>;

export interface StorageDef {
  startSlots: number;
  slotsPerLevel: number;
  maxSlots: number;
  /** Grid width in the storage window. */
  columns: number;
  /** Most units one slot holds. */
  stack: number;
  cost: { resource: ResourceId; base: number; growth: number };
}

export interface StorageBalance {
  kinds: Record<StorageKind, StorageDef>;
  /** Map units per second. */
  shipSpeed: number;
  /** Ore burnt per flight: distance / distancePerOre, times (1 + perTech * researched nodes). */
  fuel: { distancePerOre: number; perTech: number; emergencySlowdown: number };
  minTravelSeconds: number;
}

export interface TechState {
  unlocked: string[];
  /** A probe on its way to the Aurex access point and back. Unlocks its node on return; never fails. */
  probe: { node: string; departAt: number; returnAt: number } | null;
}

export type TechUnlock =
  | { kind: "generator"; id: GeneratorId }
  | { kind: "structure"; id: string }
  | { kind: "upgrade"; id: string }
  | { kind: "colonies" }
  | { kind: "tradePosts" }
  | { kind: "storage"; id: StorageKind };

export interface TechNode {
  id: string;
  nameKey: string;
  descKey: string;
  /** Column in the tree; also sets the probe flight time. */
  tier: number;
  /** Row inside the column. */
  row: number;
  prerequisites: string[];
  /** Extra condition besides the prerequisites, e.g. a station level. */
  requires?: Requirement;
  cost: { resource: ResourceId; amount: number };
  unlocks: TechUnlock;
}

export interface PlanetColony {
  /** Copied from the system so the core needs no access to the generator. */
  kind: PlanetKindId;
  /** Position from the star (0 = innermost); farther planets cost more. */
  index: number;
  outpost: number;
  tradePost: boolean;
}

export type PlanetKindId = "lava" | "rocky" | "ocean" | "ice" | "gas";

export interface PlanetKindDef {
  /** Output per outpost level and second; energy is supplied, not stored. */
  output: { resource: ResourceId | "energy"; rate: number };
  descKey: string;
}

export interface ColonyBalance {
  kinds: Record<PlanetKindId, PlanetKindDef>;
  outpostCost: { resource: ResourceId; base: number; growth: number; perIndex: number };
  outpostMaxLevel: number;
  tradePostCost: { resource: ResourceId; base: number; perIndex: number };
  /** +this share on all credits per planetary trade post. */
  tradePostBonus: number;
  requires: Requirement;
}

export type Difficulty = "easy" | "normal" | "hard";
export const DIFFICULTIES: readonly Difficulty[] = ["easy", "normal", "hard"];

export interface DifficultyDef {
  /** Factor on all production. */
  production: number;
  /** Factor on what probes carry to the access point. */
  techCost: number;
  startingOre: number;
}

export type TextureQuality = "low" | "medium" | "high";

export interface Settings {
  /** Windows toast when Claude waits for the player. Off by default (the game stays quiet). */
  notifyWhenWaiting: boolean;
  /** Frame rate cap of the map (15-120). */
  maxFps: number;
  /** Lower the frame rate while the window has no focus. */
  throttleBackground: boolean;
  /** Detail of planet, asteroid and ship textures. */
  textureQuality: TextureQuality;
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
  survey: { resource: ResourceId; amount: number } | null;
}

export type Requirement =
  | { kind: "structure"; structure: string; level: number }
  | { kind: "produced"; resource: "ore" | "metal"; amount: number }
  | { kind: "generator"; generator: GeneratorId; count: number };

export interface StructureDef {
  id: string;
  nameKey: string;
  descKey: string;
  /** Where it appears on the map. */
  site: "ship" | "space" | "platform";
  maxLevel: number;
  cost: Cost;
  effect:
    /** +perLevel to every production multiplier. */
    | { kind: "productionBonus"; perLevel: number }
    /** Sells `resource` automatically: rate per level and second, price in credits per unit. */
    | { kind: "trade"; resource: ResourceId; ratePerLevel: number; price: number }
    /** Docks asteroid segments to the build platform: more plots. */
    | { kind: "plots" };
  requires?: Requirement;
}

export type UpgradeTarget = "ore" | "metal" | "crystals" | "credits";

export interface UpgradeDef {
  id: string;
  nameKey: string;
  descKey: string;
  cost: { resource: ResourceId; amount: number };
  effect:
    | { kind: "multiplier"; target: UpgradeTarget; value: number }
    | { kind: "offlineCap"; hours: number }
    /** Strengthens all neighbourhood bonuses of the platform (added to the layout strength). */
    | { kind: "layoutStrength"; value: number };
  requires?: Requirement;
}

export type StoryTrigger =
  | { kind: "start" }
  | { kind: "owned"; generator: GeneratorId; count: number }
  | { kind: "produced"; resource: "ore" | "metal"; amount: number }
  | { kind: "resource"; resource: ResourceId; amount: number }
  | { kind: "scouted"; count: number }
  | { kind: "structure"; structure: string; level: number }
  | { kind: "outposts"; count: number };

export interface StoryEntry {
  id: string;
  from: "aurex" | "helion" | "ship";
  titleKey: string;
  bodyKey: string;
  trigger: StoryTrigger;
}

/** Content and balance the core runs on. Passed in so the core never imports content directly. */
/** A module on the platform: one generator kind with a level (= how many of it you own there). */
export interface PlatformModule {
  kind: GeneratorId;
  level: number;
}

export interface PlatformState {
  modules: Record<string, PlatformModule>;
}

export type PlotTerrain = "sunward" | "crystal" | null;

export interface LayoutBalance {
  startPlots: number;
  plotsPerNexusLevel: number;
  plotsPerSegment: number;
  /** Refinery bonus per adjacent solar module. */
  perSolarNeighbour: number;
  /** Refinery bonus per adjacent drone module (short ways). */
  perMineNeighbour: number;
  /** Solar module on a sunward plot. */
  sunward: number;
  /** Cap of the summed bonus of one module. */
  capPerModule: number;
  /** Share of plots with special terrain. */
  sunwardShare: number;
  crystalShare: number;
}

export interface GameRules {
  generators: readonly GeneratorDef[];
  fields: readonly FieldDef[];
  story: readonly StoryEntry[];
  structures: readonly StructureDef[];
  upgrades: readonly UpgradeDef[];
  colonies: ColonyBalance;
  tech: readonly TechNode[];
  /** Probe round trip in seconds per tier (index = tier - 1); the last value is used beyond. */
  probeSeconds: readonly number[];
  /** Survey time in seconds by how many fields are already scouted (index); the last value is used beyond. */
  surveySeconds: readonly number[];
  claude: ClaudeBalance;
  difficulty: Readonly<Record<Difficulty, DifficultyDef>>;
  storage: StorageBalance;
  layout: LayoutBalance;
}
