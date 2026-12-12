/**
 * The Nexus as a station: containers in their own bays (they never take platform plots)
 * and services for visitor ships (fees, fuel, repairs, market, contracts, storage rent).
 */
import { createRng } from "./rng";
import { shipAt, stationLocation } from "./ship";
import { depositInto, storageCost, storageSlots, storageUnlocked, type StorageStacks } from "./storage";
import type { Contract, FeeLevel, GameRules, GameState, NexusContainer, StationState, StorageItem, StorageKind } from "./types";

export const NEXUS = stationLocation("nexus");

export const newStation = (): StationState => ({ fee: "mid", fuelSales: true, repairs: true, rent: false, visits: 0, contracts: [], nextContract: 1 });

export const nexusLevel = (state: GameState): number => state.structures.nexus ?? 0;
export const dockedAtNexus = (state: GameState): boolean => nexusLevel(state) > 0 && shipAt(state, NEXUS);

// ---------- containers ----------

export type Container = NexusContainer;

export const containers = (state: GameState): Container[] => state.nexusStorage;

export function baysUsed(state: GameState, rules: GameRules): number {
  return containers(state).reduce((a, c) => a + rules.station.containerSize[c.kind], 0);
}

/** First Nexus level brings one simple container for free. */
export function syncNexusStorage(state: GameState, rules: GameRules): GameState {
  if (nexusLevel(state) === 0 || state.nexusStorage.length > 0) return state;
  const size = storageSlots(rules, "simple", 1);
  const first: Container = { kind: "simple", level: 1, slots: Array(size).fill(null) };
  return { ...state, nexusStorage: [first] };
}

export function canAddContainer(state: GameState, rules: GameRules, kind: StorageKind): boolean {
  if (!dockedAtNexus(state) || !storageUnlocked(state, rules, kind)) return false;
  if (baysUsed(state, rules) + rules.station.containerSize[kind] > rules.station.containerBays) return false;
  const cost = storageCost(rules, kind, 0);
  return state.resources[cost.resource].gte(cost.amount);
}

export function addContainer(state: GameState, rules: GameRules, kind: StorageKind): GameState {
  if (!canAddContainer(state, rules, kind)) return state;
  const cost = storageCost(rules, kind, 0);
  const c: Container = { kind, level: 1, slots: Array(storageSlots(rules, kind, 1)).fill(null) };
  return {
    ...state,
    resources: { ...state.resources, [cost.resource]: state.resources[cost.resource].sub(cost.amount) },
    nexusStorage: [...state.nexusStorage, c],
  };
}

export function containerMaxLevel(rules: GameRules, kind: StorageKind): number {
  const d = rules.storage.kinds[kind];
  return 1 + Math.ceil((d.maxSlots - d.startSlots) / d.slotsPerLevel);
}

export function canUpgradeContainer(state: GameState, rules: GameRules, index: number): boolean {
  const c = containers(state)[index];
  if (!c || !dockedAtNexus(state) || c.level >= containerMaxLevel(rules, c.kind)) return false;
  const cost = storageCost(rules, c.kind, c.level);
  return state.resources[cost.resource].gte(cost.amount);
}

export function upgradeContainer(state: GameState, rules: GameRules, index: number): GameState {
  if (!canUpgradeContainer(state, rules, index)) return state;
  const c = containers(state)[index]!;
  const cost = storageCost(rules, c.kind, c.level);
  const size = storageSlots(rules, c.kind, c.level + 1);
  const next: Container = { ...c, level: c.level + 1, slots: [...c.slots, ...Array(size - c.slots.length).fill(null)] };
  const list = [...state.nexusStorage];
  list[index] = next;
  return { ...state, resources: { ...state.resources, [cost.resource]: state.resources[cost.resource].sub(cost.amount) }, nexusStorage: list };
}

/** Fills the containers in order; returns what did not fit. */
export function depositNexus(list: readonly NexusContainer[], stacks: StorageStacks, item: StorageItem, amount: number): { list: NexusContainer[]; left: number } {
  let left = amount;
  const out = list.map((c) => {
    if (left <= 0) return c;
    const r = depositInto({ [c.kind]: c }, stacks, item, left);
    left = r.left;
    return { ...r.storage[c.kind]!, kind: c.kind };
  });
  return { list: out, left };
}

