import { D, type Decimal } from "../decimal";
import { HISTORY_DAYS, emptyClaudeState, type ClaudeState, type CodingDay } from "../claude";
import { RESOURCE_IDS, type FieldState, type PlanetColony, type PlanetKindId, type GameState, type ResourceId, type Settings, type StoryState, type GoalState, type MetaState, type SystemRecord, type GateState, type TechState, type Difficulty, DIFFICULTIES, type ShipState, type FieldStorage, type StorageSlot, type StorageStation, type Bay, type VesselState, type ShipModule, type ModuleOffer, type StationContainer, type SpaceStation, type StationState, type Contract, type InboxState, type InboxItem, type Buff, type ExpeditionState, type Loot, type GameCounters, type CountTotals, type CharacterState } from "../types";
import { SAVE_VERSION, migrate } from "./migrations";
import { parseSettings } from "../settings";
import { newStation } from "../stations";
import { newMeta } from "../prestige";
import { newGate } from "../gate";
import { newInbox } from "../inbox";
import { newExpedition } from "../expedition";
import { MODULE_CATEGORIES, RARITIES, newVessel } from "../vessel";

/** On-disk shape of the current version. Decimal values are stored as strings. */
interface SaveV33 {
  version: 39;
  savedAt: number;
  lastTickAt: number;
  resources: Record<ResourceId, string>;
  generators: Record<string, number>;
  stats: { producedOre: string; producedMetal: string; aid: number; exported: string; earnedCredits: string; minedCrystals: string; playMs: number };
  meta: SavedMeta;
  gate: GateState;
  modifier: string;
  /** Plain numbers; null in saves migrated from v1. */
  claude: ClaudeState | null;
  settings: Settings;
  systemSeed: number;
  fields: FieldState;
  story: StoryState;
  goals: GoalState;
  structures: Record<string, number>;
  upgrades: string[];
  planets: Record<string, PlanetColony>;
  tech: TechState;
  difficulty: Difficulty;
  ship: ShipState;
  storages: Record<string, FieldStorage>;
  bays: Record<string, Bay>;
  depot: Record<string, number>;
  slotMk: Record<string, number>;
  concessions: number;
  inbox: InboxState;
  expedition: ExpeditionState;
  counters: GameCounters;
  vessel: VesselState;
  stations: SpaceStation[];
  trade: { at: string | null };
  station: StationState;
}


export function serialize(state: GameState, savedAt: number): string {
  const save: SaveV33 = {
    version: SAVE_VERSION,
    savedAt,
    lastTickAt: state.lastTickAt,
    resources: Object.fromEntries(RESOURCE_IDS.map((id) => [id, state.resources[id].toString()])) as Record<ResourceId, string>,
    generators: { ...state.generators },
    stats: { producedOre: state.stats.producedOre.toString(), producedMetal: state.stats.producedMetal.toString(), aid: state.stats.aid, exported: state.stats.exported.toString(), earnedCredits: state.stats.earnedCredits.toString(), minedCrystals: state.stats.minedCrystals.toString(), playMs: state.stats.playMs },
    meta: saveMeta(state.meta),
    gate: state.gate,
    modifier: state.modifier,
    claude: state.claude,
    settings: state.settings,
    systemSeed: state.systemSeed,
    fields: state.fields,
    story: state.story,
    goals: state.goals,
    structures: state.structures,
    upgrades: state.upgrades,
    planets: state.planets,
    tech: state.tech,
    difficulty: state.difficulty,
    ship: state.ship,
    storages: state.storages,
    bays: state.bays,
    depot: state.depot,
    slotMk: state.slotMk,
    concessions: state.concessions,
    inbox: state.inbox,
    expedition: state.expedition,
    counters: state.counters,
    vessel: state.vessel,
    stations: state.stations,
    trade: state.trade,
    station: state.station,
  };
  return JSON.stringify(save);
}

