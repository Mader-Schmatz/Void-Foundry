import type { ClaudeBalance, ClaudeState } from "./claude";
import type { Decimal } from "./decimal";

export type ResourceId = "ore" | "metal" | "crystals" | "credits" | "computeCores" | "alloy";
export const RESOURCE_IDS: readonly ResourceId[] = ["ore", "metal", "crystals", "credits", "computeCores", "alloy"];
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
    /** How often Aurex's start aid topped up the ore. */
    aid: number;
    /** Credits earned by overflow export (what no hold or container could take). */
    exported: Decimal;
    /** Credits earned in this system (trade, export, services, contracts, market). */
    earnedCredits: Decimal;
    /** Crystals mined in this system (hold, station storage and export). */
    minedCrystals: Decimal;
    /** Game time in this system, offline included. */
    playMs: number;
  };
  /** Survives jumps: stardust, history and lifetime counters. */
  meta: MetaState;
  /** Jump gate under construction at the access point: segments done and what lies in the current one. */
  gate: GateState;
  /** Modifier of this system (R20); "calm" has none. */
  modifier: string;
  claude: ClaudeState;
  settings: Settings;
  /** Seed of the procedurally generated solar system; fixed for a playthrough. */
  systemSeed: number;
  fields: FieldState;
  story: StoryState;
  goals: GoalState;
  /** Level per structure id (0 or missing: not built). */
  structures: Record<string, number>;
  /** Bought upgrade ids. */
  upgrades: string[];
  /** Settlements on planets, keyed by planet id of the generated system. */
  planets: Record<string, PlanetColony>;
  tech: TechState;
  difficulty: Difficulty;
  ship: ShipState;
  /**
   * Slots keyed "base:type:index" (base "ship" or a space station id like "s1"): solar panels on arms ("solar")
   * and interior slots in a row ("slot", one generator kind each; drones included, then the slot is their hangar).
   */
  bays: Record<string, Bay>;
  /** Owned units that sit in no slot (removed or no room): kept, never lost. */
  depot: Record<GeneratorId, number>;
  /** Generation (Mk) per slot key, only entries above 1. Belongs to the slot, whatever stands in it. */
  slotMk: Record<string, number>;
  /** Aurex concessions bought in this system (M14); they end with the jump. */
  concessions: number;
  /** Event inbox (M10): offers, running boni and what events gave for this system. */
  inbox: InboxState;
  /** The expedition ship (M10): built or not, its own modules, the running mission. */
  expedition: ExpeditionState;
  /** Counters of this system for the statistics and achievements (M11). */
  counters: GameCounters;
  /** Hull, modules and the travelling trader. */
  vessel: VesselState;
  /** Space stations (outposts) at fields and planets, at most one per place. */
  stations: SpaceStation[];
  /** The trade station: where it is (null: not built yet). */
  trade: { at: ShipLocation | null };
  /** Trade station services: visitors, fees, contracts. */
  station: StationState;
  /** Old storage stations per asteroid field (before space stations): kept until emptied, no longer filled. */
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
  /** Ore burnt per flight: distance / distancePerOre, times sqrt(ship mass / mass.reference). */
  fuel: { distancePerOre: number; emergencySlowdown: number };
  minTravelSeconds: number;
  /**
   * A station's container stacks hold this many seconds of its drones' output (without the Claude boost) per
   * container start size; never less than the kind's own stack (Julian, 2026-12-19: ~45 min).
   */
  bufferSeconds: number;
  /** What fits nowhere goes to Aurex freighters at these credits per unit (40 % of the base price). */
  exportPrice: Record<"ore" | "metal" | "crystals", number>;
}

export interface TechState {
  unlocked: string[];
  /** A probe on its way to the Aurex access point and back. Unlocks its node on return; never fails. */
  /** boostMs: time already cut off the trip with compute cores. */
  probe: { node: string; departAt: number; returnAt: number; boostMs: number } | null;
}

