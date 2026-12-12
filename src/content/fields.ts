import type { FieldDef } from "../core/types";

/** Asteroid fields along the belt. TODO(balance): survey costs and yields are first estimates. */
export const fields: readonly FieldDef[] = [
  { id: "alpha", nameKey: "field.alpha", angleOffset: 0.15, oreMultiplier: 1, crystalRate: 0, survey: { resource: "ore", amount: 20, minutes: 1 } },
  { id: "beta", nameKey: "field.beta", angleOffset: -0.55, oreMultiplier: 1.6, crystalRate: 0, survey: { resource: "ore", amount: 35, minutes: 3 } },
  { id: "gamma", nameKey: "field.gamma", angleOffset: 1.1, oreMultiplier: 1.2, crystalRate: 0.002, survey: { resource: "ore", amount: 1200, minutes: 15 } },
  { id: "delta", nameKey: "field.delta", angleOffset: 2.6, oreMultiplier: 2.4, crystalRate: 0.004, survey: { resource: "metal", amount: 300, minutes: 60 } },
];