function parseDecimal(value: unknown, field: string): Decimal {
  if (typeof value !== "string" && typeof value !== "number") throw new Error(`Invalid number in ${field}`);
  const d = D(value);
  if (!Number.isFinite(d.mag) || d.lt(0)) throw new Error(`Invalid number in ${field}`);
  return d;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Parses and migrates a savegame. Throws if it is corrupt, so the caller can fall back to a backup. */
export function deserialize(json: string): GameState {
  const parsed: unknown = JSON.parse(json);
  if (!isRecord(parsed)) throw new Error("Save is not an object");
  const save = migrate(parsed);
  const { resources, generators, stats, lastTickAt } = save;
  if (!isRecord(resources) || !isRecord(generators) || !isRecord(stats)) throw new Error("Save is missing sections");
  if (typeof lastTickAt !== "number" || !Number.isFinite(lastTickAt)) throw new Error("Invalid lastTickAt");

  const owned: Record<string, number> = {};
  for (const [id, count] of Object.entries(generators)) {
    if (typeof count !== "number" || !Number.isInteger(count) || count < 0) throw new Error(`Invalid count for ${id}`);
    owned[id] = count;
  }
  const res = {} as Record<ResourceId, Decimal>;
  for (const id of RESOURCE_IDS) res[id] = parseDecimal(resources[id] ?? "0", `resources.${id}`);

  return {
    lastTickAt,
    resources: res,
    generators: owned,
    stats: {
      producedOre: parseDecimal(stats.producedOre ?? "0", "stats.producedOre"),
      producedMetal: parseDecimal(stats.producedMetal ?? "0", "stats.producedMetal"),
      aid: typeof stats.aid === "number" && Number.isInteger(stats.aid) && stats.aid >= 0 ? stats.aid : 0,
      exported: parseDecimal(stats.exported ?? "0", "stats.exported").max(0),
      earnedCredits: parseDecimal(stats.earnedCredits ?? "0", "stats.earnedCredits").max(0),
      minedCrystals: parseDecimal(stats.minedCrystals ?? "0", "stats.minedCrystals").max(0),
      playMs: nonNegative(stats.playMs),
    },
    meta: parseMeta(save.meta),
    gate: parseGate(save.gate),
    modifier: typeof save.modifier === "string" && save.modifier ? save.modifier : "calm",
    claude: parseClaude(save.claude),
    settings: parseSettings(save.settings),
    systemSeed: parseSeed(save.systemSeed),
    fields: parseFields(save.fields),
    story: parseStory(save.story),
    goals: parseGoals(save.goals),
    structures: parseLevels(save.structures),
    upgrades: strings(save.upgrades),
    planets: parsePlanets(save.planets),
    tech: parseTech(save.tech),
    difficulty: DIFFICULTIES.includes(save.difficulty as Difficulty) ? (save.difficulty as Difficulty) : "normal",
    ship: parseShip(save.ship, parseFields(save.fields).active),
    storages: parseStorages(save.storages),
    bays: parseBays(save.bays),
    depot: parseLevels(save.depot ?? {}),
    slotMk: parseSlotMk(save.slotMk),
    concessions: typeof save.concessions === "number" && Number.isFinite(save.concessions) ? Math.max(0, Math.floor(save.concessions)) : 0,
    inbox: parseInbox(save.inbox, typeof save.lastTickAt === "number" ? save.lastTickAt : 0),
    expedition: parseExpedition(save.expedition),
    counters: parseCounters(save.counters),
    stations: parseStations(save.stations),
    trade: { at: isRecord(save.trade) && typeof save.trade.at === "string" && /^(field|planet|station):/.test(save.trade.at) ? save.trade.at : null },
    station: parseStationState(save.station),
    vessel: parseVessel(save.vessel),
  };
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

const KINDS: readonly PlanetKindId[] = ["lava", "rocky", "ocean", "ice", "gas"];

function parseTech(value: unknown): TechState {
  if (!isRecord(value)) throw new Error("Invalid tech");
  const p = value.probe;
  const probe =
    isRecord(p) && typeof p.node === "string" && typeof p.departAt === "number" && typeof p.returnAt === "number"
      ? { node: p.node, departAt: p.departAt, returnAt: p.returnAt, boostMs: typeof p.boostMs === "number" && p.boostMs > 0 ? p.boostMs : 0 }
      : null;
  return { unlocked: strings(value.unlocked), probe };
}

function parsePlanets(value: unknown): Record<string, PlanetColony> {
  if (!isRecord(value)) throw new Error("Invalid planets");
  const out: Record<string, PlanetColony> = {};
  for (const [id, c] of Object.entries(value)) {
    if (!isRecord(c) || !KINDS.includes(c.kind as PlanetKindId)) throw new Error(`Invalid colony ${id}`);
    out[id] = { kind: c.kind as PlanetKindId, index: num(c.index), outpost: Math.floor(num(c.outpost)), tradePost: c.tradePost === true };
  }
  return out;
}

function parseLevels(value: unknown): Record<string, number> {
  if (!isRecord(value)) throw new Error("Invalid structures");
  const out: Record<string, number> = {};
  for (const [id, level] of Object.entries(value)) {
    if (typeof level !== "number" || !Number.isInteger(level) || level < 0) throw new Error(`Invalid level for ${id}`);
    out[id] = level;
  }
  return out;
}

function parseFields(value: unknown): FieldState {
  if (!isRecord(value)) throw new Error("Invalid fields");
  const scouted = strings(value.scouted);
  // Empty: a new game that has not scouted a field yet.
  const active = typeof value.active === "string" && scouted.includes(value.active) ? value.active : (scouted[0] ?? "");
  const sc = value.scouting;
  const scouting = isRecord(sc) && typeof sc.id === "string" && typeof sc.doneAt === "number" ? { id: sc.id, doneAt: sc.doneAt } : null;
  const fy = value.fixedYield;
  if (!isRecord(fy)) return { scouted, active, scouting };
  const fixedYield: Record<string, number> = {};
  for (const [id, v] of Object.entries(fy)) if (typeof v === "number" && Number.isFinite(v) && v > 0) fixedYield[id] = v;
  return { scouted, active, scouting, fixedYield };
}

const nonNegative = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);

interface SavedMeta {
  stardust: number;
  stardustTotal: number;
  jumps: number;
  systems: SystemRecord[];
  lifetime: { ore: string; metal: string; crystals: string; credits: string; exported: string; playMs: number; counts: CountTotals };
  shop: Record<string, number>;
  achievements: { id: string; at: number }[];
  achievementsSeen: number;
  characters: Record<string, CharacterState>;
  paints: string[];
  paint: string;
}

function saveMeta(m: MetaState): SavedMeta {
  const l = m.lifetime;
  return {
    stardust: m.stardust,
    stardustTotal: m.stardustTotal,
    jumps: m.jumps,
    systems: m.systems,
    lifetime: { ore: l.ore.toString(), metal: l.metal.toString(), crystals: l.crystals.toString(), credits: l.credits.toString(), exported: l.exported.toString(), playMs: l.playMs, counts: l.counts },
    shop: m.shop,
    achievements: m.achievements,
    achievementsSeen: m.achievementsSeen,
    characters: m.characters,
    paints: m.paints,
    paint: m.paint,
  };
}

function parseMeta(value: unknown): MetaState {
  const d = newMeta();
  if (!isRecord(value)) return d;
  const l = isRecord(value.lifetime) ? value.lifetime : {};
  const dec = (k: string) => parseDecimal(l[k] ?? "0", `meta.lifetime.${k}`).max(0);
  const systems = Array.isArray(value.systems)
    ? value.systems.flatMap((x: unknown) =>
        isRecord(x) && typeof x.seed === "number"
          ? [<SystemRecord>
              {
                seed: x.seed,
                value: nonNegative(x.value),
                stardust: nonNegative(x.stardust),
                at: nonNegative(x.at),
                ...(typeof x.playMs === "number" ? { playMs: nonNegative(x.playMs) } : {}),
                ...(typeof x.modifier === "string" ? { modifier: x.modifier } : {}),
                ...(x.difficulty === "easy" || x.difficulty === "normal" || x.difficulty === "hard" ? { difficulty: x.difficulty } : {}),
              },
            ]
          : [],
      )
    : [];
  const stardustTotal = Math.floor(nonNegative(value.stardustTotal));
  const achievements: { id: string; at: number }[] = [];
  for (const x of Array.isArray(value.achievements) ? value.achievements : []) {
    if (isRecord(x) && typeof x.id === "string" && !achievements.some((a) => a.id === x.id)) achievements.push({ id: x.id, at: nonNegative(x.at) });
  }
  return {
    stardust: Math.min(stardustTotal, Math.floor(nonNegative(value.stardust))),
    stardustTotal,
    jumps: Math.floor(nonNegative(value.jumps)),
    systems,
    lifetime: { ore: dec("ore"), metal: dec("metal"), crystals: dec("crystals"), credits: dec("credits"), exported: dec("exported"), playMs: nonNegative(l.playMs), counts: parseCounts(l.counts) },
    shop: isRecord(value.shop) ? Object.fromEntries(Object.entries(value.shop).flatMap(([k, v]) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? [[k, v]] : []))) : {},
    achievements,
    achievementsSeen: Math.min(achievements.length, Math.floor(nonNegative(value.achievementsSeen))),
    characters: isRecord(value.characters)
      ? Object.fromEntries(
          Object.entries(value.characters).flatMap(([k, v]) => (isRecord(v) ? [[k, { met: nonNegative(v.met), deals: Math.floor(nonNegative(v.deals)) }]] : [])),
        )
      : {},
    ...parsePaints(value),
  };
}