export type TechUnlock =
  | { kind: "generator"; id: GeneratorId }
  | { kind: "structure"; id: string }
  | { kind: "upgrade"; id: string }
  | { kind: "colonies" }
  | { kind: "tradePosts" }
  | { kind: "storage"; id: StorageKind }
  /** Aurex certificate: drones may mine on planets. */
  | { kind: "planetMining" }
  /** One more space station may be built (the first node brings the blueprint). */
  | { kind: "stations" }
  /** Drones reach one field further along the belt. */
  | { kind: "droneRange" }
  /** Blueprint of the jump gate at the access point. */
  | { kind: "gate" }
  /** The expedition ship may be built. */
  | { kind: "expedition" }
  /** Slots may be upgraded to this generation (Mk II, Mk III). */
  | { kind: "generation"; mk: number };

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
  /** Crystals the probe carries on top (higher tiers). */
  crystals?: number;
  unlocks: TechUnlock;
}

/** Compute cores shorten a probe trip: msPerCore each, at most maxShare of the trip (Julian, 2026-12-19, A1). */
export interface ProbeBoostBalance {
  msPerCore: number;
  maxShare: number;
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
  /** Aurex automation buys only while this share of the paying resource stays in the hold (0.25 / 0.5 / 0.75). */
  autoReserve: number;
  /** Short calm animations after a player action (M13): probe launch, expedition departure, gate jump. */
  animations: boolean;
}

export interface FieldState {
  scouted: string[];
  /** Field the mining drones work on. */
  active: string;
  /** Running survey; finishes by itself, also while the game is closed. */
  scouting: { id: string; doneAt: number } | null;
  /**
   * Ore multiplier per field id that overrides the seeded one. Only saves from before v18 have it, so their
   * fields keep the yields they had.
   */
  fixedYield?: Record<string, number>;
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
  /** Mining drones: live in interior slots and mine where they are deployed (only on site). */
  mining?: boolean;
  /** Produces nothing itself, only helps its neighbours in the ship (e.g. the power distributor). */
  support?: boolean;
  /** Shown and buyable once this many of another generator are owned. */
  requires?: { generator: GeneratorId; count: number };
  /** Blueprint from a person (M12): available after this many deals with them (kept across jumps). */
  requiresDeals?: { character: string; count: number };
  /** Foundry (M12): per unit and second, these inputs become `rate` alloy. */
  smelts?: { metal: number; crystals: number; rate: number };
}

export interface FieldDef {
  id: string;
  nameKey: string;
  /** Position along the belt, relative to the ship's start angle (radians). */
  angleOffset: number;
  /** Across the belt: -1 inner edge (towards the star) .. +1 outer edge. Outer fields yield more. */
  radial?: number;
  /**
   * Dangerous field: needs this much defence to fly there, scout and mine. While the ship is parked there
   * the hull takes damage (% of max per minute at the required defence, less with more); with at least half
   * the hull left the field yields `bonus` times more.
   */
  danger?: { defense: number; damagePerMinute: number; bonus: number };
  /** Base ore multiplier; the seeded yield factor of the world scales it. */
  oreMultiplier: number;
  /** Crystals per drone and second. */
  crystalRate: number;
}

/** Surveys cost the same for every field and get dearer with each field already known; yields vary per world. */
export interface FieldBalance {
  survey: { resource: ResourceId; base: number; growth: number };
  /** Yield factor: mean of two uniform draws in [min, max], seeded by world and field. */
  yieldFactor: { min: number; max: number };
}

export type Requirement =
  | { kind: "structure"; structure: string; level: number }
  | { kind: "produced"; resource: "ore" | "metal"; amount: number }
  | { kind: "generator"; generator: GeneratorId; count: number }
  | { kind: "stations"; count: number }
  | { kind: "deals"; character: string; count: number };

export interface StructureDef {
  id: string;
  nameKey: string;
  descKey: string;
  /** Where it is: part of the trade station (built and upgraded there) or of the ship. */
  site: "trade" | "interior";
  maxLevel: number;
  cost: Cost;
  effect:
    /** +perLevel to every production multiplier. */
    | { kind: "productionBonus"; perLevel: number }
    /** Sells `resource` automatically: rate per level and second, price in credits per unit. */
    | { kind: "trade"; resource: ResourceId; ratePerLevel: number; price: number }
    /** Ship expansion: one more interior slot per level. */
    | { kind: "shipSlots" }
    /** More solar slots around the ship. */
    | { kind: "solarSlots" }
    /** One more interior slot per level in every space station. */
    | { kind: "stationSlots" }
    /** Bigger cargo hold. */
    | { kind: "cargo" };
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
    /** Strengthens all neighbourhood bonuses in the ship (added to the layout strength). */
    | { kind: "layoutStrength"; value: number }
    /** Slots switched to "fill by itself" buy their units from surplus (R14). */
    | { kind: "automation" };
  requires?: Requirement;
}

