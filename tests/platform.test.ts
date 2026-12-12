import { describe, expect, it } from "vitest";
import {
  D, buyGenerator, canBuy, deserialize, layoutExtra, layoutShare, moveModule, newGame, plotBonus, plotCount, plotOrder, rates, serialize, syncPlatform,
  type GameState,
} from "../src/core";
import { rules } from "../src/content/rules";

const def = (id: string) => rules.generators.find((g) => g.id === id)!;
const allTech = (s: GameState): GameState => ({ ...s, tech: { unlocked: rules.tech.map((n) => n.id), probe: null } });
const rich = (s: GameState): GameState => ({ ...s, resources: { ...s.resources, ore: D(1e12), metal: D(1e12), credits: D(1e12) } });
/** Seed without special terrain near the centre is not guaranteed; use explicit modules instead. */
const withModules = (modules: GameState["platform"]["modules"], generators: Record<string, number>): GameState => ({
  ...rich(allTech(newGame(0, 0, 1))),
  generators,
  platform: { modules },
});

describe("build platform", () => {
  it("5 plots at the start, +2 per Nexus level, +4 per asteroid segment; spiral from the centre", () => {
    const s = newGame(0, 0, 1);
    expect(plotCount(s, rules)).toBe(5);
    expect(plotCount({ ...s, structures: { nexus: 2, segment: 1 } }, rules)).toBe(5 + 4 + 4);
    expect(plotOrder(7)).toEqual(["0,0", "-1,1", "0,1", "1,0", "1,-1", "0,-1", "-1,0"]);
  });

  it("buying adds a level to the module instead of a new object; a free plot can take a new one", () => {
    let s = rich(allTech(newGame(0, 0, 1)));
    s = buyGenerator(s, def("solarArray"), rules);
    s = buyGenerator(s, def("solarArray"), rules);
    expect(Object.values(s.platform.modules)).toEqual([{ kind: "solarArray", level: 2 }]);
    const free = ["0,0", "-1,1", "0,1", "1,0", "1,-1"].find((k) => !s.platform.modules[k])!;
    s = buyGenerator(s, def("solarArray"), rules, free);
    expect(s.platform.modules[free]).toEqual({ kind: "solarArray", level: 1 });
    expect(s.generators.solarArray).toBe(3);
  });

  it("no room, no new kind: all plots taken blocks a kind that has no module yet", () => {
    const keys = plotOrder(5);
    const s = withModules(Object.fromEntries(keys.map((k) => [k, { kind: "solarArray", level: 1 }])), { solarArray: 5 });
    expect(canBuy(s, def("refinery"), rules)).toBe(false);
    expect(canBuy(s, def("solarArray"), rules)).toBe(true);
  });

  it("refinery: +10 % per solar or drone neighbour, capped at +50 %; only bonuses, never less than base", () => {
    const base = withModules({ "0,0": { kind: "refinery", level: 2 } }, { refinery: 2 });
    expect(plotBonus(base, rules, "0,0")).toBe(0);
    const two = withModules({ "0,0": { kind: "refinery", level: 2 }, "1,0": { kind: "solarArray", level: 1 }, "0,1": { kind: "miningDrone", level: 1 } }, { refinery: 2, solarArray: 1, miningDrone: 1 });
    expect(plotBonus(two, rules, "0,0")).toBeCloseTo(0.2);
    const ring = ["1,0", "1,-1", "0,-1", "-1,0", "-1,1", "0,1"];
    const full = withModules({ "0,0": { kind: "refinery", level: 1 }, ...Object.fromEntries(ring.map((k) => [k, { kind: "solarArray", level: 1 }])) }, { refinery: 1, solarArray: 6 });
    expect(plotBonus(full, rules, "0,0")).toBeCloseTo(0.5);
  });

  it("the bonus is added to the base, not multiplied with upgrades", () => {
    const plain = withModules({ "0,0": { kind: "refinery", level: 10 } }, { refinery: 10, solarArray: 0 });
    const good = withModules({ "0,0": { kind: "refinery", level: 10 }, "1,0": { kind: "solarArray", level: 1 } }, { refinery: 10, solarArray: 1 });
    const upgraded = (s: GameState) => ({ ...s, upgrades: ["smelterPatent"] });
    // Solar also changes energy; compare with energy covered in both.
    const power = (s: GameState) => ({ ...s, generators: { ...s.generators, solarArray: 100 } });
    const r0 = rates(upgraded(power(plain)), rules).metal;
    const r1 = rates(upgraded(power(good)), rules).metal;
    const refinery = def("refinery");
    expect(r1 - r0).toBeCloseTo(refinery.produces!.rate * 10 * 0.1, 6);
    expect(layoutExtra(good, rules, "refinery")).toBeCloseTo(1);
  });

  it("moving is free and swaps occupied plots", () => {
    const s = withModules({ "0,0": { kind: "refinery", level: 3 }, "1,0": { kind: "solarArray", level: 2 } }, { refinery: 3, solarArray: 2 });
    const moved = moveModule(s, rules, "0,0", "0,1");
    expect(moved.resources).toBe(s.resources);
    expect(moved.platform.modules["0,1"]).toEqual({ kind: "refinery", level: 3 });
    expect(moved.platform.modules["0,0"]).toBeUndefined();
    const swapped = moveModule(s, rules, "0,0", "1,0");
    expect(swapped.platform.modules["0,0"]).toEqual({ kind: "solarArray", level: 2 });
    expect(moveModule(s, rules, "0,0", "9,9")).toBe(s);
  });

  it("the layout licence makes bonuses stronger", () => {
    const s = withModules({ "0,0": { kind: "refinery", level: 1 }, "1,0": { kind: "solarArray", level: 1 } }, { refinery: 1, solarArray: 1 });
    expect(layoutShare({ ...s, upgrades: ["layoutOptimizer"] }, rules, "refinery")).toBeGreaterThan(layoutShare(s, rules, "refinery"));
  });

  it("old saves: owned generators are put onto the platform, levels match", () => {
    const s = syncPlatform({ ...newGame(0, 0, 1), generators: { miningDrone: 40, solarArray: 3, refinery: 2 } }, rules);
    const sum = (k: string) => Object.values(s.platform.modules).filter((m) => m.kind === k).reduce((a, m) => a + m.level, 0);
    expect(sum("miningDrone")).toBe(40);
    expect(sum("solarArray")).toBe(3);
    expect(sum("refinery")).toBe(2);
    expect(Object.keys(s.platform.modules)).toHaveLength(3);
    expect(deserialize(serialize(s, 1)).platform).toEqual(s.platform);
  });
});
