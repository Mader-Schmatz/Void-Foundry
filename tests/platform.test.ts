import { describe, expect, it } from "vitest";
import {
  D, buyGenerator, canBuy, deserialize, layoutExtra, layoutShare, moveModule, newGame, plotBonus, plotCount, plotOrder, rates, serialize, syncPlatform, terrainAt,
  type GameState,
} from "../src/core";
import { rules } from "../src/content/rules";

const def = (id: string) => rules.generators.find((g) => g.id === id)!;
const allTech = (s: GameState): GameState => ({ ...s, tech: { unlocked: rules.tech.map((n) => n.id), probe: null } });
const rich = (s: GameState): GameState => ({ ...s, resources: { ...s.resources, ore: D(1e12), metal: D(1e12), credits: D(1e12) } });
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

  it("buying a refinery adds a level to its module; a free plot can take a new one", () => {
    let s = rich(allTech(newGame(0, 0, 1)));
    s = buyGenerator(s, def("refinery"), rules);
    s = buyGenerator(s, def("refinery"), rules);
    expect(Object.values(s.platform.modules)).toEqual([{ kind: "refinery", level: 2 }]);
    const free = plotOrder(5).find((k) => !s.platform.modules[k])!;
    s = buyGenerator(s, def("refinery"), rules, free);
    expect(s.platform.modules[free]).toEqual({ kind: "refinery", level: 1 });
    expect(s.generators.refinery).toBe(3);
  });

  it("solar panels and drones never take platform plots", () => {
    let s = rich(allTech(newGame(0, 0, 1)));
    s = buyGenerator(s, def("solarArray"), rules);
    s = buyGenerator(s, def("miningDrone"), rules);
    expect(Object.keys(s.platform.modules)).toHaveLength(0);
    expect(Object.keys(s.bays).sort()).toEqual(["ship:hangar:0", "ship:solar:0"]);
  });

  it("no room, no new kind: all plots taken blocks a kind that has no module yet", () => {
    const s = withModules(Object.fromEntries(plotOrder(5).map((k) => [k, { kind: "powerNode", level: 1 }])), { powerNode: 5 });
    expect(canBuy(s, def("refinery"), rules)).toBe(false);
    expect(canBuy(s, def("powerNode"), rules)).toBe(true);
  });

  it("refinery: +15 % per adjacent power distributor (20 % on a sunward plot), capped at +50 %; never less than base", () => {
    const base = withModules({ "0,0": { kind: "refinery", level: 2 } }, { refinery: 2 });
    expect(plotBonus(base, rules, "0,0")).toBe(0);
    const one = withModules({ "0,0": { kind: "refinery", level: 2 }, "1,0": { kind: "powerNode", level: 1 } }, { refinery: 2, powerNode: 1 });
    expect(plotBonus(one, rules, "0,0")).toBeCloseTo(terrainAt(1, "1,0", rules) === "sunward" ? 0.2 : 0.15);
    const ring = ["1,0", "1,-1", "0,-1", "-1,0", "-1,1", "0,1"];
    const full = withModules({ "0,0": { kind: "refinery", level: 1 }, ...Object.fromEntries(ring.map((k) => [k, { kind: "powerNode", level: 1 }])) }, { refinery: 1, powerNode: 6 });
    expect(plotBonus(full, rules, "0,0")).toBeCloseTo(0.5);
  });

  it("the bonus is added to the base, not multiplied with upgrades", () => {
    const power = { solarArray: 100 };
    const plain = withModules({ "0,0": { kind: "refinery", level: 10 } }, { refinery: 10, ...power });
    const good = withModules({ "0,0": { kind: "refinery", level: 10 }, "1,0": { kind: "powerNode", level: 1 } }, { refinery: 10, powerNode: 1, ...power });
    const upgraded = (s: GameState) => ({ ...s, upgrades: ["smelterPatent"] });
    const bonus = plotBonus(good, rules, "0,0");
    const r0 = rates(upgraded(plain), rules).metal;
    const r1 = rates(upgraded(good), rules).metal;
    expect(r1 - r0).toBeCloseTo(def("refinery").produces!.rate * 10 * bonus, 6);
    expect(layoutExtra(good, rules, "refinery")).toBeCloseTo(10 * bonus);
  });

  it("moving is free and swaps occupied plots", () => {
    const s = withModules({ "0,0": { kind: "refinery", level: 3 }, "1,0": { kind: "powerNode", level: 2 } }, { refinery: 3, powerNode: 2 });
    const moved = moveModule(s, rules, "0,0", "0,1");
    expect(moved.resources).toBe(s.resources);
    expect(moved.platform.modules["0,1"]).toEqual({ kind: "refinery", level: 3 });
    expect(moved.platform.modules["0,0"]).toBeUndefined();
    const swapped = moveModule(s, rules, "0,0", "1,0");
    expect(swapped.platform.modules["0,0"]).toEqual({ kind: "powerNode", level: 2 });
    expect(moveModule(s, rules, "0,0", "9,9")).toBe(s);
  });

  it("the layout licence makes bonuses stronger", () => {
    const s = withModules({ "0,0": { kind: "refinery", level: 1 }, "1,0": { kind: "powerNode", level: 1 } }, { refinery: 1, powerNode: 1 });
    expect(layoutShare({ ...s, upgrades: ["layoutOptimizer"] }, rules, "refinery")).toBeGreaterThan(layoutShare(s, rules, "refinery"));
  });

  it("old saves: refineries go onto the platform, solar and drones onto their slots, levels match", () => {
    const old = { ...newGame(0, 0, 1), generators: { miningDrone: 40, solarArray: 3, refinery: 2 } };
    const s = syncPlatform({ ...old, platform: { modules: { "0,0": { kind: "miningDrone", level: 40 }, "1,0": { kind: "solarArray", level: 3 } } } }, rules);
    const sumBays = (k: string) => Object.values(s.bays).filter((m) => m.kind === k).reduce((a, m) => a + m.level, 0);
    expect(sumBays("miningDrone")).toBe(40);
    expect(sumBays("solarArray")).toBe(3);
    expect(Object.values(s.platform.modules)).toEqual([{ kind: "refinery", level: 2 }]);
    // They keep mining the field where the ship is parked.
    expect(s.bays["ship:hangar:0"]?.target).toBe("field:alpha");
    expect(deserialize(serialize(s, 1)).platform).toEqual(s.platform);
    expect(deserialize(serialize(s, 1)).bays).toEqual(s.bays);
  });
});