export type StoryTrigger =
  | { kind: "start" }
  | { kind: "owned"; generator: GeneratorId; count: number }
  | { kind: "produced"; resource: "ore" | "metal"; amount: number }
  | { kind: "resource"; resource: ResourceId; amount: number }
  | { kind: "scouted"; count: number }
  | { kind: "structure"; structure: string; level: number }
  | { kind: "outposts"; count: number }
  /** Visitor ships that docked at the trade station. */
  | { kind: "visits"; count: number }
  | { kind: "stations"; count: number }
  /** Aurex's start aid arrived. */
  | { kind: "aid" }
  /** A goal of the goal bar is reached. */
  | { kind: "goal"; id: string }
  /** Finished jump gate segments. */
  | { kind: "gate"; segments: number }
  | { kind: "jumps"; count: number }
  /** Never by itself: an event or an expedition adds the entry. */
  | { kind: "manual" };

/** Condition of a goal in the goal bar: always a check of the state, never a counted event, so it works offline too. */
export type GoalCondition =
  | { kind: "scouted"; count: number }
  /** Ship parked at a scouted field. */
  | { kind: "atField" }
  | { kind: "tech"; id: string }
  /** Every node of the tree. */
  | { kind: "techAll" }
  | { kind: "owned"; generator: GeneratorId; count: number }
  /** Drone units working at a field or planet. */
  | { kind: "deployed"; count: number }
  | { kind: "produced"; resource: "ore" | "metal"; amount: number }
  | { kind: "stations"; count: number }
  | { kind: "tradeStation" }
  | { kind: "resource"; resource: ResourceId; amount: number }
  /** Finished jump gate segments. */
  | { kind: "gate"; segments: number };

export interface GoalDef {
  id: string;
  textKey: string;
  done: GoalCondition;
  /** Small thank-you from Aurex when the goal is reached. */
  reward?: { resource: ResourceId; amount: number };
}

/** Factors of a system modifier; 1 (or missing) means unchanged. */
export interface SystemEffects {
  solar: number;
  ore: number;
  crystals: number;
  /** Flight times. */
  travel: number;
  visitors: number;
  market: number;
}

export interface SystemModifierDef {
  id: string;
  nameKey: string;
  descKey: string;
  effects: Partial<SystemEffects>;
}

export type GateGood = "metal" | "crystals" | "credits";

export interface GateState {
  /** Finished segments; the gate is complete when this reaches the number of segments. */
  segment: number;
  /** Delivered into the current segment. */
  delivered: Record<GateGood, number>;
}

export interface GateSegmentDef {
  id: string;
  nameKey: string;
  need: Record<GateGood, number>;
}

export interface SystemRecord {
  seed: number;
  /** Value of the run when the player jumped, and the stardust it gave. */
  value: number;
  stardust: number;
  /** Time of the jump. */
  at: number;
  /** Play time in that system, its modifier and difficulty (v34; missing for older records). */
  playMs?: number;
  modifier?: string;
  difficulty?: Difficulty;
}

export interface LifetimeCounters {
  ore: Decimal;
  metal: Decimal;
  crystals: Decimal;
  credits: Decimal;
  exported: Decimal;
  playMs: number;
  /** Sums of the plain counters of all earlier systems. */
  counts: CountTotals;
}

/** Plain counters that add up over systems (M11). */
export interface CountTotals {
  expeditions: number;
  events: number;
  contracts: number;
  visitors: number;
  /** Player actions while the status bar said "Claude arbeitet". */
  actions: number;
}

