import type { FieldDef, GameRules, GameState } from "./types";
import { dangerAllowed } from "./vessel";

export function canSurvey(state: GameState, field: FieldDef, rules?: GameRules): boolean {
  if (!field.survey || state.fields.scouted.includes(field.id) || state.fields.scouting) return false;
  if (rules && !dangerAllowed(state, rules, field)) return false;
  return state.resources[field.survey.resource].gte(field.survey.amount);
}

/** Starts a survey. It finishes on its own (also offline) and can never fail. */
/** Survey time: the first field is quick, every further one takes longer. */
export function surveyMs(state: GameState, rules: GameRules): number {
  const list = rules.surveySeconds;
  return (list[Math.min(state.fields.scouted.length, list.length - 1)] ?? 60) * 1000;
}

export function startSurvey(state: GameState, field: FieldDef, nowMs: number, rules: GameRules): GameState {
  if (!canSurvey(state, field, rules) || !field.survey) return state;
  const { resource, amount } = field.survey;
  return {
    ...state,
    resources: { ...state.resources, [resource]: state.resources[resource].sub(amount) },
    fields: { ...state.fields, scouting: { id: field.id, doneAt: nowMs + surveyMs(state, rules) } },
  };
}

export function setActiveField(state: GameState, rules: GameRules, id: string): GameState {
  if (!state.fields.scouted.includes(id) || !rules.fields.some((f) => f.id === id)) return state;
  return { ...state, fields: { ...state.fields, active: id } };
}
