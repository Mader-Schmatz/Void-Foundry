import type { PaintDef } from "../core/types";

/**
 * Ship paints for the stardust shop (M13; Julian 2026-12-29: from the stardust shop, bought once, kept forever).
 * The first is the Aurex works paint everybody starts with. Prices are first estimates. TODO(balance).
 */
export const paints: readonly PaintDef[] = [
  { id: "aurex", nameKey: "paint.aurex", cost: 0, hull: "#ece8df", stripe: "#15203a", trim: "#c9a24a" },
  { id: "graphite", nameKey: "paint.graphite", cost: 15, hull: "#5b6068", stripe: "#e2702a", trim: "#d9d9d9" },
  { id: "cobalt", nameKey: "paint.cobalt", cost: 25, hull: "#2f4f8a", stripe: "#f2f0ea", trim: "#9fb8de" },
  { id: "signal", nameKey: "paint.signal", cost: 25, hull: "#efeae0", stripe: "#e2702a", trim: "#3a3f47" },
  { id: "sage", nameKey: "paint.sage", cost: 40, hull: "#8fa48a", stripe: "#3b4a3a", trim: "#c98a4a" },
  { id: "obsidian", nameKey: "paint.obsidian", cost: 60, hull: "#34373f", stripe: "#c9a24a", trim: "#e3c46b" },
];
