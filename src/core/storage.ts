import { D } from "./decimal";
import { fieldLocation, shipAt } from "./ship";
import { techAllows } from "./tech";
import type { FieldStorage, GameRules, GameState, StorageItem, StorageKind, StorageSlot, StorageStation } from "./types";

/** Stack size per storage kind. */
export type StorageStacks = Record<StorageKind, number>;

export const storageStacks = (rules: GameRules): StorageStacks => ({ simple: rules.storage.kinds.simple.stack, complex: rules.storage.kinds.complex.stack });

export const STORAGE_KINDS: readonly StorageKind[] = ["simple", "complex"];

export function storageSlots(rules: GameRules, kind: StorageKind, level: number): number {
  const d = rules.storage.kinds[kind];
  return Math.min(d.maxSlots, d.startSlots + d.slotsPerLevel * (level - 1));
}

export function storageMaxLevel(rules: GameRules, kind: StorageKind): number {
  const d = rules.storage.kinds[kind];
  return 1 + Math.ceil((d.maxSlots - d.startSlots) / d.slotsPerLevel);
}

/** Cost of the next level (level 0 = building it). */
export function storageCost(rules: GameRules, kind: StorageKind, level: number) {
  const c = rules.storage.kinds[kind].cost;
  return { resource: c.resource, amount: D(c.growth).pow(level).mul(c.base) };
}

export function storageUnlocked(state: GameState, rules: GameRules, kind: StorageKind): boolean {
  return rules.tech.some((n) => n.unlocks.kind === "storage" && n.unlocks.id === kind) && techAllows(state, rules, (u) => u.kind === "storage" && u.id === kind);
}

/**
 * Old field storages (before space stations) are no longer built: containers at space stations replaced them.
 * Existing ones can still be upgraded and emptied.
 */
export function canUpgradeStorage(state: GameState, rules: GameRules, fieldId: string, kind: StorageKind): boolean {
  if (!storageUnlocked(state, rules, kind) || !shipAt(state, fieldLocation(fieldId)) || !state.storages[fieldId]?.[kind]) return false;
  const level = state.storages[fieldId]?.[kind]?.level ?? 0;
  if (level >= storageMaxLevel(rules, kind)) return false;
  const cost = storageCost(rules, kind, level);
  return state.resources[cost.resource].gte(cost.amount);
}

export function upgradeStorage(state: GameState, rules: GameRules, fieldId: string, kind: StorageKind): GameState {
  if (!canUpgradeStorage(state, rules, fieldId, kind)) return state;
  const prev = state.storages[fieldId]?.[kind];
  const level = (prev?.level ?? 0) + 1;
  const size = storageSlots(rules, kind, level);
  const slots: StorageSlot[] = [...(prev?.slots ?? []), ...Array<StorageSlot>(size - (prev?.slots.length ?? 0)).fill(null)];
  const cost = storageCost(rules, kind, level - 1);
  return {
    ...state,
    resources: { ...state.resources, [cost.resource]: state.resources[cost.resource].sub(cost.amount) },
    storages: { ...state.storages, [fieldId]: { ...state.storages[fieldId], [kind]: { level, slots } } },
  };
}

/**
 * Puts goods into a field's storages: simple first, then complex; existing stacks first, then empty slots.
 * Returns the new storage and what did not fit.
 */
export function depositInto(storage: FieldStorage, stacks: StorageStacks, item: StorageItem, amount: number): { storage: FieldStorage; left: number } {
  let left = amount;
  if (left <= 0) return { storage, left: 0 };
  const next: FieldStorage = { ...storage };
  for (const kind of STORAGE_KINDS) {
    const st = storage[kind];
    if (!st || left <= 0) continue;
    const slots = [...st.slots];
    const stack = stacks[kind];
    for (let pass = 0; pass < 2 && left > 0; pass++) {
      for (let i = 0; i < slots.length && left > 0; i++) {
        const s = slots[i];
        if (pass === 0 && s && s.item === item && s.amount < stack) {
          const add = Math.min(left, stack - s.amount);
          slots[i] = { item, amount: s.amount + add };
          left -= add;
        } else if (pass === 1 && !s) {
          const add = Math.min(left, stack);
          slots[i] = { item, amount: add };
          left -= add;
        }
      }
    }
    next[kind] = { ...st, slots };
  }
  return { storage: next, left };
}

export function storageFree(storage: FieldStorage | undefined, stacks: StorageStacks, item: StorageItem): number {
  let free = 0;
  for (const kind of STORAGE_KINDS) {
    const stack = stacks[kind];
    for (const s of storage?.[kind]?.slots ?? []) free += !s ? stack : s.item === item ? stack - s.amount : 0;
  }
  return free;
}

function take(state: GameState, fieldId: string, kind: StorageKind, pick: (i: number) => boolean, room?: Record<StorageItem, number>): GameState {
  const st: StorageStation | undefined = state.storages[fieldId]?.[kind];
  if (!st || !shipAt(state, fieldLocation(fieldId))) return state;
  const got: Record<StorageItem, number> = { ore: 0, crystals: 0 };
  const slots = st.slots.map((s, i) => {
    if (!s || !pick(i)) return s;
    // Whole units only, as far as the hold has room; the rest stays.
    const whole = Math.min(Math.floor(s.amount), (room?.[s.item] ?? Infinity) - got[s.item]);
    if (whole <= 0) return s;
    got[s.item] += whole;
    const rest = s.amount - whole;
    return rest > 1e-9 ? { item: s.item, amount: rest } : null;
  });
  if (got.ore === 0 && got.crystals === 0) return state;
  return {
    ...state,
    resources: { ...state.resources, ore: state.resources.ore.add(got.ore), crystals: state.resources.crystals.add(got.crystals) },
    storages: { ...state.storages, [fieldId]: { ...state.storages[fieldId], [kind]: { ...st, slots } } },
  };
}

const roomOf = (state: GameState, rules?: GameRules): Record<StorageItem, number> | undefined => {
  if (!rules) return undefined;
  const cap = rules.cargo.base * Math.pow(rules.cargo.perLevel, state.structures.cargoHold ?? 0);
  return { ore: Math.floor(Math.max(0, cap - state.resources.ore.toNumber())), crystals: Math.floor(Math.max(0, cap - state.resources.crystals.toNumber())) };
};

/** Takes one stack into the ship's hold (as far as it has room, with rules). */
export const takeSlot = (state: GameState, fieldId: string, kind: StorageKind, index: number, rules?: GameRules): GameState => take(state, fieldId, kind, (i) => i === index, roomOf(state, rules));

/** Empties a storage station into the hold (as far as it has room, with rules). */
export const takeAll = (state: GameState, fieldId: string, kind: StorageKind, rules?: GameRules): GameState => take(state, fieldId, kind, () => true, roomOf(state, rules));

export function storedTotal(storage: FieldStorage | undefined, item: StorageItem): number {
  let sum = 0;
  for (const kind of STORAGE_KINDS) for (const s of storage?.[kind]?.slots ?? []) if (s?.item === item) sum += s.amount;
  return sum;
}
