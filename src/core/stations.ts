/**
 * Space stations and the trade station.
 * - Space stations ("Raumstationen") are outposts at fields and planets, at most one per place. Their drones mine
 *   only there; the output goes into the hold while the ship is parked there, else into the station's containers.
 *   Arriving at a station collects its containers into the hold, as far as the cargo hold allows.
 * - The trade station ("Handelsstation") stands at one place and runs the services for visitor ships
 *   (fees, fuel, repairs, market, contracts, storage rent). Prices depend on where it stands.
 */
import { achievementBonus } from "./achievements";
import { createRng } from "./rng";
import { earned, hasPerk, shopEffect } from "./prestige";
import { systemEffects } from "./systems";
import { parseLocation } from "./ship";
import { depositInto, storageCost, storageSlots, storageUnlocked, type StorageStacks } from "./storage";
import { beltMid, locationRadius } from "./sun";
import { isHangar, parseBayKey, stationById, systemOf, targetYield } from "./bays";
import type { Contract, FeeLevel, GameRules, GameState, ResourceId, ShipLocation, SpaceStation, StationContainer, StationState, StorageItem, StorageKind } from "./types";

export const newStation = (): StationState => ({ fee: "mid", fuelSales: true, repairs: true, rent: false, visits: 0, contracts: [], accepted: [], nextContract: 1, crystalDemand: { value: 0, at: 0 } });

// ---------- cargo hold ----------

const HOLD: readonly ResourceId[] = ["ore", "metal", "crystals"];
/** Ore, metal and crystals live in the hold and are limited; credits and compute cores are not. */
export const inHold = (res: ResourceId): boolean => HOLD.includes(res);

/** Capacity per resource: base x perLevel^(cargo hold level). */
export function cargoCap(state: GameState, rules: GameRules): number {
  return rules.cargo.base * Math.pow(rules.cargo.perLevel, state.structures.cargoHold ?? 0) * (1 + shopEffect(state, rules, "cargo"));
}

/** Free room for a resource (0 when full; older saves above the cap keep what they have). */
export function holdRoom(state: GameState, rules: GameRules, res: ResourceId): number {
  if (!inHold(res)) return Infinity;
  return Math.max(0, cargoCap(state, rules) - state.resources[res].toNumber());
}

// ---------- space stations ----------

/** The station at a place, if any. */
export const stationAt = (state: GameState, loc: ShipLocation | null): SpaceStation | undefined => (loc ? state.stations.find((s) => s.at === loc) : undefined);

/** The station the ship is parked at. */
export const dockedStation = (state: GameState): SpaceStation | undefined => (state.ship.travel ? undefined : stationAt(state, state.ship.at));

/** How many stations research allows: the blueprint brings the first, every "Stationsbau" one more. */
export function stationLimit(state: GameState, rules: GameRules): number {
  return rules.tech.filter((n) => n.unlocks.kind === "stations" && state.tech.unlocked.includes(n.id)).length;
}

/** Cost of the next station: the first is free, then metal and credits times growth for each further one. */
export function stationCost(state: GameState, rules: GameRules): { metal: number; credits: number } {
  const n = state.stations.length;
  if (n === 0) return { metal: 0, credits: 0 };
  const b = rules.station.build;
  const f = Math.pow(b.growth, n - 1);
  const off = 1 - shopEffect(state, rules, "stationCost");
  return { metal: b.metal * f * off, credits: b.credits * f * off };
}

/** Places that take a station: a scouted field or a planet. */
export function stationPlace(state: GameState, loc: ShipLocation | null): boolean {
  const p = loc ? parseLocation(loc) : null;
  return !!p && ((p.kind === "field" && state.fields.scouted.includes(p.id)) || p.kind === "planet");
}

export type StationBlock = "place" | "taken" | "limit" | "cost" | null;

/** Why the ship cannot build a station where it is (null: it can). */
export function stationBlock(state: GameState, rules: GameRules): StationBlock {
  const at = state.ship.travel ? null : state.ship.at;
  if (!stationPlace(state, at)) return "place";
  if (stationAt(state, at)) return "taken";
  if (state.stations.length >= stationLimit(state, rules)) return "limit";
  const c = stationCost(state, rules);
  if (state.resources.metal.lt(c.metal) || state.resources.credits.lt(c.credits)) return "cost";
  return null;
}

export const canBuildStation = (state: GameState, rules: GameRules): boolean => stationBlock(state, rules) === null;

