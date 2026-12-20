/**
 * Solar panel limits (Julian, 2026-12-13): the ship carries at most 6 panels (3 per side), a space station 8
 * (4 per side). More energy comes from panel levels, not from more panels.
 *
 * Older saves may hold more: nothing is lost. A surplus panel first moves into a free slot; if there is none,
 * its energy is folded into the remaining panels of the same base as extra levels (lowest panel first), so the
 * energy stays at least the same. What does not fit (all panels at the top level) is refunded at full price.
 * Solar ring levels above the new maximum are refunded too.
 */
import { D } from "./decimal";
import { baySlots, bayKey, parseBayKey, maxLevel } from "./bays";
import { generatorCost } from "./production";
import { structureCost } from "./structures";
import type { GameRules, GameState } from "./types";

const energyOf = (rules: GameRules, level: number): number => (level <= 0 ? 0 : Math.pow(rules.bays.solarGrowth, level - 1));

export function enforceSolarLimits(input: GameState, rules: GameRules): GameState {
  let state = input;
  // Solar ring above its maximum: refund the extra levels.
  const ring = rules.structures.find((d) => d.id === "solarRing");
  const ringLevel = state.structures.solarRing ?? 0;
  if (ring && ringLevel > ring.maxLevel) {
    let refund = D(0);
    for (let l = ring.maxLevel; l < ringLevel; l++) refund = refund.add(structureCost(ring, l));
    const res = ring.cost.resource;
    state = {
      ...state,
      structures: { ...state.structures, solarRing: ring.maxLevel },
      resources: { ...state.resources, [res]: state.resources[res].add(refund) },
    };
  }
  const surplus = Object.keys(state.bays).filter((k) => {
    const p = parseBayKey(k);
    return p?.type === "solar" && p.index >= baySlots(state, rules, p.base, "solar") && baySlots(state, rules, p.base, "solar") > 0;
  });
  if (surplus.length === 0) return state;
  const bays = { ...state.bays };
  const generators = { ...state.generators };
  const resources = { ...state.resources };
  const top = maxLevel(rules);
  // Biggest panels first, so the most energy finds a free slot.
  surplus.sort((a, b) => (bays[b]?.level ?? 0) - (bays[a]?.level ?? 0));
  for (const key of surplus) {
    const bay = bays[key]!;
    const { base } = parseBayKey(key)!;
    delete bays[key];
    const slots = baySlots(state, rules, base, "solar");
    const free = Array.from({ length: slots }, (_, i) => bayKey(base, "solar", i)).find((k) => !bays[k]);
    if (free) {
      bays[free] = bay;
      continue;
    }
    // Fold its energy into the remaining panels of this base: always raise the lowest one.
    let left = energyOf(rules, bay.level);
    let units = -bay.level;
    const kept = Array.from({ length: slots }, (_, i) => bayKey(base, "solar", i)).filter((k) => bays[k]?.kind === bay.kind);
    while (left > 1e-9) {
      const k = kept.filter((x) => bays[x]!.level < top).sort((a, b) => bays[a]!.level - bays[b]!.level)[0];
      if (!k) break;
      const b = bays[k]!;
      left -= energyOf(rules, b.level + 1) - energyOf(rules, b.level);
      bays[k] = { ...b, level: b.level + 1 };
      units += 1;
    }
    generators[bay.kind] = Math.max(0, (generators[bay.kind] ?? 0) + units);
    if (left > 1e-9) {
      // Everything is at the top level: refund the rest of this panel at full price (its share of the units).
      const def = rules.generators.find((g) => g.id === bay.kind);
      if (def) {
        const share = Math.max(1, Math.round(bay.level * (left / energyOf(rules, bay.level))));
        let price = D(0);
        const owned = generators[bay.kind] ?? 0;
        for (let i = 0; i < share; i++) price = price.add(generatorCost(def, owned + share - 1 - i));
        resources[def.cost.resource] = resources[def.cost.resource].add(price);
      }
    }
  }
  return { ...state, bays, generators, resources };
}
