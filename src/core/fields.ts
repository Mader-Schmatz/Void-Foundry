import type { FieldDef, GameRules, GameState } from "./types";

export function canSurvey(state: GameState, field: FieldDef): boolean {
  if (!field.survey || state.fields.scouted.includes(field.id) || state.fields.scouting) return false;
  return state.resources[field.survey.resource].gte(field.survey.amount);
}

/** Starts a survey. It finishes on its own (also offline) and can never fail. */
export function startSurvey(state: GameState, field: FieldDef, nowMs: number): GameState {
  if (!canSurvey(state, field) || !field.survey) return state;
  const { resource, amount, minutes } = field.survey;
  return {
    ...state,
    resources: { ...state.resources, [resource]: state.resources[resource].sub(amount) },
    fields: { ...state.fields, scouting: { id: field.id, doneAt: nowMs + minutes * 60_000 } },
  };
}

export function setActiveField(state: GameState, rules: GameRules, id: string): GameState {
  if (!state.fields.scouted.includes(id) || !rules.fields.some((f) => f.id === id)) return state;
  return { ...state, fields: { ...state.fields, active: id } };
}
