/**
 * The expedition ship (M10): built once per system, flies one mission at a time while the main ship keeps
 * mining. Missions always succeed; the result waits in the inbox without any expiry.
 */
import { createRng, hashSeed, pick } from "./rng";
import { rates } from "./production";
import { pay, canPay } from "./stations";
import { techAllows } from "./tech";
import { gateProgress } from "./gate";
import { MODULE_CATEGORIES, moduleValue } from "./vessel";
import type { ExpeditionState, GameRules, GameState, Loot, MissionDef, ModuleCategory } from "./types";

export const newExpedition = (): ExpeditionState => ({ built: false, modules: [], mission: null, next: 1 });

export const expeditionUnlocked = (state: GameState, rules: GameRules): boolean =>
  rules.tech.some((n) => n.unlocks.kind === "expedition") && techAllows(state, rules, (u) => u.kind === "expedition");

export function canBuildExpedition(state: GameState, rules: GameRules): boolean {
  const c = rules.expedition.cost;
  return !state.expedition.built && expeditionUnlocked(state, rules) && canPay(state, "metal", c.metal) && canPay(state, "credits", c.credits);
}

export function buildExpedition(state: GameState, rules: GameRules): GameState {
  if (!canBuildExpedition(state, rules)) return state;
  const c = rules.expedition.cost;
  const s = pay(pay(state, "metal", c.metal), "credits", c.credits);
  return { ...s, expedition: { ...s.expedition, built: true } };
}

function expBonus(state: GameState, rules: GameRules, category: ModuleCategory): number {
  let sum = 0;
  for (const m of state.expedition.modules) if (m.category === category) sum += moduleValue(rules, m);
  return Math.min(rules.vessel.caps[category], sum);
}

export const expeditionHull = (state: GameState, rules: GameRules): number => rules.expedition.hullBase + expBonus(state, rules, "hull");
export const expeditionDefense = (state: GameState, rules: GameRules): number => rules.expedition.defenseBase + expBonus(state, rules, "defense");

/** Moves a module from the cargo hold into the expedition ship (not while it is away). */
export function installExpeditionModule(state: GameState, rules: GameRules, id: number): GameState {
  const m = state.vessel.cargo.find((x) => x.id === id);
  const e = state.expedition;
  if (!m || !e.built || e.mission || e.modules.length >= rules.expedition.moduleSlots) return state;
  return { ...state, vessel: { ...state.vessel, cargo: state.vessel.cargo.filter((x) => x.id !== id) }, expedition: { ...e, modules: [...e.modules, m] } };
}

export function removeExpeditionModule(state: GameState, id: number): GameState {
  const m = state.expedition.modules.find((x) => x.id === id);
  if (!m || state.expedition.mission) return state;
  return { ...state, vessel: { ...state.vessel, cargo: [...state.vessel.cargo, m] }, expedition: { ...state.expedition, modules: state.expedition.modules.filter((x) => x.id !== id) } };
}

/** The mission's need is met (hull, defence, gate progress). */
export function missionNeedsMet(state: GameState, rules: GameRules, def: MissionDef): boolean {
  const n = def.needs;
  if (n.hull && expeditionHull(state, rules) < n.hull) return false;
  if (n.defense && expeditionDefense(state, rules) < n.defense) return false;
  if (n.gate && gateProgress(state, rules) < n.gate) return false;
  return true;
}

/** Hull and defence well above the need: amounts grow and every chance gets a second roll. */
export function wellEquipped(state: GameState, rules: GameRules, def: MissionDef): boolean {
  const n = def.needs;
  if (!n.hull && !n.defense) return false;
  const k = rules.expedition.wellEquipped;
  return (!n.hull || expeditionHull(state, rules) >= n.hull * k) && (!n.defense || expeditionDefense(state, rules) >= n.defense * k);
}

export function canLaunchMission(state: GameState, rules: GameRules, id: string): boolean {
  const def = rules.missions.find((m) => m.id === id);
  return !!def && state.expedition.built && !state.expedition.mission && missionNeedsMet(state, rules, def);
}

/** Sends the ship. The output the rewards follow is fixed now, so a result never shrinks while it flies. */
export function launchMission(state: GameState, rules: GameRules, id: string, nowMs: number): GameState {
  if (!canLaunchMission(state, rules, id)) return state;
  const def = rules.missions.find((m) => m.id === id)!;
  const r = rates(state, rules);
  const awayOre = r.away.reduce((a, x) => a + x.ore, 0);
  const awayCrystals = r.away.reduce((a, x) => a + x.crystals, 0);
  const output = { ore: r.mined.ore + awayOre, metal: r.metal, crystals: r.crystals + awayCrystals, credits: r.metal * 5 };
  const e = state.expedition;
  const seed = hashSeed(state.systemSeed * 13 + e.next * 104729);
  return { ...state, expedition: { ...e, next: e.next + 1, mission: { id, startAt: nowMs, endAt: nowMs + def.minutes * 60_000, seed, output } } };
}

/** Fixes what the mission brought (seeded). */
export function resolveLoot(state: GameState, rules: GameRules): Loot | null {
  const m = state.expedition.mission;
  const def = m && rules.missions.find((x) => x.id === m.id);
  if (!m || !def) return null;
  const rng = createRng(m.seed);
  const good = wellEquipped(state, rules, def);
  const mult = good ? rules.expedition.bonus : 1;
  const hit = (chance: number | undefined) => chance === undefined || rng() < chance || (good && rng() < chance);
  const loot: Loot = { mission: def.id, resources: {}, modules: [], stardust: 0, probeDiscount: 0, buff: null, story: null };
  for (const r of def.rewards) {
    switch (r.kind) {
      case "output":
        if (hit(r.chance)) loot.resources[r.resource] = (loot.resources[r.resource] ?? 0) + Math.round(Math.max(r.min, m.output[r.resource] * r.minutes * 60) * mult);
        break;
      case "module":
        if (hit(r.chance)) loot.modules.push({ category: pick(rng, MODULE_CATEGORIES), rarity: r.rarity });
        break;
      case "cores":
        loot.resources.computeCores = (loot.resources.computeCores ?? 0) + Math.round(r.amount * mult);
        break;
      case "probeDiscount":
        loot.probeDiscount += r.share;
        break;
      case "buff":
        loot.buff = { kind: r.buff, factor: r.factor, minutes: r.minutes };
        break;
      case "story":
        loot.story = r.entry;
        break;
      case "stardust":
        loot.stardust += r.min + Math.floor(rng() * (r.max - r.min + 1));
        break;
    }
  }
  return loot;
}

/** A mission that has landed by `endMs` leaves its result in the inbox (no expiry) and the ship is free again. */
export function stepExpedition(state: GameState, rules: GameRules, endMs: number): GameState {
  const m = state.expedition.mission;
  if (!m || m.endAt > endMs) return state;
  const loot = resolveLoot(state, rules);
  const ib = state.inbox;
  const items = loot ? [...ib.items, { id: ib.next, event: `expedition:${m.id}`, arrivedAt: m.endAt, expiresAt: null, amount: 0, seed: m.seed, loot }] : ib.items;
  return { ...state, inbox: { ...ib, items, next: ib.next + 1 }, expedition: { ...state.expedition, mission: null }, counters: { ...state.counters, expeditions: state.counters.expeditions + 1 } };
}

/** Share of the running mission that is done (0..1), or null. */
export function missionProgress(state: GameState, nowMs: number): number | null {
  const m = state.expedition.mission;
  if (!m) return null;
  return Math.min(1, Math.max(0, (nowMs - m.startAt) / (m.endAt - m.startAt)));
}