/** Owned paints (strings, no doubles, the free one always) and the one on the ship (must be owned). */
function parsePaints(value: Record<string, unknown>): { paints: string[]; paint: string } {
  const d = newMeta();
  const paints = [...d.paints];
  for (const p of Array.isArray(value.paints) ? value.paints : []) if (typeof p === "string" && !paints.includes(p)) paints.push(p);
  const paint = typeof value.paint === "string" && paints.includes(value.paint) ? value.paint : d.paint;
  return { paints, paint };
}

function parseGate(value: unknown): GateState {
  const d = newGate();
  if (!isRecord(value)) return d;
  const dl = isRecord(value.delivered) ? value.delivered : {};
  return {
    segment: Math.floor(nonNegative(value.segment)),
    delivered: { metal: nonNegative(dl.metal), crystals: nonNegative(dl.crystals), credits: nonNegative(dl.credits) },
  };
}

function parseGoals(value: unknown): GoalState {
  if (!isRecord(value)) return { done: [], seeded: false };
  return { done: strings(value.done), seeded: value.seeded === true };
}

function parseStory(value: unknown): StoryState {
  if (!isRecord(value)) throw new Error("Invalid story");
  const log = Array.isArray(value.log)
    ? value.log.filter((l): l is { id: string; at: number } => isRecord(l) && typeof l.id === "string" && typeof l.at === "number").map((l) => ({ id: l.id, at: l.at }))
    : [];
  return { introSeen: value.introSeen === true, log, read: Math.min(num(value.read), log.length) };
}

