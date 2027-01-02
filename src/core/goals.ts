import { D } from "./decimal";
import { parseLocation } from "./ship";
import { tradeBuilt } from "./stations";
import type { GameRules, GameState, GoalCondition, GoalDef } from "./types";

export function goalMet(state: GameState, rules: GameRules, c: GoalCondition): boolean {
  switch (c.kind) {
    case "scouted":
      return state.fields.scouted.length >= c.count;
    case "atField": {
      const p = !state.ship.travel && state.ship.at ? parseLocation(state.ship.at) : null;
      return p?.kind === "field" && state.fields.scouted.includes(p.id);
    }
    case "tech":
      return state.tech.unlocked.includes(c.id);
    case "techAll":
      return rules.tech.every((n) => state.tech.unlocked.includes(n.id));
    case "owned":
      return (state.generators[c.generator] ?? 0) >= c.count;
    case "deployed": {
      let n = 0;
      for (const b of Object.values(state.bays)) if (b.target && rules.generators.find((g) => g.id === b.kind)?.mining) n += b.level;
      return n >= c.count;
    }
    case "produced":
      return (c.resource === "ore" ? state.stats.producedOre : state.stats.producedMetal).gte(c.amount);
    case "stations":
      return state.stations.length >= c.count;
    case "tradeStation":
      return tradeBuilt(state);
    case "resource":
      return state.resources[c.resource].gte(c.amount);
    case "gate":
      return state.gate.segment >= c.segments;
  }
}

/** The one goal shown in the goal bar, or null when all are reached. */
export function currentGoal(state: GameState, rules: GameRules): GoalDef | null {
  return rules.goals.find((g) => !state.goals.done.includes(g.id)) ?? null;
}

/**
 * Marks reached goals in order and pays their rewards. Older saves first take every goal that is already met
 * from the front of the list without a reward. Same object if nothing changes.
 */
export function updateGoals(state: GameState, rules: GameRules): GameState {
  let s = state;
  if (!s.goals.seeded) {
    const done = [...s.goals.done];
    for (const g of rules.goals) {
      if (done.includes(g.id)) continue;
      if (!goalMet(s, rules, g.done)) break;
      done.push(g.id);
    }
    s = { ...s, goals: { done, seeded: true } };
  }
  for (let g = currentGoal(s, rules); g && goalMet(s, rules, g.done); g = currentGoal(s, rules)) {
    const reward = g.reward;
    s = {
      ...s,
      goals: { ...s.goals, done: [...s.goals.done, g.id] },
      resources: reward ? { ...s.resources, [reward.resource]: s.resources[reward.resource].add(D(reward.amount)) } : s.resources,
    };
  }
  return s;
}