function nextStationId(state: GameState): string {
  let i = 1;
  while (state.stations.some((s) => s.id === `s${i}`)) i++;
  return `s${i}`;
}

export const emptyContainer = (rules: GameRules, kind: StorageKind): StationContainer => ({ kind, level: 1, slots: Array(storageSlots(rules, kind, 1)).fill(null) });

/** Builds a station where the ship is parked; it comes with one simple container. */
export function buildStation(state: GameState, rules: GameRules): GameState {
  if (!canBuildStation(state, rules)) return state;
  const c = stationCost(state, rules);
  const st: SpaceStation = { id: nextStationId(state), at: state.ship.at!, containers: [emptyContainer(rules, "simple")] };
  const built: GameState = {
    ...state,
    resources: { ...state.resources, metal: state.resources.metal.sub(c.metal), credits: state.resources.credits.sub(c.credits) },
    stations: [...state.stations, st],
  };
  // 400-stardust perk: the first station of a system comes with mining drones already at work.
  const perk = state.stations.length === 0 ? hasPerk(state, rules, "stationDrones") : undefined;
  if (!perk) return built;
  return {
    ...built,
    generators: { ...built.generators, miningDrone: (built.generators.miningDrone ?? 0) + perk.value },
    bays: { ...built.bays, [`${st.id}:slot:0`]: { kind: "miningDrone", level: perk.value, target: st.at } },
  };
}

export const withStation = (state: GameState, id: string, patch: (st: SpaceStation) => SpaceStation): GameState => ({
  ...state,
  stations: state.stations.map((s) => (s.id === id ? patch(s) : s)),
});

/** Docked: the ship is parked at this station. */
export const dockedAt = (state: GameState, id: string): boolean => dockedStation(state)?.id === id;

// ---------- containers ----------

export function baysUsed(st: SpaceStation, rules: GameRules): number {
  return st.containers.reduce((a, c) => a + rules.station.containerSize[c.kind], 0);
}

export function canAddContainer(state: GameState, rules: GameRules, id: string, kind: StorageKind): boolean {
  const st = stationById(state, id);
  if (!st || !dockedAt(state, id) || !storageUnlocked(state, rules, kind)) return false;
  if (baysUsed(st, rules) + rules.station.containerSize[kind] > rules.station.containerBays) return false;
  const cost = storageCost(rules, kind, 0);
  return state.resources[cost.resource].gte(cost.amount);
}

export function addContainer(state: GameState, rules: GameRules, id: string, kind: StorageKind): GameState {
  if (!canAddContainer(state, rules, id, kind)) return state;
  const cost = storageCost(rules, kind, 0);
  return withStation(
    { ...state, resources: { ...state.resources, [cost.resource]: state.resources[cost.resource].sub(cost.amount) } },
    id,
    (st) => ({ ...st, containers: [...st.containers, emptyContainer(rules, kind)] }),
  );
}

export function containerMaxLevel(rules: GameRules, kind: StorageKind): number {
  const d = rules.storage.kinds[kind];
  return 1 + Math.ceil((d.maxSlots - d.startSlots) / d.slotsPerLevel);
}

export function canUpgradeContainer(state: GameState, rules: GameRules, id: string, index: number): boolean {
  const c = stationById(state, id)?.containers[index];
  if (!c || !dockedAt(state, id) || c.level >= containerMaxLevel(rules, c.kind)) return false;
  const cost = storageCost(rules, c.kind, c.level);
  return state.resources[cost.resource].gte(cost.amount);
}

export function upgradeContainer(state: GameState, rules: GameRules, id: string, index: number): GameState {
  if (!canUpgradeContainer(state, rules, id, index)) return state;
  const c = stationById(state, id)!.containers[index]!;
  const cost = storageCost(rules, c.kind, c.level);
  const size = storageSlots(rules, c.kind, c.level + 1);
  const next: StationContainer = { ...c, level: c.level + 1, slots: [...c.slots, ...Array(size - c.slots.length).fill(null)] };
  return withStation(
    { ...state, resources: { ...state.resources, [cost.resource]: state.resources[cost.resource].sub(cost.amount) } },
    id,
    (st) => ({ ...st, containers: st.containers.map((x, i) => (i === index ? next : x)) }),
  );
}