export function nexusTotal(state: GameState, item: StorageItem): number {
  let sum = 0;
  for (const c of state.nexusStorage) for (const s of c.slots) if (s?.item === item) sum += s.amount;
  return sum;
}

export function nexusFreeSlots(state: GameState): number {
  return state.nexusStorage.reduce((a, c) => a + c.slots.filter((s) => !s).length, 0);
}

/** Removes up to `amount` of an item from the containers (visitor fuel sales). */
export function withdrawNexus(list: readonly NexusContainer[], item: StorageItem, amount: number): { list: NexusContainer[]; taken: number } {
  let want = amount;
  let taken = 0;
  const out = list.map((c) => {
    if (want <= 0) return c;
    const slots = c.slots.map((s) => {
      if (!s || s.item !== item || want <= 0) return s;
      const take = Math.min(s.amount, want);
      want -= take;
      taken += take;
      const rest = s.amount - take;
      return rest > 1e-9 ? { item, amount: rest } : null;
    });
    return { ...c, slots };
  });
  return { list: out, taken };
}

/** Moves whole units into the hold, from one slot, one container or all; only while docked. */
export function takeFromNexus(state: GameState, container?: number, slot?: number): GameState {
  if (!dockedAtNexus(state)) return state;
  const got: Record<StorageItem, number> = { ore: 0, crystals: 0 };
  const list = state.nexusStorage.map((c, ci) => {
    if (container !== undefined && ci !== container) return c;
    const slots = c.slots.map((s, si) => {
      if (!s || (slot !== undefined && si !== slot)) return s;
      const whole = Math.floor(s.amount);
      got[s.item] += whole;
      const rest = s.amount - whole;
      return rest > 1e-9 ? { item: s.item, amount: rest } : null;
    });
    return { ...c, slots };
  });
  if (got.ore === 0 && got.crystals === 0) return state;
  return {
    ...state,
    nexusStorage: list,
    resources: { ...state.resources, ore: state.resources.ore.add(got.ore), crystals: state.resources.crystals.add(got.crystals) },
  };
}

// ---------- services ----------

export function visitorsPerSecond(state: GameState, rules: GameRules): number {
  const n = nexusLevel(state);
  if (n === 0) return 0;
  return (rules.station.visitorsPerHour * n * rules.station.fees[state.station.fee].traffic) / 3600;
}

export function setStation(state: GameState, patch: Partial<Pick<StationState, "fee" | "fuelSales" | "repairs" | "rent">>): GameState {
  return { ...state, station: { ...state.station, ...patch } };
}

export const FEES: readonly FeeLevel[] = ["low", "mid", "high"];

/** Expected credits per second of each service at the moment (for the UI). */
export function serviceRates(state: GameState, rules: GameRules) {
  const vps = visitorsPerSecond(state, rules);
  const s = rules.station;
  const fees = vps * s.fees[state.station.fee].credits;
  const fuel = state.station.fuelSales && nexusTotal(state, "ore") >= 1 ? vps * s.fuel.amount * s.fuel.price : 0;
  const repairs = state.station.repairs && state.resources.metal.gte(s.repair.metal) ? vps * s.repair.credits : 0;
  const rent = state.station.rent ? nexusFreeSlots(state) * s.rentPerSlotSecond : 0;
  return { visitorsPerHour: vps * 3600, fees, fuel, repairs, rent, total: fees + fuel + repairs + rent };
}

/** Market price at the station: swings slowly over hours, a little faster over minutes. */
export function marketPrice(state: GameState, rules: GameRules, item: "metal" | "crystals", nowMs: number): number {
  const m = rules.station.market;
  const phase = (state.systemSeed % 1000) / 159;
  const slow = Math.sin((2 * Math.PI * nowMs) / (6 * 3_600_000) + phase + (item === "crystals" ? 2 : 0));
  const fast = Math.sin((2 * Math.PI * nowMs) / (47 * 60_000) + phase * 3);
  return m[item] * (1 + m.swing * (0.7 * slow + 0.3 * fast));
}

