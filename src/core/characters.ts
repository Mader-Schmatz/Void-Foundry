import { addStory } from "./story";
import type { CharacterDef, CharacterPerk, GameRules, GameState } from "./types";

/** Character definition by id. */
export const characterDef = (rules: GameRules, id: string): CharacterDef | undefined => rules.characters.find((c) => c.id === id);

/** Trust level 0..5: how many thresholds the deals have reached. Deals never go down, so trust never falls. */
export function trustLevel(state: GameState, rules: GameRules, id: string): number {
  const def = characterDef(rules, id);
  const deals = state.meta.characters[id]?.deals ?? 0;
  return def ? def.trustAt.filter((n) => deals >= n).length : 0;
}

/** Deals still needed for the next trust level; null at the top. */
export function dealsToNext(state: GameState, rules: GameRules, id: string): number | null {
  const def = characterDef(rules, id);
  if (!def) return null;
  const deals = state.meta.characters[id]?.deals ?? 0;
  const next = def.trustAt.find((n) => deals < n);
  return next === undefined ? null : next - deals;
}

/** The person shows up for the first time (an offer of theirs arrives). */
export function meetCharacter(state: GameState, rules: GameRules, id: string, at: number): GameState {
  if (state.meta.characters[id] || !characterDef(rules, id)) return state;
  return { ...state, meta: { ...state.meta, characters: { ...state.meta.characters, [id]: { met: at, deals: 0 } } } };
}

/** A deal with the person: trust may rise, and with it their story entries unlock. */
export function dealWith(state: GameState, rules: GameRules, id: string, nowMs: number): GameState {
  const def = characterDef(rules, id);
  if (!def) return state;
  const prev = state.meta.characters[id] ?? { met: nowMs, deals: 0 };
  let s: GameState = { ...state, meta: { ...state.meta, characters: { ...state.meta.characters, [id]: { ...prev, deals: prev.deals + 1 } } } };
  const level = trustLevel(s, rules, id);
  for (const st of def.story) if (st.trust <= level) s = addStory(s, st.entry, nowMs);
  return s;
}

/** Sum of a person's perks of one kind that their trust has reached (0 without). */
export function characterPerk(state: GameState, rules: GameRules, id: string | undefined, kind: CharacterPerk["kind"]): number {
  const def = id ? characterDef(rules, id) : undefined;
  if (!def) return 0;
  const level = trustLevel(state, rules, def.id);
  return def.perks.reduce((a, p) => (p.kind === kind && p.trust <= level ? a + p.value : a), 0);
}

/**
 * People whose ship is at the station right now (M13): everyone with an open offer in the inbox, and Mara while
 * the travelling trader waits. Results (expedition loot) bring nobody. Order follows rules.characters.
 */
export function presentCharacters(state: GameState, rules: GameRules): string[] {
  const here = new Set<string>();
  for (const item of state.inbox.items) {
    if (item.loot) continue;
    const id = rules.events.find((e) => e.id === item.event)?.character;
    if (id) here.add(id);
  }
  const trader = rules.vessel.traderCharacter;
  if (state.vessel.trader && trader) here.add(trader);
  return rules.characters.filter((c) => here.has(c.id)).map((c) => c.id);
}