/** Visitors of this system are `station.visits`, so they are not counted twice. */
export interface GameCounters extends Omit<CountTotals, "visitors"> {
  /** Game time without energy shortage right now, and the longest such stretch in this system. */
  energyOkMs: number;
  bestEnergyOkMs: number;
}

export interface MetaState {
  /** Unspent stardust (the shop takes from here). */
  stardust: number;
  /** All stardust ever earned: bonus and thresholds follow this, so spending never lowers them. */
  stardustTotal: number;
  jumps: number;
  /** Finished systems, oldest first. */
  systems: SystemRecord[];
  /** Sums of all finished systems; add the current system's stats for the full total. */
  lifetime: LifetimeCounters;
  /** Stardust shop: level per item. */
  shop: Record<string, number>;
  /** Achievements earned, in order (M11). They and their boni stay forever, across jumps. */
  achievements: { id: string; at: number }[];
  /** How many of them the player has already looked at (the stats button shows the rest). */
  achievementsSeen: number;
  /** People met (M12), by character id; they and their trust survive the jump. */
  characters: Record<string, CharacterState>;
  /** Ship paints bought in the stardust shop (M13), kept forever; the first one is free. */
  paints: string[];
  /** Paint on the ship now (one of paints). */
  paint: string;
}

/** A paint job for the player's ship (M13): hull colour, stripe band and trim, as CSS hex colours. */
export interface PaintDef {
  id: string;
  nameKey: string;
  /** Stardust; 0 = owned from the start. */
  cost: number;
  hull: string;
  stripe: string;
  trim: string;
}

/** What an achievement's bonus raises; all boni add up (M11). */
export type AchievementBonus = "production" | "ore" | "metal" | "crystals" | "credits" | "solar" | "fees" | "stardust";

/** When an achievement is earned. Game totals count all systems; "system" checks look at the current one. */
export type AchievementCheck =
  | { kind: "drones"; count: number }
  | { kind: "shipHangarsFull"; min: number }
  | { kind: "lifetime"; resource: "ore" | "metal" | "crystals" | "credits"; amount: number }
  | { kind: "generation"; mk: number }
  | { kind: "energyStreak"; ms: number }
  | { kind: "stations"; count: number }
  | { kind: "allSurveyed" }
  | { kind: "outpost" }
  | { kind: "deployedAt"; field: string }
  | { kind: "count"; counter: keyof CountTotals; amount: number }
  | { kind: "story"; ids: readonly string[] }
  | { kind: "gate"; withModifier: boolean }
  | { kind: "jumps"; count: number }
  | { kind: "claudeSessions"; count: number }
  | { kind: "claudeDays"; days: number };

export interface AchievementDef {
  id: string;
  group: "mining" | "processing" | "expansion" | "trade" | "expeditions" | "prestige" | "coding";
  nameKey: string;
  descKey: string;
  check: AchievementCheck;
  bonus: { kind: AchievementBonus; value: number };
}

/** Automatic bonus once this much stardust has been earned in all (C4). */
export interface StardustPerk {
  at: number;
  kind: "startDrones" | "probeTime" | "startTier" | "stationDrones";
  /** Drones, share of the probe time saved, or the highest tier whose blueprints come along. */
  value: number;
}

export type ShopEffect = "startOre" | "cargo" | "surveyTime" | "stationCost" | "probeTime" | "shipSlots" | "stationSlots";

/** Stardust shop item: permanent, bought with unspent stardust, never lowers the bonus (C4). */
export interface ShopItem {
  id: string;
  nameKey: string;
  descKey: string;
  cost: number;
  max: number;
  effect: ShopEffect;
  /** Per level: ore, share (0.1 = 10 %) or slots. */
  value: number;
}

/** Stardust formula and bonus (CLAUDE.md: central in src/core/prestige.ts, values here). */
export interface PrestigeBalance {
  base: number;
  perSqrt: number;
  divisor: number;
  /** Production bonus per stardust ever earned, additive. */
  bonusPerStardust: number;
  /** Run value of a unit of metal and of crystals, in credits. */
  metalValue: number;
  crystalValue: number;
  /** Leftover credits at the jump (M14): stardust x (1 + perLog x log10(1 + credits / unit)), at most +max. */
  leftover: { perLog: number; unit: number; max: number };
}

