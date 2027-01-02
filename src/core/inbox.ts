import { createRng, hashSeed, pick } from "./rng";
import { addStory } from "./story";
import { characterPerk, dealWith, meetCharacter, trustLevel } from "./characters";
import { earned } from "./prestige";
import { tradeBuilt } from "./stations";
import { MODULE_CATEGORIES } from "./vessel";
import { isHangar, parseBayKey } from "./bays";
import type { Buff, BuffKind, EventDef, GameRules, GameState, InboxItem, InboxState, Loot, ResourceId, ShipModule } from "./types";

const MINUTE = 60_000;

/** Empty inbox; the first event comes after the first interval. */
export function newInbox(nowMs: number): InboxState {
  return { items: [], next: 1, nextAt: nowMs + 45 * MINUTE, buffs: [], feeBonus: 0, slotBonus: {}, probeDiscount: 0 };
}

/** Seeded per system and event number: the same world brings the same events. */
const rngFor = (state: GameState, n: number) => createRng(hashSeed(state.systemSeed * 31 + n * 7919));

/** Events need a station first, so the start stays quiet. */
export const inboxActive = (state: GameState): boolean => state.stations.length > 0;

function needsMet(state: GameState, rules: GameRules, def: EventDef): boolean {
  if (def.character && def.minTrust && trustLevel(state, rules, def.character) < def.minTrust) return false;
  if (def.needsGenerator && (state.generators[def.needsGenerator] ?? 0) === 0) return false;
  if (def.effect.kind === "story" && state.story.log.some((l) => l.id === (def.effect as { entry: string }).entry)) return false;
  for (const n of def.needs ?? []) {
    if (n === "deployed" && !Object.values(state.bays).some((b) => b.target)) return false;
    if (n === "solar" && !Object.keys(state.bays).some((k) => parseBayKey(k)?.type === "solar")) return false;
    if (n === "trade" && !tradeBuilt(state)) return false;
    if (n === "metal" && state.stats.producedMetal.lt(1000)) return false;
    if (n === "crystals" && state.stats.minedCrystals.lt(100)) return false;
  }
  return true;
}

/** Scaled amount fixed on arrival: metal to donate (minutes of output), crystals to pay. */
function amountFor(def: EventDef, metalPerSecond: number): number {
  const e = def.effect;
  if (e.kind === "donate" || e.kind === "exchange") return Math.max(e.min, Math.round((metalPerSecond * e.minutes * 60) / 100) * 100);
  if (e.kind === "crystalTrade") return e.crystals;
  return 0;
}

function spawn(state: GameState, rules: GameRules, at: number, metalPerSecond: number): GameState {
  const ib = state.inbox;
  const rng = rngFor(state, ib.next);
  const pool = rules.events.filter((e) => needsMet(state, rules, e) && !ib.items.some((i) => i.event === e.id));
  const total = pool.reduce((a, e) => a + e.weight, 0);
  const gap = (rules.inbox.minMinutes + rng() * (rules.inbox.maxMinutes - rules.inbox.minMinutes)) * MINUTE;
  let items = ib.items;
  // Expedition results do not count: they are no offers and must never block events.
  if (pool.length > 0 && ib.items.filter((i) => !i.loot).length < rules.inbox.maxOpen) {
    let r = rng() * total;
    const def = pool.find((e) => (r -= e.weight) < 0) ?? pool[pool.length - 1]!;
    const item: InboxItem = { id: ib.next, event: def.id, arrivedAt: at, expiresAt: at + rules.inbox.offerHours * 3_600_000, amount: amountFor(def, metalPerSecond), seed: hashSeed(rng() * 0xffffffff) };
    items = [...items, item];
    if (def.character) return meetCharacter({ ...state, inbox: { ...ib, items, next: ib.next + 1, nextAt: at + gap } }, rules, def.character, at);
  }
  return { ...state, inbox: { ...ib, items, next: ib.next + 1, nextAt: at + gap } };
}

/**
 * Advances the inbox to `endMs` over `dtMs` of game time: running boni count down, offers past their time
 * vanish, new events arrive (at most `maxOpen` open; at the cap the arrival is skipped, nothing queues up).
 */
