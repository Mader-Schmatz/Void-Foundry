import { D } from "./decimal";
import { gateComplete } from "./gate";
import { lifetimeTotals, totalCounts } from "./prestige";
import { isHangar, maxLevel, parseBayKey } from "./bays";
import type { AchievementBonus, AchievementCheck, AchievementDef, GameRules, GameState } from "./types";

/** True if the check holds in this state. */
export function achievementMet(state: GameState, rules: GameRules, c: AchievementCheck): boolean {
  switch (c.kind) {
    case "drones":
      return rules.generators.filter((g) => g.mining).reduce((a, g) => a + (state.generators[g.id] ?? 0), 0) >= c.count;
    case "shipHangarsFull": {
      const hangars = Object.entries(state.bays).filter(([k, b]) => parseBayKey(k)?.base === "ship" && isHangar(rules, k, b));
      return hangars.length >= c.min && hangars.every(([k, b]) => b.level >= maxLevel(rules, k));
    }
    case "lifetime":
      return lifetimeTotals(state)[c.resource].gte(D(c.amount));
    case "generation":
      return Object.values(state.slotMk).some((mk) => mk >= c.mk);
    case "energyStreak":
      return state.counters.bestEnergyOkMs >= c.ms;
    case "stations":
      return state.stations.length >= c.count;
    case "allSurveyed":
      return rules.fields.every((f) => state.fields.scouted.includes(f.id));
    case "outpost":
      return Object.values(state.planets).some((p) => p.outpost > 0);
    case "deployedAt":
      return Object.values(state.bays).some((b) => b.target === `field:${c.field}` && b.level > 0);
    case "count":
      return totalCounts(state)[c.counter] >= c.amount;
    case "story":
      return c.ids.every((id) => state.story.log.some((l) => l.id === id));
    case "gate":
      return gateComplete(state, rules) && (!c.withModifier || state.modifier !== "calm");
    case "jumps":
      return state.meta.jumps >= c.count;
    case "claudeSessions":
      return state.claude.totals.sessions >= c.count;
    case "claudeDays":
      return state.claude.activeDays >= c.days;
  }
}

/** How far an open achievement is: current value and target (both in ms for the energy streak), null for yes/no checks. */
export function achievementProgress(state: GameState, rules: GameRules, c: AchievementCheck): { value: number; target: number } | null {
  const p = (value: number, target: number) => ({ value: Math.min(value, target), target });
  switch (c.kind) {
    case "drones":
      return p(rules.generators.filter((g) => g.mining).reduce((a, g) => a + (state.generators[g.id] ?? 0), 0), c.count);
    case "shipHangarsFull": {
      const hangars = Object.entries(state.bays).filter(([k, b]) => parseBayKey(k)?.base === "ship" && isHangar(rules, k, b));
      return p(hangars.filter(([k, b]) => b.level >= maxLevel(rules, k)).length, Math.max(c.min, hangars.length));
    }
    case "lifetime":
      return p(lifetimeTotals(state)[c.resource].toNumber(), c.amount);
    case "generation":
      return p(Math.max(1, ...Object.values(state.slotMk)), c.mk);
    case "energyStreak":
      return p(state.counters.bestEnergyOkMs, c.ms);
    case "stations":
      return p(state.stations.length, c.count);
    case "allSurveyed":
      return p(rules.fields.filter((f) => state.fields.scouted.includes(f.id)).length, rules.fields.length);
    case "count":
      return p(totalCounts(state)[c.counter], c.amount);
    case "story":
      return p(c.ids.filter((id) => state.story.log.some((l) => l.id === id)).length, c.ids.length);
    case "gate":
      return c.withModifier && state.modifier === "calm" ? null : p(state.gate.segment, rules.gate.length);
    case "jumps":
      return p(state.meta.jumps, c.count);
    case "claudeSessions":
      return p(state.claude.totals.sessions, c.count);
    case "claudeDays":
      return p(state.claude.activeDays, c.days);
    default:
      return null;
  }
}

/** Earns every achievement whose check now holds (cheap checks; runs once per step, offline included). */
export function checkAchievements(state: GameState, rules: GameRules, nowMs: number): GameState {
  const have = state.meta.achievements;
  if (have.length >= rules.achievements.length) return state;
  let added: { id: string; at: number }[] | null = null;
  for (const def of rules.achievements) {
    if (have.some((a) => a.id === def.id) || !achievementMet(state, rules, def.check)) continue;
    (added ??= []).push({ id: def.id, at: nowMs });
  }
  return added ? { ...state, meta: { ...state.meta, achievements: [...have, ...added] } } : state;
}

const cache = new WeakMap<readonly AchievementDef[], Map<string, AchievementDef>>();

/** Sum of the boni of one kind from all earned achievements (additive, e.g. 0.03 for +3 %). */
export function achievementBonus(state: GameState, rules: GameRules, kind: AchievementBonus): number {
  const list = state.meta.achievements;
  if (list.length === 0) return 0;
  let byId = cache.get(rules.achievements);
  if (!byId) cache.set(rules.achievements, (byId = new Map(rules.achievements.map((d) => [d.id, d]))));
  let sum = 0;
  for (const a of list) {
    const d = byId.get(a.id);
    if (d?.bonus.kind === kind) sum += d.bonus.value;
  }
  return sum;
}

/** New achievements since the player last looked. */
export const unseenAchievements = (state: GameState): number => Math.max(0, state.meta.achievements.length - state.meta.achievementsSeen);

export function markAchievementsSeen(state: GameState): GameState {
  if (state.meta.achievementsSeen === state.meta.achievements.length) return state;
  return { ...state, meta: { ...state.meta, achievementsSeen: state.meta.achievements.length } };
}