export interface GoalState {
  /** Reached goals in order. */
  done: string[];
  /** False in saves from before the goal bar: goals already met then count as done without a reward. */
  seeded: boolean;
}

export interface StoryEntry {
  id: string;
  from: "aurex" | "helion" | "ship" | "contact";
  /** For entries from a contact (M12): who tells it. */
  character?: string;
  titleKey: string;
  bodyKey: string;
  trigger: StoryTrigger;
}

/** A container docked at a space station: a storage of either kind. */
export interface StationContainer extends StorageStation {
  kind: StorageKind;
}

/** An outpost at a field or planet: interior slots (drones), solar panels and containers like the ship. */
export interface SpaceStation {
  /** "s1", "s2", ...: also the base of its slots ("s1:slot:0"). */
  id: string;
  /** "field:<id>" or "planet:<id>". */
  at: ShipLocation;
  containers: StationContainer[];
  /** Freight shuttle (R10): when it next brings goods to the ship; missing = none built. */
  shuttle?: { nextAt: number };
}

/** "ship" or a space station id. */
export type BaseId = string;
export type BayType = "solar" | "slot";

/** One slot: a solar panel or an interior slot, with a level (= units stacked there). */
export interface Bay {
  kind: GeneratorId;
  level: number;
  /** Drone slots: where the drones mine ("field:x" or "planet:y"), always on site; null = not deployed. */
  target: string | null;
  /** Aurex automation: the slot fills itself from surplus (missing = off). */
  auto?: boolean;
}

export type ModuleCategory = "mining" | "hull" | "defense";
export type Rarity = "common" | "rare" | "epic";

export interface ShipModule {
  id: number;
  category: ModuleCategory;
  rarity: Rarity;
}

export interface ModuleOffer {
  /** Unique per offer, so it can be bought only once. */
  key: string;
  category: ModuleCategory;
  rarity: Rarity;
  price: number;
}

export interface VesselState {
  /** Hull integrity as a share of the maximum (0..1; max = base + hull modules). */
  hull: number;
  /** Installed modules (at most the module slots). */
  modules: ShipModule[];
  /** Bought but not installed. */
  cargo: ShipModule[];
  /** A travelling trader waiting for the player, or null. */
  trader: { arrivedAt: number; offers: ModuleOffer[] } | null;
  nextTraderAt: number;
  nextId: number;
  /** Offer keys already bought (recent ones). */
  bought: string[];
}

export interface VesselBalance {
  hullBase: number;
  defenseBase: number;
  moduleSlots: number;
  slotsPerExpansion: number;
  maxModuleSlots: number;
  /** Bonus per module by rarity (common, rare, epic): mining as a share (0.015 = +1.5 %). */
  values: Record<ModuleCategory, readonly number[]>;
  caps: Record<ModuleCategory, number>;
  prices: readonly number[];
  rarityChance: { rare: number; epic: number };
  /** Share of max hull per minute. */
  repairPerMinute: number;
  /** Dangerous fields pay their bonus only above this share of max hull. */
  bonusHullShare: number;
  traderMinutes: number;
  /** The person who runs the travelling trader (M12). */
  traderCharacter?: string;
  shopHours: number;
}

export type FeeLevel = "low" | "mid" | "high";

export interface Contract {
  id: number;
  from: "aurex" | "trader";
  resource: "ore" | "metal" | "crystals";
  amount: number;
  reward: { resource: "credits" | "computeCores"; amount: number };
  expiresAt: number;
}

export interface StationState {
  fee: FeeLevel;
  fuelSales: boolean;
  repairs: boolean;
  rent: boolean;
  /** Docked visitors so far (fractional: visitors arrive as a rate). */
  visits: number;
  /** Open offers; they may expire after a generous accept window. */
  contracts: Contract[];
  /** Accepted contracts (at most `maxAccepted`); they never expire, the player can cancel them at a cost. */
  accepted: Contract[];
  /** Counter for contract ids and their seeds. */
  nextContract: number;
  /** Crystal purchases at the market (M14): demand pushes the price up and fades with game time. */
  crystalDemand: { value: number; at: number };
}

