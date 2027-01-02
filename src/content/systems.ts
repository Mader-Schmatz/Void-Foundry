import type { SystemModifierDef } from "../core/types";

/**
 * System modifiers to choose from at a jump (R20). Only ones that work with today's systems; more from roadmap
 * section 5 come when their systems exist. The first entry has no effect and is the default. TODO(balance).
 */
export const systems: readonly SystemModifierDef[] = [
  { id: "calm", nameKey: "system.calm", descKey: "system.calm.desc", effects: {} },
  { id: "paleStar", nameKey: "system.paleStar", descKey: "system.paleStar.desc", effects: { solar: 0.7, crystals: 1.5 } },
  { id: "binary", nameKey: "system.binary", descKey: "system.binary.desc", effects: { solar: 1.4, travel: 1.25 } },
  { id: "helionReach", nameKey: "system.helionReach", descKey: "system.helionReach.desc", effects: { visitors: 3, market: 1.2 } },
  { id: "crystalNebula", nameKey: "system.crystalNebula", descKey: "system.crystalNebula.desc", effects: { crystals: 2, ore: 0.8 } },
];