/** Fills the containers in order; returns what did not fit. */
export function depositContainers(list: readonly StationContainer[], stacks: StorageStacks, item: StorageItem, amount: number): { list: StationContainer[]; left: number } {
  let left = amount;
  const out = list.map((c) => {
    if (left <= 0) return c;
    const r = depositInto({ [c.kind]: c }, stacks, item, left);
    left = r.left;
    return { ...r.storage[c.kind]!, kind: c.kind };
  });
  return { list: out, left };
}

export function containersTotal(list: readonly StationContainer[], item: StorageItem): number {
  let sum = 0;
  for (const c of list) for (const s of c.slots) if (s?.item === item) sum += s.amount;
  return sum;
}

export const freeSlots = (list: readonly StationContainer[]): number => list.reduce((a, c) => a + c.slots.filter((s) => !s).length, 0);

/** Room left for an item: empty slots and the rest of its stacks. */
export function containersRoom(list: readonly StationContainer[], stacks: StorageStacks, item: StorageItem): number {
  let free = 0;
  for (const c of list) for (const s of c.slots) free += !s ? stacks[c.kind] : s.item === item ? Math.max(0, stacks[c.kind] - s.amount) : 0;
  return free;
}

/** Fill level of a station's storage: amount stored against the whole room of all its containers. */
export function stationFill(st: SpaceStation, stacks: StorageStacks): { used: number; capacity: number; ratio: number } {
  let used = 0;
  let capacity = 0;
  for (const c of st.containers)
    for (const s of c.slots) {
      capacity += stacks[c.kind];
      if (s) used += s.amount;
    }
  return { used, capacity, ratio: capacity > 0 ? Math.min(1, used / capacity) : 0 };
}

/**
 * What a station can bring into its storage: ore as soon as it has drones, crystals where its drones'
 * place yields them. Anything already stored is listed too, so nothing hides.
 */
export function stationProduces(state: GameState, rules: GameRules, id: string): StorageItem[] {
  const st = state.stations.find((s) => s.id === id);
  const items = new Set<StorageItem>();
  for (const [key, bay] of Object.entries(state.bays)) {
    if (parseBayKey(key)?.base !== id || !isHangar(rules, key, bay)) continue;
    items.add("ore");
    const y = targetYield(state, rules, bay.target ?? st?.at ?? "");
    if (y && y.crystals > 0) items.add("crystals");
  }
  if (st) for (const item of ["ore", "crystals"] as const) if (containersTotal(st.containers, item) > 0) items.add(item);
  return (["ore", "crystals"] as const).filter((i) => items.has(i));
}

/** "Lager voll": no room left for ore (drones pause, nothing is lost). */
export const storageFull = (st: SpaceStation, stacks: StorageStacks): boolean => containersRoom(st.containers, stacks, "ore") < 1e-6;