export interface BayBalance {
  /** Solar arms and interior slots of the ship. */
  ship: { solar: number; slots: number };
  slotsPerExpansion: number;
  /** Units one ship slot or solar panel holds (= its highest level). */
  maxLevel: number;
  /** Energy of a panel: base energy x solarGrowth^(level - 1), times the sun factor. */
  solarGrowth: number;
  /** Sun factor = belt distance / distance, clamped. */
  sun: { min: number; max: number };
  /** Fields on the outer half of the belt. */
  outerField: { ore: number; crystals: number };
  /** Every space station: solar arms and interior slots (drones only). */
  station: { solar: number; slots: number };
  solarPerRing: number;
  /** Planet yields per drone (multiplier on its ore rate, crystals per second). */
  planets: Partial<Record<"lava" | "rocky" | "ocean" | "ice" | "gas", { ore: number; crystals: number }>>;
}

export interface StationBalance {
  containerBays: number;
  /** Bays a container takes. */
  containerSize: Record<StorageKind, number>;
  /** Visitors per hour per trade station level. */
  visitorsPerHour: number;
  fees: Record<FeeLevel, { credits: number; traffic: number }>;
  fuel: { amount: number; price: number };
  repair: { metal: number; credits: number };
  rentPerSlotSecond: number;
  market: { metal: number; crystals: number; swing: number };
  /**
   * Buying crystals (M14): base price per crystal, packet size, demand added per packet (price x (1+demand)^2),
   * half-life of the demand in hours.
   */
  crystalBuy: { price: number; packet: number; demandPerPacket: number; halfLifeHours: number };
  /**
   * offers: open offers at a time; hours: accept window of an offer; maxAccepted: contracts held at once;
   * cancel costs cancelShare of the reward value (cores valued at coreValue credits each), at least cancelMin.
   */
  contracts: { offers: number; hours: number; maxAccepted: number; cancelShare: number; cancelMin: number; coreValue: number };
  /** Space stations: the first is free, then metal and credits, times growth for each further one. */
  build: { metal: number; credits: number; growth: number };
  /** Production bonus per space station. */
  productionPerStation: number;
  /** Credits to move the trade station to another place. */
  relocate: number;
  /** Price factors by place: metal sells worse near the star and better far out, crystals better far out. */
  placePrices: { metalInner: number; metalOuter: number; crystalsOuter: number };
}

export interface CargoBalance {
  /** Per resource (ore, metal, crystals) at cargo hold level 0. */
  base: number;
  /** Factor per cargo hold level. */
  perLevel: number;
}

export interface LayoutBalance {
  /** Refinery bonus per power distributor unit in a neighbouring interior slot (B6: 10 units = +50 %). */
  distributorPerUnit: number;
  /** Cap of the summed bonus of one slot. */
  capPerModule: number;
}

// ---------- inbox and events (M10) ----------

export type BuffKind = "solar" | "field";

/** A bonus that runs for game time from the moment it is taken (offline too). */
export interface Buff {
  kind: BuffKind;
  factor: number;
  /** Field target ("field:x") for field boni. */
  target?: string;
  leftMs: number;
}

/** What an event does when the player takes it. Amounts marked "scaled" are fixed when the event arrives. */
export type EventEffect =
  /** Sell a chosen share of the ore in the hold for base price x (1 + premium). */
  | { kind: "sellOre"; premium: number; resource?: "ore" | "metal"; price?: number }
  /** Pay metal (minutes of metal output, at least `min`) for compute cores or crystals (M12). */
  | { kind: "exchange"; minutes: number; min: number; cores?: number; crystals?: number }
  /** Buy up to `amount` of a resource for `price` credits each, a chosen share (M12: Henrik's alloy). */
  | { kind: "buy"; resource: ResourceId; amount: number; price: number }
  /** Pay crystals (scaled) for a module of this rarity, category seeded. */
  | { kind: "crystalTrade"; rarity: Rarity; crystals: number }
  /** A timed bonus from acceptance on; field boni need a field with drones. */
  | { kind: "buff"; buff: BuffKind; factor: number; minutes: number }
  /** Give metal (minutes of metal output, at least `min`) for a lasting fee bonus in this system. */
  | { kind: "donate"; minutes: number; min: number; feeBonus: number }
  /** The next probe flight is shorter by this share. */
  | { kind: "probeDiscount"; share: number }
  /** One chosen interior slot works better for the rest of this system. */
  | { kind: "slotBonus"; value: number }
  /** Compute cores (count for probes only, like contract cores). */
  | { kind: "cores"; amount: number }
  /** A story entry for the logbook. */
  | { kind: "story"; entry: string };

