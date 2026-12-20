import { D } from "./decimal";
import { ACCESS_LOCATION } from "./ship";
import { techAllows } from "./tech";
import type { GameRules, GameState, GateGood, GateState } from "./types";

export const GATE_GOODS: readonly GateGood[] = ["metal", "crystals", "credits"];

export const newGate = (): GateState => ({ segment: 0, delivered: { metal: 0, crystals: 0, credits: 0 } });

export function gateUnlocked(state: GameState, rules: GameRules): boolean {
  return rules.tech.some((n) => n.unlocks.kind === "gate") && techAllows(state, rules, (u) => u.kind === "gate");
}

export const gateComplete = (state: GameState, rules: GameRules): boolean => state.gate.segment >= rules.gate.length;

/** Still missing in the current segment, per good. */
export function gateMissing(state: GameState, rules: GameRules): Record<GateGood, number> {
  const seg = rules.gate[state.gate.segment];
  const out = { metal: 0, crystals: 0, credits: 0 };
  if (!seg) return out;
  for (const g of GATE_GOODS) out[g] = Math.max(0, seg.need[g] - state.gate.delivered[g]);
  return out;
}

/** Share of the whole gate, 0..1: every good counted at its share of the total need. */
export function gateProgress(state: GameState, rules: GameRules): number {
  let need = 0;
  let have = 0;
  rules.gate.forEach((seg, i) => {
    for (const g of GATE_GOODS) {
      need += seg.need[g];
      have += i < state.gate.segment ? seg.need[g] : i === state.gate.segment ? Math.min(seg.need[g], state.gate.delivered[g]) : 0;
    }
  });
  return need > 0 ? have / need : 0;
}

/** The ship has to be parked at the access point with the blueprint. */
export function canDeliverGate(state: GameState, rules: GameRules): boolean {
  if (!gateUnlocked(state, rules) || gateComplete(state, rules)) return false;
  if (state.ship.travel || state.ship.at !== ACCESS_LOCATION) return false;
  const missing = gateMissing(state, rules);
  return GATE_GOODS.some((g) => missing[g] > 0 && state.resources[g].gte(1));
}

/**
 * Delivers what the hold has towards the current segment (partial amounts welcome) and moves on to the next
 * segment when one is full, as long as goods are left. Nothing is ever lost: what is not needed stays in the hold.
 */
export function deliverGate(state: GameState, rules: GameRules): GameState {
  if (!canDeliverGate(state, rules)) return state;
  let s = state;
  while (!gateComplete(s, rules)) {
    const missing = gateMissing(s, rules);
    const delivered = { ...s.gate.delivered };
    const resources = { ...s.resources };
    let moved = false;
    for (const g of GATE_GOODS) {
      const take = Math.min(missing[g], Math.floor(resources[g].toNumber()));
      if (take <= 0) continue;
      delivered[g] += take;
      resources[g] = resources[g].sub(D(take));
      moved = true;
    }
    s = { ...s, resources, gate: { ...s.gate, delivered } };
    const rest = gateMissing(s, rules);
    if (GATE_GOODS.every((g) => rest[g] <= 0)) s = { ...s, gate: { segment: s.gate.segment + 1, delivered: { metal: 0, crystals: 0, credits: 0 } } };
    else break;
    if (!moved) break;
  }
  return s;
}
