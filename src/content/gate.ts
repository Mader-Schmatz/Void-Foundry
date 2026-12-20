import type { GateSegmentDef } from "../core/types";

/**
 * The jump gate at the access point: five segments, filled in order, in as many small deliveries as the player
 * likes (Julian approved the M8 plan, 2026-12-20). Sum 250k metal, 500 crystals, 400k credits. TODO(balance).
 */
export const gate: readonly GateSegmentDef[] = [
  { id: "foundation", nameKey: "gate.segment.foundation", need: { metal: 20_000, crystals: 0, credits: 50_000 } },
  { id: "ring1", nameKey: "gate.segment.ring1", need: { metal: 40_000, crystals: 100, credits: 0 } },
  { id: "ring2", nameKey: "gate.segment.ring2", need: { metal: 60_000, crystals: 0, credits: 100_000 } },
  { id: "coils", nameKey: "gate.segment.coils", need: { metal: 60_000, crystals: 200, credits: 0 } },
  { id: "calibration", nameKey: "gate.segment.calibration", need: { metal: 70_000, crystals: 200, credits: 250_000 } },
];