function parseShip(value: unknown, active: string): ShipState {
  const v = isRecord(value) ? value : {};
  const loc = (x: unknown) => (typeof x === "string" && /^(field|planet|station|access):/.test(x) ? x : null);
  const t = isRecord(v.travel) ? v.travel : null;
  const from = t ? loc(t.from) : null;
  const to = t ? loc(t.to) : null;
  if (t && from && to && typeof t.departAt === "number" && typeof t.arriveAt === "number") {
    return { at: null, travel: { from, to, departAt: t.departAt, arriveAt: t.arriveAt } };
  }
  return { at: loc(v.at) ?? (active ? `field:${active}` : "access:aurex"), travel: null };
}

function parseStation(value: unknown): StorageStation | undefined {
  if (!isRecord(value) || typeof value.level !== "number" || value.level < 1 || !Array.isArray(value.slots)) return undefined;
  const slots: StorageSlot[] = value.slots.map((s: unknown) =>
    isRecord(s) && (s.item === "ore" || s.item === "crystals") && typeof s.amount === "number" && s.amount > 0 ? { item: s.item, amount: s.amount } : null,
  );
  return { level: Math.floor(value.level), slots };
}

const finite = (v: unknown, d = 0): number => (typeof v === "number" && Number.isFinite(v) ? v : d);

