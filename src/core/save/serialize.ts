import { D, type Decimal } from "../decimal";
import type { GameState, ResourceId } from "../types";
import { SAVE_VERSION, migrate } from "./migrations";

/** On-disk shape of the current version. Decimal values are stored as strings. */
interface SaveV1 {
  version: 1;
  savedAt: number;
  lastTickAt: number;
  resources: Record<ResourceId, string>;
  generators: Record<string, number>;
  stats: { producedOre: string };
}

const RESOURCE_IDS: readonly ResourceId[] = ["ore", "computeCores"];

export function serialize(state: GameState, savedAt: number): string {
  const save: SaveV1 = {
    version: SAVE_VERSION,
    savedAt,
    lastTickAt: state.lastTickAt,
    resources: { ore: state.resources.ore.toString(), computeCores: state.resources.computeCores.toString() },
    generators: { ...state.generators },
    stats: { producedOre: state.stats.producedOre.toString() },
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
  };
}
