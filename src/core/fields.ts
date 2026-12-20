import type { FieldDef, GameRules, GameState, ResourceId } from "./types";
import { dangerAllowed } from "./vessel";
import { createRng, hashSeed } from "./rng";
import { shopEffect } from "./prestige";

/** Survey cost: the same for every field, `base × growth^(fields already known)` (Julian, 2026-12-19). */
export function surveyCost(state: GameState, rules: GameRules): { resource: ResourceId; amount: number } {
  const { resource, base, growth } = rules.fieldBalance.survey;
  return { resource, amount: Math.round(base * growth ** state.fields.scouted.length) };
}

export function canSurvey(state: GameState, field: FieldDef, rules: GameRules): boolean {
  if (state.fields.scouted.includes(field.id) || state.fields.scouting) return false;
  if (!dangerAllowed(state, rules, field)) return false;
  const cost = surveyCost(state, rules);
  return state.resources[cost.resource].gte(cost.amount);
}

/** Survey time: the first field is quick, every further one takes longer. */
export function surveyMs(state: GameState, rules: GameRules): number {
  const list = rules.surveySeconds;
  return (list[Math.min(state.fields.scouted.length, list.length - 1)] ?? 60) * 1000 * Math.max(0.1, 1 - shopEffect(state, rules, "surveyTime"));
}

/** Starts a survey. It finishes on its own (also offline) and can never fail. */
export function startSurvey(state: GameState, field: FieldDef, nowMs: number, rules: GameRules): GameState {
  if (!canSurvey(state, field, rules)) return state;
  const { resource, amount } = surveyCost(state, rules);
  return {
    ...state,
    resources: { ...state.resources, [resource]: state.resources[resource].sub(amount) },
    fields: { ...state.fields, scouting: { id: field.id, doneAt: nowMs + surveyMs(state, rules) } },
  };
}

function hashText(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Seeded yield factor of a field in this world: the mean of two draws in [min, max], so middle values are more
 * common and there are no outliers. Same world seed and field, same factor; rounded to whole percent.
 */
export function yieldFactor(systemSeed: number, fieldId: string, rules: GameRules): number {
  const { min, max } = rules.fieldBalance.yieldFactor;
  const rng = createRng(hashSeed(systemSeed ^ hashText(fieldId)));
  const a = min + rng() * (max - min);
  const b = min + rng() * (max - min);
  return Math.round(((a + b) / 2) * 100) / 100;
}

/** Ore multiplier of a field before outer-belt and danger bonuses. Old saves keep their fixed values. */
export function fieldOreMultiplier(state: GameState, rules: GameRules, field: FieldDef): number {
  const fixed = state.fields.fixedYield?.[field.id];
  if (fixed !== undefined) return fixed;
  return Math.round(field.oreMultiplier * yieldFactor(state.systemSeed, field.id, rules) * 100) / 100;
}

export function setActiveField(state: GameState, rules: GameRules, id: string): GameState {
  if (!state.fields.scouted.includes(id) || !rules.fields.some((f) => f.id === id)) return state;
  return { ...state, fields: { ...state.fields, active: id } };
}
