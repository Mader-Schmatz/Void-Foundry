import { baySlots, bayType, maxLevel, parseBayKey, slotMk } from "./bays";
import { canPay, dockedAt, pay } from "./stations";
import { techAllows } from "./tech";
import type { GameRules, GameState } from "./types";

/** True once the tree allows slots of generation `mk` (no node in the tree: allowed). */
export function generationUnlocked(state: GameState, rules: GameRules, mk: number): boolean {
  const deals = rules.generations.requiresDeals?.find((d) => d.mk === mk);
  if (deals && (state.meta.characters[deals.character]?.deals ?? 0) < deals.count) return false;
  return techAllows(state, rules, (u) => u.kind === "generation" && u.mk === mk);
}

export interface GenerationCost {
  metal: number;
  crystals: number;
  credits: number;
  alloy: number;
}

/** Cost to raise a slot by one generation; null at the top. Solar panels pay a share. */
export function generationCost(state: GameState, rules: GameRules, key: string): GenerationCost | null {
  const next = slotMk(state, key) + 1;
  const c = rules.generations.costs[next - 2];
  if (next > rules.generations.max || !c) return null;
  const share = parseBayKey(key)?.type === "solar" ? rules.generations.solarShare : 1;
  return { metal: Math.ceil(c.metal * share), crystals: Math.ceil(c.crystals * share), credits: Math.ceil(c.credits * share), alloy: Math.ceil((c.alloy ?? 0) * share) };
}

export type GenerationBlock = "none" | "max" | "locked" | "notFull" | "notDocked" | "cost";

/** Why a slot cannot be upgraded right now ("none": it can). Station slots need the ship docked there. */
export function generationBlock(state: GameState, rules: GameRules, key: string): GenerationBlock {
  const k = parseBayKey(key);
  const bay = state.bays[key];
  const cost = generationCost(state, rules, key);
  if (!k || k.index >= baySlots(state, rules, k.base, k.type)) return "notFull";
  if (!cost) return "max";
  if (!generationUnlocked(state, rules, slotMk(state, key) + 1)) return "locked";
  const def = bay ? rules.generators.find((g) => g.id === bay.kind) : undefined;
  if (!bay || !def || (k.type === "solar") !== (bayType(def) === "solar") || bay.level < maxLevel(rules, key)) return "notFull";
  if (k.base !== "ship" && !dockedAt(state, k.base)) return "notDocked";
  if (!canPay(state, "metal", cost.metal) || !canPay(state, "crystals", cost.crystals) || !canPay(state, "credits", cost.credits) || !canPay(state, "alloy", cost.alloy)) return "cost";
  return "none";
}

export const canUpgradeGeneration = (state: GameState, rules: GameRules, key: string): boolean => generationBlock(state, rules, key) === "none";

/** Raises a full slot by one generation. Returns the same state if not possible. */
export function upgradeGeneration(state: GameState, rules: GameRules, key: string): GameState {
  if (!canUpgradeGeneration(state, rules, key)) return state;
  const cost = generationCost(state, rules, key)!;
  let s = pay(state, "metal", cost.metal);
  s = pay(s, "crystals", cost.crystals);
  s = pay(s, "credits", cost.credits);
  s = pay(s, "alloy", cost.alloy);
  return { ...s, slotMk: { ...s.slotMk, [key]: slotMk(state, key) + 1 } };
}
