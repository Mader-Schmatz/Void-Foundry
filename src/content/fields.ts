import type { FieldBalance, FieldDef } from "../core/types";

/** The first survey is quick, later ones run in the background during long Claude phases. TODO(balance). */
export const surveySeconds: readonly number[] = [10, 45, 180, 600];

/**
 * Asteroid fields along the belt (Julian, 2026-12-19): every normal field has the same base yield, the outer half
 * adds ore and crystals (see bays.outerField), the debris zone keeps its danger and base 3. The real yield is the base
 * times a seeded factor of 70-140 %, shown after the survey. TODO(balance).
 */
export const fieldBalance: FieldBalance = { survey: { resource: "ore", base: 20, growth: 4 }, yieldFactor: { min: 0.7, max: 1.4 } };

export const fields: readonly FieldDef[] = [
  { id: "alpha", nameKey: "field.alpha", angleOffset: 0.15, radial: -0.5, oreMultiplier: 1.6, crystalRate: 0 },
  { id: "beta", nameKey: "field.beta", angleOffset: -0.55, radial: -0.2, oreMultiplier: 1.6, crystalRate: 0 },
  { id: "gamma", nameKey: "field.gamma", angleOffset: 1.1, radial: 0.4, oreMultiplier: 1.6, crystalRate: 0.002 },
  // Debris zone at the outer edge: needs defence; with an intact hull it yields 50 % more (Julian, 2026-12-13).
  { id: "epsilon", nameKey: "field.epsilon", angleOffset: -1.9, radial: 0.95, oreMultiplier: 3, crystalRate: 0.006, danger: { defense: 25, damagePerMinute: 0.02, bonus: 1.5 } },
  { id: "delta", nameKey: "field.delta", angleOffset: 2.6, radial: 0.7, oreMultiplier: 1.6, crystalRate: 0.004 },
];