/** Removes up to `amount` of an item from the containers. */
export function withdrawContainers(list: readonly StationContainer[], item: StorageItem, amount: number): { list: StationContainer[]; taken: number } {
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

/**
 * Moves whole units into the hold (as far as it has room), from one slot, one container or all; only while docked.
 * What does not fit stays.
 */
export function takeFromStation(state: GameState, rules: GameRules, id: string, container?: number, slot?: number): GameState {
  const st = stationById(state, id);
  if (!st || !dockedAt(state, id)) return state;
  const room: Record<StorageItem, number> = { ore: Math.floor(holdRoom(state, rules, "ore")), crystals: Math.floor(holdRoom(state, rules, "crystals")) };
  const got: Record<StorageItem, number> = { ore: 0, crystals: 0 };
  const containers = st.containers.map((c, ci) => {
    if (container !== undefined && ci !== container) return c;
    const slots = c.slots.map((s, si) => {
      if (!s || (slot !== undefined && si !== slot)) return s;
      const whole = Math.min(Math.floor(s.amount), room[s.item] - got[s.item]);
      if (whole <= 0) return s;
      got[s.item] += whole;
      const rest = s.amount - whole;
      return rest > 1e-9 ? { item: s.item, amount: rest } : null;
    });
    return { ...c, slots };
  });
  if (got.ore === 0 && got.crystals === 0) return state;
  return withStation(
    { ...state, resources: { ...state.resources, ore: state.resources.ore.add(got.ore), crystals: state.resources.crystals.add(got.crystals) } },
    id,
    (x) => ({ ...x, containers }),
  );
}

/** Arrival at a station: its containers are collected into the hold until it is full; the rest stays. */
export function collectOnArrival(state: GameState, rules: GameRules): GameState {
  const st = dockedStation(state);
  return st ? takeFromStation(state, rules, st.id) : state;
}

/** Can a cost be paid? Ore and crystals may also come from the containers of the station the ship is parked at. */
export function canPay(state: GameState, res: ResourceId, amount: { toNumber(): number } | number): boolean {
  const need = typeof amount === "number" ? amount : amount.toNumber();
  if (state.resources[res].gte(need)) return true;
  const st = dockedStation(state);
  if (!st || (res !== "ore" && res !== "crystals")) return false;
  return state.resources[res].toNumber() + containersTotal(st.containers, res) >= need - 1e-9;
}

/** Pays from the hold first, the rest from the docked station's containers. Assumes canPay. */
export function pay(state: GameState, res: ResourceId, amount: { toNumber(): number } | number): GameState {
  const need = typeof amount === "number" ? amount : amount.toNumber();
  const have = state.resources[res].toNumber();
  if (have >= need) return { ...state, resources: { ...state.resources, [res]: state.resources[res].sub(need) } };
  const st = dockedStation(state)!;
  const w = withdrawContainers(st.containers, res as StorageItem, need - have);
  return withStation({ ...state, resources: { ...state.resources, [res]: state.resources[res].sub(have) } }, st.id, (x) => ({ ...x, containers: w.list }));
}

// ---------- trade station ----------

export const tradeLevel = (state: GameState): number => state.structures.tradeMetal ?? 0;
export const tradeBuilt = (state: GameState): boolean => tradeLevel(state) > 0 && state.trade.at !== null;
/** The ship is parked at the trade station. */
export const dockedAtTrade = (state: GameState): boolean => tradeBuilt(state) && !state.ship.travel && state.ship.at === state.trade.at;

/** Price factor of a place: metal sells worse near the star and better far out, crystals better far out. */
export function placePriceFactor(state: GameState, rules: GameRules, item: string, at: ShipLocation | null = state.trade.at): number {
  if (!at) return 1;
  const outer = locationRadius(state, rules, at) > beltMid(systemOf(state));
  const p = rules.station.placePrices;
  if (item === "metal") return outer ? p.metalOuter : p.metalInner;
  if (item === "crystals") return outer ? p.crystalsOuter : 1;
  return 1;
}

/** Moving the trade station to where the ship is parked (another field or planet) costs credits. */
export function canRelocateTrade(state: GameState, rules: GameRules): boolean {
  const at = state.ship.travel ? null : state.ship.at;
  return tradeBuilt(state) && stationPlace(state, at) && at !== state.trade.at && state.resources.credits.gte(rules.station.relocate);
}

export function relocateTrade(state: GameState, rules: GameRules): GameState {
  if (!canRelocateTrade(state, rules)) return state;
  return { ...state, resources: { ...state.resources, credits: state.resources.credits.sub(rules.station.relocate) }, trade: { at: state.ship.at } };
}

// ---------- services ----------

export function visitorsPerSecond(state: GameState, rules: GameRules): number {
  if (!tradeBuilt(state)) return 0;
  return (rules.station.visitorsPerHour * tradeLevel(state) * rules.station.fees[state.station.fee].traffic * systemEffects(state, rules).visitors) / 3600;
}

export function setStation(state: GameState, patch: Partial<Pick<StationState, "fee" | "fuelSales" | "repairs" | "rent">>): GameState {
  return { ...state, station: { ...state.station, ...patch } };
}

export const FEES: readonly FeeLevel[] = ["low", "mid", "high"];

export const allContainers = (state: GameState): StationContainer[] => state.stations.flatMap((s) => s.containers);

/** Expected credits per second of each service at the moment (for the UI). */
export function serviceRates(state: GameState, rules: GameRules) {
  const vps = visitorsPerSecond(state, rules);
  const s = rules.station;
  const fees = vps * s.fees[state.station.fee].credits * (1 + state.inbox.feeBonus + achievementBonus(state, rules, "fees"));
  const fuel = state.station.fuelSales && containersTotal(allContainers(state), "ore") >= 1 ? vps * s.fuel.amount * s.fuel.price : 0;
  const repairs = state.station.repairs && state.resources.metal.gte(s.repair.metal) ? vps * s.repair.credits : 0;
  const rent = state.station.rent && tradeBuilt(state) ? freeSlots(allContainers(state)) * s.rentPerSlotSecond : 0;
  return { visitorsPerHour: vps * 3600, fees, fuel, repairs, rent, total: fees + fuel + repairs + rent };
}

/** Market price at the trade station: swings slowly over hours, a little faster over minutes; depends on the place. */
export function marketPrice(state: GameState, rules: GameRules, item: "metal" | "crystals", nowMs: number): number {
  const m = rules.station.market;
  const phase = (state.systemSeed % 1000) / 159;
  const slow = Math.sin((2 * Math.PI * nowMs) / (6 * 3_600_000) + phase + (item === "crystals" ? 2 : 0));
  const fast = Math.sin((2 * Math.PI * nowMs) / (47 * 60_000) + phase * 3);
  return m[item] * (1 + m.swing * (0.7 * slow + 0.3 * fast)) * placePriceFactor(state, rules, item) * systemEffects(state, rules).market;
}

export function sellAtMarket(state: GameState, rules: GameRules, item: "metal" | "crystals", share: number, nowMs: number): GameState {
  if (!dockedAtTrade(state)) return state;
  const amount = Math.floor(state.resources[item].toNumber() * Math.min(1, Math.max(0, share)));
  if (amount <= 0) return state;
  const credits = amount * marketPrice(state, rules, item, nowMs);
  return earned({ ...state, resources: { ...state.resources, [item]: state.resources[item].sub(amount), credits: state.resources.credits.add(credits) } }, credits);
}

/** Demand for bought crystals right now: it halves every halfLifeHours of game time. */
export function crystalDemand(state: GameState, rules: GameRules, nowMs: number): number {
  const d = state.station.crystalDemand;
  const hours = Math.max(0, nowMs - d.at) / 3_600_000;
  return d.value * 0.5 ** (hours / rules.station.crystalBuy.halfLifeHours);
}

/** Price of the next packet of crystals (M14): rises with every packet, falls again over hours (no hurry). */
export function crystalPacketPrice(state: GameState, rules: GameRules, nowMs: number): number {
  const b = rules.station.crystalBuy;
  return Math.round(b.packet * b.price * (1 + crystalDemand(state, rules, nowMs)) ** 2);
}

/** Buys up to `packets` packets of crystals at the market, as many as the credits pay for. Needs to be docked. */
export function buyCrystals(state: GameState, rules: GameRules, packets: number, nowMs: number): GameState {
  if (!dockedAtTrade(state)) return state;
  const b = rules.station.crystalBuy;
  let s = { ...state, station: { ...state.station, crystalDemand: { value: crystalDemand(state, rules, nowMs), at: nowMs } } };
  let bought = 0;
  for (let i = 0; i < packets; i++) {
    const price = crystalPacketPrice(s, rules, nowMs);
    if (s.resources.credits.lt(price)) break;
    s = {
      ...s,
      resources: { ...s.resources, credits: s.resources.credits.sub(price), crystals: s.resources.crystals.add(b.packet) },
      station: { ...s.station, crystalDemand: { value: s.station.crystalDemand.value + b.demandPerPacket, at: nowMs } },
    };
    bought++;
  }
  return bought > 0 ? s : state;
}

const REF_PRICE: Record<Contract["resource"], number> = { ore: 1, metal: 5, crystals: 60 };
const BASE_AMOUNT: Record<Contract["resource"], number> = { ore: 600, metal: 120, crystals: 15 };

function makeContract(state: GameState, rules: GameRules, id: number, nowMs: number): Contract {
  const rng = createRng((state.systemSeed ^ Math.imul(id, 2654435761)) >>> 0);
  const pool: Contract["resource"][] = state.resources.crystals.gt(0) || state.stats.producedMetal.gt(500) ? ["ore", "metal", "crystals"] : ["ore", "metal"];
  const resource = pool[Math.floor(rng() * pool.length)]!;
  const n = Math.max(1, Math.min(5, tradeLevel(state)));
  const raw = BASE_AMOUNT[resource] * n * (0.6 + rng() * 0.8);
  const amount = resource === "crystals" ? Math.max(1, Math.round(raw)) : Math.max(10, Math.round(raw / 10) * 10);
  const from = rng() < 0.35 ? "aurex" : "trader";
  const value = amount * REF_PRICE[resource] * (1.5 + rng() * 0.7);
  const reward = from === "aurex" ? { resource: "computeCores" as const, amount: Math.max(5, Math.round(value / 60)) } : { resource: "credits" as const, amount: Math.round(value) };
  return { id, from, resource, amount, reward, expiresAt: nowMs + rules.station.contracts.hours * 3_600_000 };
}

/** Drops expired offers and fills up to the number of offers. Same object if nothing changed. */
export function refreshContracts(state: GameState, rules: GameRules, nowMs: number): GameState {
  if (!tradeBuilt(state)) return state;
  const live = state.station.contracts.filter((c) => c.expiresAt > nowMs);
  if (live.length === state.station.contracts.length && live.length >= rules.station.contracts.offers) return state;
  let next = state.station.nextContract;
  while (live.length < rules.station.contracts.offers) live.push(makeContract(state, rules, next++, nowMs));
  return { ...state, station: { ...state.station, contracts: live, nextContract: next } };
}

const findContract = (state: GameState, id: number): Contract | undefined =>
  state.station.accepted.find((x) => x.id === id) ?? state.station.contracts.find((x) => x.id === id);

export function canAccept(state: GameState, rules: GameRules, id: number): boolean {
  return state.station.contracts.some((c) => c.id === id) && state.station.accepted.length < rules.station.contracts.maxAccepted;
}

/** Takes an offer: it stays until fulfilled or cancelled, also while the game is closed. */
export function acceptContract(state: GameState, rules: GameRules, id: number): GameState {
  const c = state.station.contracts.find((x) => x.id === id);
  if (!c || !canAccept(state, rules, id)) return state;
  return { ...state, station: { ...state.station, contracts: state.station.contracts.filter((x) => x.id !== id), accepted: [...state.station.accepted, c] } };
}

/** Accepted contracts and offers can be delivered right away when the goods are in the hold. */
export function canFulfil(state: GameState, id: number): boolean {
  const c = findContract(state, id);
  return !!c && state.resources[c.resource].gte(c.amount);
}

export function fulfilContract(state: GameState, id: number): GameState {
  const c = findContract(state, id);
  if (!c || !canFulfil(state, id)) return state;
  return earned({
    ...state,
    resources: {
      ...state.resources,
      [c.resource]: state.resources[c.resource].sub(c.amount),
      [c.reward.resource]: state.resources[c.reward.resource].add(c.reward.amount),
    },
    station: { ...state.station, contracts: state.station.contracts.filter((x) => x.id !== id), accepted: state.station.accepted.filter((x) => x.id !== id) },
    counters: { ...state.counters, contracts: state.counters.contracts + 1 },
  }, c.reward.resource === "credits" ? c.reward.amount : 0);
}

/** Credits it costs to give back an accepted contract. */
export function cancelCost(rules: GameRules, c: Contract): number {
  const k = rules.station.contracts;
  const value = c.reward.resource === "credits" ? c.reward.amount : c.reward.amount * k.coreValue;
  return Math.max(k.cancelMin, Math.round(value * k.cancelShare));
}

export function canCancel(state: GameState, rules: GameRules, id: number): boolean {
  const c = state.station.accepted.find((x) => x.id === id);
  return !!c && state.resources.credits.gte(cancelCost(rules, c));
}

export function cancelContract(state: GameState, rules: GameRules, id: number): GameState {
  const c = state.station.accepted.find((x) => x.id === id);
  if (!c || !canCancel(state, rules, id)) return state;
  return {
    ...state,
    resources: { ...state.resources, credits: state.resources.credits.sub(cancelCost(rules, c)) },
    station: { ...state.station, accepted: state.station.accepted.filter((x) => x.id !== id) },
  };
}

/** Visitors over `seconds`: fees, fuel bought from the station containers, repairs paid in metal, storage rent. */
export function applyServices(state: GameState, rules: GameRules, seconds: number): GameState {
  const vps = visitorsPerSecond(state, rules);
  if (vps === 0) return state;
  const s = rules.station;
  const visitors = vps * seconds;
  let credits = visitors * s.fees[state.station.fee].credits * (1 + state.inbox.feeBonus + achievementBonus(state, rules, "fees"));
  let stations = state.stations;
  if (state.station.fuelSales) {
    let want = visitors * s.fuel.amount;
    stations = stations.map((st) => {
      if (want <= 0) return st;
      const w = withdrawContainers(st.containers, "ore", want);
      want -= w.taken;
      credits += w.taken * s.fuel.price;
      return w.taken > 0 ? { ...st, containers: w.list } : st;
    });
  }
  let metal = state.resources.metal;
  if (state.station.repairs) {
    const used = Math.min(metal.toNumber(), visitors * s.repair.metal);
    metal = metal.sub(used);
    credits += (used / s.repair.metal) * s.repair.credits;
  }
  if (state.station.rent) credits += freeSlots(stations.flatMap((x) => x.containers)) * s.rentPerSlotSecond * seconds;
  return {
    ...state,
    stations,
    resources: { ...state.resources, metal, credits: state.resources.credits.add(credits) },
    station: { ...state.station, visits: state.station.visits + visitors },
  };
}

// ---------- older saves ----------

/**
 * Saves from before space stations: the Nexus ("station:nexus" placeholder) becomes a space station at the nearest
 * scouted field, the trade stations ("station:tradeMetal"/"station:tradeCrystals") a trade station at the nearest
 * scouted field to their old site. A field storage at a station's field moves into its containers as far as it fits
 * (the rest stays in the old storage). The ship's place follows. Same object if nothing is left over.
 */
export function adoptLegacy(state: GameState, rules: GameRules): GameState {
  const legacy = (loc: string | null | undefined) => !!loc && loc.startsWith("station:");
  if (!state.stations.some((s) => legacy(s.at)) && !legacy(state.trade.at) && !legacy(state.ship.at) && !legacy(state.ship.travel?.from) && !legacy(state.ship.travel?.to)) return state;
  const system = systemOf(state);
  const startAngle = Math.atan2(system.start.y, system.start.x);
  const scouted = rules.fields.filter((f) => state.fields.scouted.includes(f.id));
  const pool = scouted.length > 0 ? scouted : rules.fields.slice(0, 1);
  const angleDiff = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const nearest = (angle: number, avoid: string[] = []) => {
    const list = pool.filter((f) => !avoid.includes(`field:${f.id}`));
    const pick = (list.length > 0 ? list : pool).reduce((a, b) => (angleDiff(startAngle + b.angleOffset, angle) < angleDiff(startAngle + a.angleOffset, angle) ? b : a));
    return `field:${pick.id}`;
  };
  const spaceSiteAngle = (i: number) => {
    const site = system.spaceSites[i];
    return site ? Math.atan2(site.y, site.x) : startAngle;
  };
  const resolve = (loc: string): string => {
    if (loc === "station:nexus") return nexusAt ?? nearest(startAngle);
    if (loc === "station:tradeMetal") return nearest(spaceSiteAngle(0));
    if (loc === "station:tradeCrystals") return nearest(spaceSiteAngle(1));
    return state.trade.at && !legacy(state.trade.at) ? state.trade.at : nearest(startAngle);
  };
  let nexusAt: string | undefined;
  const taken: string[] = [];
  const stacks = { simple: rules.storage.kinds.simple.stack, complex: rules.storage.kinds.complex.stack };
  let storages = state.storages;
  const stations = state.stations.map((st) => {
    if (!legacy(st.at)) {
      taken.push(st.at);
      return st;
    }
    const at = st.at === "station:nexus" ? nearest(startAngle, taken) : nearest(startAngle, taken);
    if (st.at === "station:nexus") nexusAt = at;
    taken.push(at);
    // Merge the old field storage of this field into the containers, as far as it fits.
    const fieldId = at.slice("field:".length);
    const old = storages[fieldId];
    let containers = st.containers.length > 0 ? st.containers : [emptyContainer(rules, "simple")];
    if (old) {
      const rest: typeof old = {};
      for (const kind of ["simple", "complex"] as const) {
        const box = old[kind];
        if (!box) continue;
        const slots = box.slots.map((s) => {
          if (!s) return s;
          const r = depositContainers(containers, stacks, s.item, s.amount);
          containers = r.list;
          return r.left > 1e-9 ? { item: s.item, amount: r.left } : null;
        });
        if (slots.some((s) => s)) rest[kind] = { ...box, slots };
      }
      storages = { ...storages };
      if (Object.keys(rest).length > 0) storages[fieldId] = rest;
      else delete storages[fieldId];
    }
    return { ...st, at, containers };
  });
  const fix = (loc: string): string => (legacy(loc) ? resolve(loc) : loc);
  const tr = state.ship.travel;
  return {
    ...state,
    stations,
    storages,
    trade: { at: state.trade.at ? fix(state.trade.at) : null },
    ship: { at: state.ship.at ? fix(state.ship.at) : null, travel: tr ? { ...tr, from: fix(tr.from), to: fix(tr.to) } : null },
  };
}
