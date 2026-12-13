import { describe, expect, it } from "vitest";
import { D, enforceSolarLimits, newGame, panelEnergy, syncWorld, type GameState } from "../src/core";
import { rules } from "../src/content/rules";

const energy = (s: GameState, base: string) =>
  Object.entries(s.bays)
    .filter(([k]) => k.startsWith(`${base}:solar:`))
    .reduce((a, [, b]) => a + panelEnergy(rules, 3, b.level), 0);

describe("solar panel limits", () => {
  it("the ship keeps at most 6 panels; surplus is folded into levels, energy never drops", () => {
    const s0 = newGame(0, 0, 1);
    const bays: GameState["bays"] = {};
    for (let i = 0; i < 10; i++) bays[`ship:solar:${i}`] = { kind: "solarArray", level: 3, target: null };
    const before: GameState = { ...s0, bays, generators: { ...s0.generators, solarArray: 30 }, structures: { ...s0.structures, solarRing: 3 }, resources: { ...s0.resources, metal: D(0) } };
    const e0 = energy(before, "ship");
    const after = syncWorld(before, rules);
    const keys = Object.keys(after.bays).filter((k) => k.startsWith("ship:solar:"));
    expect(keys).toHaveLength(6);
    expect(after.structures.solarRing).toBe(1);
    // Ring levels 2 and 3 refunded: 120 x 2.5 + 120 x 2.5^2.
    expect(after.resources.metal.toNumber()).toBeCloseTo(300 + 750, 6);
    expect(energy(after, "ship")).toBeGreaterThanOrEqual(e0 - 1e-9);
    // Owned units match what is in the slots and the depot.
    const placed = Object.values(after.bays).filter((b) => b.kind === "solarArray").reduce((a, b) => a + b.level, 0);
    expect(after.generators.solarArray).toBe(placed + (after.depot.solarArray ?? 0));
  });

  it("panels that do not fit even at the top level are refunded", () => {
    const s0 = newGame(0, 0, 1);
    const bays: GameState["bays"] = {};
    for (let i = 0; i < 8; i++) bays[`ship:solar:${i}`] = { kind: "solarArray", level: 10, target: null };
    const before: GameState = { ...s0, bays, generators: { ...s0.generators, solarArray: 80 }, structures: { ...s0.structures, solarRing: 2 }, resources: { ...s0.resources, ore: D(0) } };
    const after = enforceSolarLimits(before, rules);
    expect(Object.keys(after.bays).filter((k) => k.startsWith("ship:solar:"))).toHaveLength(6);
    expect(after.resources.ore.toNumber()).toBeGreaterThan(0);
  });
});