export function sellAtMarket(state: GameState, rules: GameRules, item: "metal" | "crystals", share: number, nowMs: number): GameState {
  if (!dockedAtNexus(state)) return state;
  const amount = Math.floor(state.resources[item].toNumber() * Math.min(1, Math.max(0, share)));
  if (amount <= 0) return state;
  return {
    ...state,
    resources: { ...state.resources, [item]: state.resources[item].sub(amount), credits: state.resources.credits.add(amount * marketPrice(state, rules, item, nowMs)) },
  };
}

const REF_PRICE: Record<Contract["resource"], number> = { ore: 1, metal: 5, crystals: 450 };
const BASE_AMOUNT: Record<Contract["resource"], number> = { ore: 600, metal: 120, crystals: 2 };

function makeContract(state: GameState, rules: GameRules, id: number, nowMs: number): Contract {
  const rng = createRng((state.systemSeed ^ Math.imul(id, 2654435761)) >>> 0);
  const pool: Contract["resource"][] = state.resources.crystals.gt(0) || state.stats.producedMetal.gt(500) ? ["ore", "metal", "crystals"] : ["ore", "metal"];
  const resource = pool[Math.floor(rng() * pool.length)]!;
  const n = Math.max(1, nexusLevel(state));
  const raw = BASE_AMOUNT[resource] * n * (0.6 + rng() * 0.8);
  const amount = resource === "crystals" ? Math.max(1, Math.round(raw)) : Math.max(10, Math.round(raw / 10) * 10);
  const from = rng() < 0.35 ? "aurex" : "trader";
  const value = amount * REF_PRICE[resource] * (1.5 + rng() * 0.7);
  const reward = from === "aurex" ? { resource: "computeCores" as const, amount: Math.max(5, Math.round(value / 60)) } : { resource: "credits" as const, amount: Math.round(value) };
  return { id, from, resource, amount, reward, expiresAt: nowMs + rules.station.contracts.hours * 3_600_000 * (0.75 + rng() * 0.5) };
}

/** Drops expired offers and fills up to the number of offers. Same object if nothing changed. */
export function refreshContracts(state: GameState, rules: GameRules, nowMs: number): GameState {
  if (nexusLevel(state) === 0) return state;
  const live = state.station.contracts.filter((c) => c.expiresAt > nowMs);
  if (live.length === state.station.contracts.length && live.length >= rules.station.contracts.offers) return state;
  let next = state.station.nextContract;
  while (live.length < rules.station.contracts.offers) live.push(makeContract(state, rules, next++, nowMs));
  return { ...state, station: { ...state.station, contracts: live, nextContract: next } };
}

export function canFulfil(state: GameState, id: number): boolean {
  const c = state.station.contracts.find((x) => x.id === id);
  return !!c && state.resources[c.resource].gte(c.amount);
}

export function fulfilContract(state: GameState, id: number): GameState {
  const c = state.station.contracts.find((x) => x.id === id);
  if (!c || !canFulfil(state, id)) return state;
  return {
    ...state,
    resources: {
      ...state.resources,
      [c.resource]: state.resources[c.resource].sub(c.amount),
      [c.reward.resource]: state.resources[c.reward.resource].add(c.reward.amount),
    },
    station: { ...state.station, contracts: state.station.contracts.filter((x) => x.id !== id) },
  };
}

/** Visitors over `seconds`: fees, fuel bought from the containers, repairs paid in metal, storage rent. */
export function applyServices(state: GameState, rules: GameRules, seconds: number): GameState {
  const vps = visitorsPerSecond(state, rules);
  if (vps === 0) return state;
  const s = rules.station;
  const visitors = vps * seconds;
  let credits = visitors * s.fees[state.station.fee].credits;
  let list = state.nexusStorage;
  if (state.station.fuelSales) {
    const w = withdrawNexus(list, "ore", visitors * s.fuel.amount);
    list = w.list;
    credits += w.taken * s.fuel.price;
  }
  let metal = state.resources.metal;
  if (state.station.repairs) {
    const used = Math.min(metal.toNumber(), visitors * s.repair.metal);
    metal = metal.sub(used);
    credits += (used / s.repair.metal) * s.repair.credits;
  }
  if (state.station.rent) credits += nexusFreeSlots(state) * s.rentPerSlotSecond * seconds;
  return {
    ...state,
    nexusStorage: list,
    resources: { ...state.resources, metal, credits: state.resources.credits.add(credits) },
    station: { ...state.station, visits: state.station.visits + visitors },
  };
}