/** What the world must have before an event can come. */
export type EventNeed = "deployed" | "solar" | "trade" | "metal" | "crystals";

export interface EventDef {
  id: string;
  titleKey: string;
  bodyKey: string;
  weight: number;
  needs?: readonly EventNeed[];
  /** The person who brings this offer (M12); taking it counts as a deal with them. */
  character?: string;
  /** Comes only once that person's trust has reached this level. */
  minTrust?: number;
  /** Needs this generator owned (e.g. alloy offers only for players with a foundry hold). */
  needsGenerator?: string;
  effect: EventEffect;
}

/** A person who visits through the inbox (M12). Trust never falls (rule 1). */
export interface CharacterDef {
  id: string;
  nameKey: string;
  roleKey: string;
  bioKey: string;
  faction: "aurex" | "helion" | "free";
  /** Deals needed for trust levels 1..5 (all counted, never lost). */
  trustAt: readonly number[];
  /** Story entries (logbook, from this person) unlocked at a trust level. */
  story: readonly { trust: number; entry: string }[];
  /** Lasting effects from a trust level on. */
  perks: readonly CharacterPerk[];
  portrait: Portrait;
}

export type CharacterPerk =
  | { trust: number; kind: "moduleDiscount"; value: number }
  | { trust: number; kind: "rareModules"; value: number }
  | { trust: number; kind: "premium"; value: number };

/** Drawing parameters of a portrait (SVG, src/ui). */
export interface Portrait {
  skin: string;
  hair: string;
  hairStyle: "short" | "long" | "bun" | "bald" | "mohawk" | "curly";
  suit: string;
  accent: string;
  extra?: "glasses" | "visor" | "scar" | "earring" | "beard";
}

/** What the player has with a person: when met and how many deals. Kept across jumps. */
export interface CharacterState {
  met: number;
  deals: number;
}

export interface InboxItem {
  id: number;
  event: string;
  arrivedAt: number;
  /** Offers vanish after this time; null: waits forever (results). */
  expiresAt: number | null;
  /** Scaled amount fixed on arrival (metal to donate, crystals to pay); 0 if unused. */
  amount: number;
  /** Seed for anything random when it is taken (module category). */
  seed: number;
  /** An expedition result: what it brought. Results never expire and cannot be thrown away. */
  loot?: Loot;
}

/** What a finished expedition brought, fixed when it lands. */
export interface Loot {
  mission: string;
  resources: Partial<Record<ResourceId, number>>;
  modules: { category: ModuleCategory; rarity: Rarity }[];
  stardust: number;
  probeDiscount: number;
  buff: { kind: BuffKind; factor: number; minutes: number } | null;
  story: string | null;
}

export type MissionReward =
  /** Minutes of the current output (fixed at launch); credits are valued as metal x 5. */
  | { kind: "output"; resource: "ore" | "metal" | "crystals" | "credits"; minutes: number; min: number; chance?: number }
  | { kind: "module"; rarity: Rarity; chance?: number }
  | { kind: "cores"; amount: number }
  | { kind: "probeDiscount"; share: number }
  | { kind: "buff"; buff: BuffKind; factor: number; minutes: number }
  | { kind: "story"; entry: string }
  | { kind: "stardust"; min: number; max: number };

export interface MissionDef {
  id: string;
  nameKey: string;
  descKey: string;
  minutes: number;
  needs: { hull?: number; defense?: number; gate?: number };
  rewards: readonly MissionReward[];
}

export interface ExpeditionState {
  built: boolean;
  /** Installed in the expedition ship; they survive a jump like the main ship's. */
  modules: ShipModule[];
  mission: { id: string; startAt: number; endAt: number; seed: number; output: Record<"ore" | "metal" | "crystals" | "credits", number> } | null;
  /** Counter for seeds. */
  next: number;
}

