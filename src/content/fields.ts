import type { FieldDef } from "../core/types";

/** Asteroid fields along the belt. TODO(balance): survey costs and yields are first estimates. */
/** The first survey is quick, later ones run in the background during long Claude phases. TODO(balance). */
export const surveySeconds: readonly number[] = [10, 45, 180, 600];

export const fields: readonly FieldDef[] = [
  { id: "alpha", nameKey: "field.alpha", angleOffset: 0.15, radial: -0.5, oreMultiplier: 1, crystalRate: 0, survey: { resource: "ore", amount: 20 } },
  { id: "beta", nameKey: "field.beta", angleOffset: -0.55, radial: -0.2, oreMultiplier: 1.6, crystalRate: 0, survey: { resource: "ore", amount: 35 } },
  { id: "gamma", nameKey: "field.gamma", angleOffset: 1.1, radial: 0.4, oreMultiplier: 1.2, crystalRate: 0.002, survey: { resource: "ore", amount: 1200 } },
  // Debris zone at the outer edge: needs defence; with an intact hull it yields 50 % more (Julian, 2026-12-13).
  { id: "epsilon", nameKey: "field.epsilon", angleOffset: -1.9, radial: 0.95, oreMultiplier: 3, crystalRate: 0.006, survey: { resource: "metal", amount: 800 }, danger: { defense: 25, damagePerMinute: 0.02, bonus: 1.5 } },
  { id: "delta", nameKey: "field.delta", angleOffset: 2.6, radial: 0.7, oreMultiplier: 2.4, crystalRate: 0.004, survey: { resource: "metal", amount: 300 } },
];