export function stepInbox(state: GameState, rules: GameRules, endMs: number, dtMs: number, metalPerSecond: number): GameState {
  let s = state;
  const ib = s.inbox;
  if (ib.buffs.length > 0) {
    const buffs = ib.buffs.map((b) => ({ ...b, leftMs: b.leftMs - dtMs })).filter((b) => b.leftMs > 0);
    s = { ...s, inbox: { ...s.inbox, buffs } };
  }
  if (s.inbox.items.some((i) => i.expiresAt !== null && i.expiresAt <= endMs)) {
    s = { ...s, inbox: { ...s.inbox, items: s.inbox.items.filter((i) => i.expiresAt === null || i.expiresAt > endMs) } };
  }
  if (!inboxActive(s)) {
    // Not started yet: keep the first arrival one interval ahead.
    return s.inbox.nextAt < endMs ? { ...s, inbox: { ...s.inbox, nextAt: endMs + rules.inbox.minMinutes * MINUTE } } : s;
  }
  let guard = 0;
  while (s.inbox.nextAt <= endMs && guard++ < 200) {
    s = spawn(s, rules, s.inbox.nextAt, metalPerSecond);
    // Offers that arrived and already ran out during a long absence.
    s = { ...s, inbox: { ...s.inbox, items: s.inbox.items.filter((i) => i.expiresAt === null || i.expiresAt > endMs) } };
  }
  return s;
}

/** Product of the running boni of a kind (for a field: only boni on that field). */
export function buffFactor(state: GameState, kind: BuffKind, target?: string): number {
  let f = 1;
  for (const b of state.inbox.buffs) if (b.kind === kind && (kind !== "field" || b.target === target)) f *= b.factor;
  return f;
}

export const eventDef = (rules: GameRules, item: InboxItem): EventDef | undefined => rules.events.find((e) => e.id === item.event);

/** Choice that comes with taking an event: share of the ore to sell, the field, or the slot. */
export interface EventChoice {
  share?: number;
  target?: string;
}

/** Whether the event can be taken now with this choice. */
export function canTakeEvent(state: GameState, rules: GameRules, id: number, choice: EventChoice = {}): boolean {
  const item = state.inbox.items.find((i) => i.id === id);
  if (item?.loot) return true;
  const def = item && eventDef(rules, item);
  if (!item || !def) return false;
  const e = def.effect;
  switch (e.kind) {
    case "sellOre":
      return (choice.share ?? 0) > 0 && (choice.share ?? 0) <= 1 && state.resources[e.resource ?? "ore"].gt(0);
    case "exchange":
      return state.resources.metal.gte(item.amount);
    case "buy":
      return (choice.share ?? 0) > 0 && (choice.share ?? 0) <= 1 && state.resources.credits.gte(e.amount * (choice.share ?? 0) * e.price);
    case "crystalTrade":
      return state.resources.crystals.gte(item.amount);
    case "donate":
      return state.resources.metal.gte(item.amount);
    case "buff":
      return e.buff !== "field" || (!!choice.target && Object.values(state.bays).some((b) => b.target === choice.target));
    case "slotBonus":
      return !!choice.target && !!state.bays[choice.target] && parseBayKey(choice.target)?.type === "slot";
    default:
      return true;
  }
}