/** Inbox: anything broken is dropped (an offer less), never the whole save. */
function parseInbox(value: unknown, nowMs: number): InboxState {
  const fresh = newInbox(nowMs);
  if (!isRecord(value)) return fresh;
  const items: InboxItem[] = Array.isArray(value.items)
    ? value.items.flatMap((i): InboxItem[] =>
        isRecord(i) && typeof i.event === "string" && typeof i.id === "number"
          ? [{ id: i.id, event: i.event, arrivedAt: finite(i.arrivedAt), expiresAt: typeof i.expiresAt === "number" ? i.expiresAt : null, amount: finite(i.amount), seed: finite(i.seed), ...(isRecord(i.loot) ? { loot: parseLoot(i.loot) } : {}) }]
          : [],
      )
    : [];
  const buffs: Buff[] = Array.isArray(value.buffs)
    ? value.buffs.flatMap((b): Buff[] =>
        isRecord(b) && (b.kind === "solar" || b.kind === "field") && finite(b.leftMs) > 0
          ? [{ kind: b.kind, factor: finite(b.factor, 1), leftMs: finite(b.leftMs), ...(typeof b.target === "string" ? { target: b.target } : {}) }]
          : [],
      )
    : [];
  const slotBonus: Record<string, number> = {};
  if (isRecord(value.slotBonus)) for (const [k, v] of Object.entries(value.slotBonus)) if (typeof v === "number" && v > 0) slotBonus[k] = v;
  return { items, buffs, slotBonus, next: Math.max(1, Math.floor(finite(value.next, 1))), nextAt: finite(value.nextAt, fresh.nextAt), feeBonus: Math.max(0, finite(value.feeBonus)), probeDiscount: Math.min(0.5, Math.max(0, finite(value.probeDiscount))) };
}

function parseModules(value: unknown): ShipModule[] {
  return Array.isArray(value)
    ? value.flatMap((m): ShipModule[] =>
        isRecord(m) && typeof m.id === "number" && MODULE_CATEGORIES.includes(m.category as ShipModule["category"]) && RARITIES.includes(m.rarity as ShipModule["rarity"])
          ? [{ id: m.id, category: m.category as ShipModule["category"], rarity: m.rarity as ShipModule["rarity"] }]
          : [],
      )
    : [];
}

/** A result is kept even if parts of it are odd: unknown parts count as nothing. */
function parseLoot(v: Record<string, unknown>): Loot {
  const resources: Loot["resources"] = {};
  if (isRecord(v.resources)) for (const id of RESOURCE_IDS) if (typeof v.resources[id] === "number") resources[id] = v.resources[id] as number;
  const b = v.buff;
  return {
    mission: typeof v.mission === "string" ? v.mission : "",
    resources,
    modules: parseModules(Array.isArray(v.modules) ? v.modules.map((m, i) => (isRecord(m) ? { ...m, id: i } : m)) : []).map(({ category, rarity }) => ({ category, rarity })),
    stardust: Math.max(0, finite(v.stardust)),
    probeDiscount: Math.max(0, finite(v.probeDiscount)),
    buff: isRecord(b) && (b.kind === "solar" || b.kind === "field") ? { kind: b.kind, factor: finite(b.factor, 1), minutes: finite(b.minutes) } : null,
    story: typeof v.story === "string" ? v.story : null,
  };
}

function parseExpedition(value: unknown): ExpeditionState {
  const fresh = newExpedition();
  if (!isRecord(value)) return fresh;
  const m = value.mission;
  const out = isRecord(m) && isRecord(m.output) ? m.output : {};
  const mission =
    isRecord(m) && typeof m.id === "string"
      ? { id: m.id, startAt: finite(m.startAt), endAt: finite(m.endAt), seed: finite(m.seed), output: { ore: finite(out.ore), metal: finite(out.metal), crystals: finite(out.crystals), credits: finite(out.credits) } }
      : null;
  return { built: value.built === true, modules: parseModules(value.modules), mission, next: Math.max(1, Math.floor(finite(value.next, 1))) };
}

/** Generations above Mk I per slot key; anything odd is dropped (that slot is Mk I again). */
function parseSlotMk(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isRecord(value)) return out;
  for (const [key, mk] of Object.entries(value)) {
    if (/^(ship|s\d+):(solar|slot):\d+$/.test(key) && typeof mk === "number" && Number.isFinite(mk) && mk >= 2) out[key] = Math.floor(mk);
  }
  return out;
}

