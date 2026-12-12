import { D, type Decimal } from "../decimal";
import { emptyClaudeState, type ClaudeState } from "../claude";
import type { GameState, ResourceId, Settings } from "../types";
import { SAVE_VERSION, migrate } from "./migrations";

/** On-disk shape of the current version. Decimal values are stored as strings. */
interface SaveV4 {
  version: 4;
  savedAt: number;
  lastTickAt: number;
  resources: Record<ResourceId, string>;
  generators: Record<string, number>;
  stats: { producedOre: string };
  /** Plain numbers; null in saves migrated from v1. */
  claude: ClaudeState | null;
  settings: Settings;
  systemSeed: number;
}

const RESOURCE_IDS: readonly ResourceId[] = ["ore", "computeCores"];

export function serialize(state: GameState, savedAt: number): string {
  const save: SaveV4 = {
    version: SAVE_VERSION,
    savedAt,
    lastTickAt: state.lastTickAt,
    resources: { ore: state.resources.ore.toString(), computeCores: state.resources.computeCores.toString() },
    generators: { ...state.generators },
    stats: { producedOre: state.stats.producedOre.toString() },
    claude: state.claude,
    settings: state.settings,
    systemSeed: state.systemSeed,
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
    stats: { producedOre: parseDecimal(stats.producedOre ?? "0", "stats.producedOre") },
    claude: parseClaude(save.claude),
    settings: { notifyWhenWaiting: isRecord(save.settings) && save.settings.notifyWhenWaiting === true },
    systemSeed: parseSeed(save.systemSeed),
  };
}

function parseSeed(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 0xffffffff) throw new Error("Invalid systemSeed");
  return value;
}

function num(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
}

/** Lenient: bad bookkeeping data must never make a save unloadable. */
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
    },
  };
}