export interface ExpeditionBalance {
  cost: { metal: number; credits: number };
  hullBase: number;
  defenseBase: number;
  moduleSlots: number;
  /** Both values at least this times the need: amounts x bonus and every chance once more. */
  wellEquipped: number;
  bonus: number;
}

export interface InboxState {
  items: InboxItem[];
  /** Counter for ids and seeds. */
  next: number;
  /** Game time when the next event arrives. */
  nextAt: number;
  buffs: Buff[];
  /** Lasting effects in this system: fee bonus, bonus per slot key, probe discount for the next flight. */
  feeBonus: number;
  slotBonus: Record<string, number>;
  probeDiscount: number;
}

export interface InboxBalance {
  /** Minutes between two events (seeded in between). */
  minMinutes: number;
  maxMinutes: number;
  maxOpen: number;
  offerHours: number;
}

/** Mk generations of a full slot (R6, C6). */
export interface GenerationBalance {
  /** Output factor per generation above Mk I (Mk n = factor^(n-1)). */
  factor: number;
  /** Highest generation. */
  max: number;
  /** Cost to reach Mk index+2 (index 0 = Mk II). */
  costs: readonly { metal: number; crystals: number; credits: number; alloy?: number }[];
  /** Generations that need deals with a person first (M12: Mk IV from Henrik). */
  requiresDeals?: readonly { mk: number; character: string; count: number }[];
  /** Share of the cost for a solar panel. */
  solarShare: number;
}

/** Aurex concessions (M14): a credit sink without end. Each level adds to production in this system. */
export interface ConcessionBalance {
  base: number;
  growth: number;
  /** Production bonus per level, added like the station bonus. */
  perLevel: number;
}

export interface GameRules {
  generators: readonly GeneratorDef[];
  fields: readonly FieldDef[];
  story: readonly StoryEntry[];
  goals: readonly GoalDef[];
  prestige: PrestigeBalance;
  gate: readonly GateSegmentDef[];
  systems: readonly SystemModifierDef[];
  perks: readonly StardustPerk[];
  shop: readonly ShopItem[];
  paints: readonly PaintDef[];
  concessions: ConcessionBalance;
  structures: readonly StructureDef[];
  upgrades: readonly UpgradeDef[];
  colonies: ColonyBalance;
  tech: readonly TechNode[];
  /** Probe round trip in seconds per tier (index = tier - 1); the last value is used beyond. */
  probeSeconds: readonly number[];
  probeBoost: ProbeBoostBalance;
  /** Survey time in seconds by how many fields are already scouted (index); the last value is used beyond. */
  surveySeconds: readonly number[];
  fieldBalance: FieldBalance;
  claude: ClaudeBalance;
  difficulty: Readonly<Record<Difficulty, DifficultyDef>>;
  storage: StorageBalance;
  layout: LayoutBalance;
  bays: BayBalance;
  station: StationBalance;
  vessel: VesselBalance;
  cargo: CargoBalance;
  mass: MassBalance;
  start: StartBalance;
  generations: GenerationBalance;
  events: readonly EventDef[];
  inbox: InboxBalance;
  missions: readonly MissionDef[];
  expedition: ExpeditionBalance;
  shuttle: ShuttleBalance;
  achievements: readonly AchievementDef[];
  characters: readonly CharacterDef[];
}

/** Freight shuttle per station (R10, M10). */
export interface ShuttleBalance {
  cost: { metal: number; credits: number };
  /** Minutes between two trips. */
  minutes: number;
  /** Load per trip as a share of the cargo hold. */
  loadShare: number;
}

/** Ship weight in tonnes. */
export interface MassBalance {
  hull: number;
  /** Per unit in a ship slot (drones, refineries, distributors, solar panels). */
  perUnit: Record<GeneratorId, number>;
  perStructureLevel: Record<string, number>;
  perModule: number;
  /** Mass at which a flight costs exactly distance / distancePerOre. */
  reference: number;
}

export interface StartBalance {
  /** Aurex tops up the ore for scouting, the drone blueprint and the first drone while no drone is owned. */
  aid: boolean;
}