function parseBays(value: unknown): Record<string, Bay> {
  const out: Record<string, Bay> = {};
  if (!isRecord(value)) return out;
  for (const [key, b] of Object.entries(value)) {
    if (!/^(ship|s\d+):(solar|slot):\d+$/.test(key) || !isRecord(b) || typeof b.kind !== "string" || typeof b.level !== "number" || b.level < 1) continue;
    const target = typeof b.target === "string" && /^(field|planet):/.test(b.target) ? b.target : null;
    out[key] = b.auto === true ? { kind: b.kind, level: Math.floor(b.level), target, auto: true } : { kind: b.kind, level: Math.floor(b.level), target };
  }
  return out;
}

function parseStations(value: unknown): SpaceStation[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((v: unknown) => {
    if (!isRecord(v) || typeof v.id !== "string" || !/^s\d+$/.test(v.id) || seen.has(v.id) || typeof v.at !== "string" || !/^(field|planet|station):/.test(v.at)) return [];
    seen.add(v.id);
    const shuttle = isRecord(v.shuttle) && typeof v.shuttle.nextAt === "number" && Number.isFinite(v.shuttle.nextAt) ? { shuttle: { nextAt: v.shuttle.nextAt } } : {};
    return [{ id: v.id, at: v.at, containers: parseContainers(v.containers), ...shuttle }];
  });
}

function parseContainers(value: unknown): StationContainer[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((c: unknown) => {
    const st = parseStation(c);
    if (!st || !isRecord(c)) return [];
    return [{ ...st, kind: c.kind === "complex" ? ("complex" as const) : ("simple" as const) }];
  });
}

function parseStationState(value: unknown): StationState {
  const d = newStation();
  if (!isRecord(value)) return d;
  const fee = value.fee === "low" || value.fee === "high" ? value.fee : "mid";
  const parseContracts = (list: unknown): Contract[] => Array.isArray(list)
    ? list.flatMap((c: unknown) => {
        if (!isRecord(c) || typeof c.id !== "number" || typeof c.amount !== "number" || typeof c.expiresAt !== "number" || !isRecord(c.reward)) return [];
        const resource = c.resource === "metal" || c.resource === "crystals" ? c.resource : "ore";
        const reward = { resource: c.reward.resource === "computeCores" ? ("computeCores" as const) : ("credits" as const), amount: num(c.reward.amount) };
        return [{ id: c.id, from: c.from === "aurex" ? ("aurex" as const) : ("trader" as const), resource, amount: c.amount, reward, expiresAt: c.expiresAt } as Contract];
      })
    : [];
  const contracts = parseContracts(value.contracts);
  const accepted = parseContracts(value.accepted);
  return {
    fee,
    fuelSales: typeof value.fuelSales === "boolean" ? value.fuelSales : d.fuelSales,
    repairs: typeof value.repairs === "boolean" ? value.repairs : d.repairs,
    rent: typeof value.rent === "boolean" ? value.rent : d.rent,
    visits: num(value.visits),
    contracts,
    accepted,
    nextContract: typeof value.nextContract === "number" && value.nextContract >= 1 ? Math.floor(value.nextContract) : d.nextContract,
    crystalDemand: isRecord(value.crystalDemand) ? { value: num(value.crystalDemand.value), at: num(value.crystalDemand.at) } : d.crystalDemand,
  };
}



function parseStorages(value: unknown): Record<string, FieldStorage> {
  const out: Record<string, FieldStorage> = {};
  if (!isRecord(value)) return out;
  for (const [field, v] of Object.entries(value)) {
    if (!isRecord(v)) continue;
    const simple = parseStation(v.simple);
    const complex = parseStation(v.complex);
    out[field] = { ...(simple ? { simple } : {}), ...(complex ? { complex } : {}) };
  }
  return out;
}


function parseSeed(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 0xffffffff) throw new Error("Invalid systemSeed");
  return value;
}

function num(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
}