/** Takes an event: its effect happens now (boni start now) and it leaves the inbox. */
export function takeEvent(state: GameState, rules: GameRules, id: number, choice: EventChoice, nowMs: number): GameState {
  if (!canTakeEvent(state, rules, id, choice)) return state;
  const item = state.inbox.items.find((i) => i.id === id)!;
  let s: GameState = { ...state, inbox: { ...state.inbox, items: state.inbox.items.filter((i) => i.id !== id) } };
  if (item.loot) return collectLoot(s, item.loot, nowMs);
  const def = eventDef(rules, item)!;
  const e = def.effect;
  s = { ...s, counters: { ...s.counters, events: s.counters.events + 1 } };
  if (def.character) s = dealWith(s, rules, def.character, nowMs);
  const res = s.resources;
  switch (e.kind) {
    case "sellOre": {
      const r = e.resource ?? "ore";
      const amount = res[r].toNumber() * (choice.share ?? 0);
      const credits = sellCredits(state, rules, def, amount);
      s = earned({ ...s, resources: { ...res, [r]: res[r].sub(amount), credits: res.credits.add(credits) } }, credits);
      break;
    }
    case "buy": {
      const amount = e.amount * (choice.share ?? 0);
      s = { ...s, resources: { ...res, [e.resource]: res[e.resource].add(amount), credits: res.credits.sub(amount * e.price) } };
      break;
    }
    case "exchange":
      s = {
        ...s,
        resources: { ...res, metal: res.metal.sub(item.amount), computeCores: res.computeCores.add(e.cores ?? 0), crystals: res.crystals.add(e.crystals ?? 0) },
      };
      break;
    case "crystalTrade": {
      const rng = createRng(item.seed);
      const m: ShipModule = { id: s.vessel.nextId, category: pick(rng, MODULE_CATEGORIES), rarity: e.rarity };
      s = { ...s, resources: { ...res, crystals: res.crystals.sub(item.amount) }, vessel: { ...s.vessel, cargo: [...s.vessel.cargo, m], nextId: s.vessel.nextId + 1 } };
      break;
    }
    case "buff": {
      const buff: Buff = { kind: e.buff, factor: e.factor, leftMs: e.minutes * MINUTE, ...(e.buff === "field" ? { target: choice.target } : {}) };
      s = { ...s, inbox: { ...s.inbox, buffs: [...s.inbox.buffs, buff] } };
      break;
    }
    case "donate":
      s = { ...s, resources: { ...res, metal: res.metal.sub(item.amount) }, inbox: { ...s.inbox, feeBonus: s.inbox.feeBonus + e.feeBonus } };
      break;
    case "probeDiscount":
      s = { ...s, inbox: { ...s.inbox, probeDiscount: Math.min(0.5, s.inbox.probeDiscount + e.share) } };
      break;
    case "slotBonus": {
      const key = choice.target!;
      s = { ...s, inbox: { ...s.inbox, slotBonus: { ...s.inbox.slotBonus, [key]: (s.inbox.slotBonus[key] ?? 0) + e.value } } };
      break;
    }
    case "cores":
      s = { ...s, resources: { ...res, computeCores: res.computeCores.add(e.amount) } };
      break;
    case "story":
      s = addStory(s, e.entry, nowMs);
      break;
  }
  return s;
}

/** Credits for selling `amount` units through a buyer event (the buyer's trust raises the premium). */
export function sellCredits(state: GameState, rules: GameRules, def: EventDef, amount: number): number {
  const e = def.effect;
  if (e.kind !== "sellOre") return 0;
  return amount * (e.price ?? 1) * (1 + e.premium + characterPerk(state, rules, def.character, "premium"));
}

/** Puts what an expedition brought into the hold (beyond the cargo limit too: nothing is lost). */
function collectLoot(state: GameState, loot: Loot, nowMs: number): GameState {
  const resources = { ...state.resources };
  for (const [k, v] of Object.entries(loot.resources) as [ResourceId, number][]) resources[k] = resources[k].add(v);
  let nextId = state.vessel.nextId;
  const cargo = [...state.vessel.cargo, ...loot.modules.map((m) => ({ id: nextId++, category: m.category, rarity: m.rarity }))];
  const buffs = loot.buff ? [...state.inbox.buffs, { kind: loot.buff.kind, factor: loot.buff.factor, leftMs: loot.buff.minutes * MINUTE }] : state.inbox.buffs;
  let s: GameState = {
    ...state,
    resources,
    vessel: { ...state.vessel, cargo, nextId },
    inbox: { ...state.inbox, buffs, probeDiscount: Math.min(0.5, state.inbox.probeDiscount + loot.probeDiscount) },
    meta: loot.stardust > 0 ? { ...state.meta, stardust: state.meta.stardust + loot.stardust, stardustTotal: state.meta.stardustTotal + loot.stardust } : state.meta,
  };
  if (loot.resources.credits) s = earned(s, loot.resources.credits);
  if (loot.story) s = addStory(s, loot.story, nowMs);
  return s;
}

/** Lets an offer go (free, nothing happens). Expedition results cannot be thrown away. */
export function dismissEvent(state: GameState, id: number): GameState {
  if (!state.inbox.items.some((i) => i.id === id && !i.loot)) return state;
  return { ...state, inbox: { ...state.inbox, items: state.inbox.items.filter((i) => i.id !== id) } };
}

/** Slots a slot bonus can go to: filled interior slots (drones included). */
export function slotBonusTargets(state: GameState, rules: GameRules): string[] {
  return Object.keys(state.bays).filter((k) => parseBayKey(k)?.type === "slot" && (isHangar(rules, k, state.bays[k]) || state.bays[k]!.kind === "refinery"));
}