/** Lenient: bad bookkeeping data must never make a save unloadable. */
function parseHistory(value: unknown): CodingDay[] {
  if (!Array.isArray(value)) return [];
  const out = value.flatMap((d): CodingDay[] => {
    if (!isRecord(d) || typeof d.day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d.day)) return [];
    const t = isRecord(d.tokens) ? d.tokens : {};
    return [{ day: d.day, tokens: { input: num(t.input), output: num(t.output), cacheRead: num(t.cacheRead), cacheCreation: num(t.cacheCreation) }, toolCalls: num(d.toolCalls), sessions: num(d.sessions), workingMs: num(d.workingMs), waitingMs: num(d.waitingMs) }];
  });
  return out.sort((a, b) => (a.day < b.day ? -1 : 1)).slice(-HISTORY_DAYS);
}

function parseCounts(value: unknown): CountTotals {
  const v = isRecord(value) ? value : {};
  return { expeditions: Math.floor(num(v.expeditions)), events: Math.floor(num(v.events)), contracts: Math.floor(num(v.contracts)), visitors: Math.floor(num(v.visitors)), actions: Math.floor(num(v.actions)) };
}

function parseCounters(value: unknown): GameCounters {
  const v = isRecord(value) ? value : {};
  const { visitors: _v, ...c } = parseCounts(v);
  void _v;
  return { ...c, energyOkMs: num(v.energyOkMs), bestEnergyOkMs: num(v.bestEnergyOkMs) };
}

function parseClaude(value: unknown): ClaudeState {
  const empty = emptyClaudeState();
  if (!isRecord(value)) return empty;
  const totals = isRecord(value.totals) ? value.totals : {};
  const tokens = isRecord(totals.tokens) ? totals.tokens : {};
  const sessions: ClaudeState["sessions"] = {};
  if (isRecord(value.sessions)) {
    for (const [id, s] of Object.entries(value.sessions)) {
      if (isRecord(s) && typeof s.lastDay === "string") sessions[id] = { weighted: num(s.weighted), lastDay: s.lastDay };
    }
  }
  return {
    day: typeof value.day === "string" ? value.day : "",
    dayRawCores: num(value.dayRawCores),
    dayToolCalls: num(value.dayToolCalls),
    dayCores: num(value.dayCores),
    sessions,
    totals: {
      tokens: { input: num(tokens.input), output: num(tokens.output), cacheRead: num(tokens.cacheRead), cacheCreation: num(tokens.cacheCreation) },
      toolCalls: num(totals.toolCalls),
      sessions: num(totals.sessions),
      cores: num(totals.cores),
      workingMs: num(totals.workingMs),
      waitingMs: num(totals.waitingMs),
    },
    history: parseHistory(value.history),
    activeDays: Math.floor(num(value.activeDays)),
  };
}

function parseModule(v: unknown): ShipModule | null {
  if (!isRecord(v) || typeof v.id !== "number" || !MODULE_CATEGORIES.includes(v.category as ShipModule["category"]) || !RARITIES.includes(v.rarity as ShipModule["rarity"])) return null;
  return { id: v.id, category: v.category as ShipModule["category"], rarity: v.rarity as ShipModule["rarity"] };
}

function parseOffer(v: unknown): ModuleOffer | null {
  const m = isRecord(v) ? parseModule({ ...v, id: 0 }) : null;
  if (!m || !isRecord(v) || typeof v.key !== "string" || typeof v.price !== "number") return null;
  return { key: v.key, category: m.category, rarity: m.rarity, price: v.price };
}

function parseVessel(value: unknown): VesselState {
  const fresh = newVessel();
  if (!isRecord(value)) return fresh;
  const list = (x: unknown) => (Array.isArray(x) ? x.map(parseModule).filter((m): m is ShipModule => m !== null) : []);
  const tr = value.trader;
  const trader =
    isRecord(tr) && typeof tr.arrivedAt === "number" && Array.isArray(tr.offers)
      ? { arrivedAt: tr.arrivedAt, offers: tr.offers.map(parseOffer).filter((o): o is ModuleOffer => o !== null) }
      : null;
  const hull = typeof value.hull === "number" && Number.isFinite(value.hull) ? Math.min(1, Math.max(0, value.hull)) : 1;
  return {
    hull,
    modules: list(value.modules),
    cargo: list(value.cargo),
    trader: trader && trader.offers.length > 0 ? trader : null,
    nextTraderAt: typeof value.nextTraderAt === "number" ? value.nextTraderAt : 0,
    nextId: typeof value.nextId === "number" ? value.nextId : 1,
    bought: strings(value.bought),
  };
}
