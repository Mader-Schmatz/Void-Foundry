import { describe, expect, it } from "vitest";
import {
  sunFactor,
  D, buyGenerator, canBuy, catchUp, checkStory, clampElapsed, energyBalance, generatorCost, markStoryRead, newGame, rates,
  setActiveField, startSurvey, step, surveyCost, unreadCount, type GameState,
} from "../src/core";
import { rules as allRules } from "../src/content/rules";

// Mechanics without achievement boni, which would change the rates when one is earned mid-test (tests/achievements.test.ts covers them).
const rules = { ...allRules, achievements: [] };

const gen = (id: string) => rules.generators.find((g) => g.id === id)!;
const field = (id: string) => rules.fields.find((f) => f.id === id)!;
const drone = gen("miningDrone");
const HOUR = 3_600_000;

function withGens(gens: Record<string, number>, ore = 0): GameState {
  // Alpha at x1 keeps the rate maths of these tests simple; seeded yields are covered in fields.test.ts.
  const s = newGame(0, ore, 1);
  return { ...s, generators: gens, fields: { ...s.fields, fixedYield: { alpha: 1 } } };
}

describe("time", () => {
  it("clamps negative and oversized spans", () => {
    expect(clampElapsed(1000, 500, HOUR)).toBe(0);
    expect(clampElapsed(0, 5 * HOUR, HOUR)).toBe(HOUR);
    expect(clampElapsed(0, 1500, HOUR)).toBe(1500);
    expect(clampElapsed(0, Number.NaN, HOUR)).toBe(0);
  });
});

describe("mining", () => {
  it("produces linearly from drones on the active field", () => {
    const next = step(withGens({ miningDrone: 2 }), 10_000, rules);
    expect(next.resources.ore.toNumber()).toBeCloseTo(2 * drone.produces!.rate * 10);
    expect(next.lastTickAt).toBe(10_000);
  });

  it("richer fields yield more ore and crystals", () => {
    const base = withGens({ miningDrone: 10 });
    const gamma = { ...base, fields: { ...base.fields, scouted: ["alpha", "gamma"], active: "gamma" }, ship: { at: "field:gamma", travel: null } };
    const a = step(base, 100_000, rules);
    const g = step(gamma, 100_000, rules);
    expect(g.resources.ore.toNumber()).toBeGreaterThan(a.resources.ore.toNumber());
    expect(g.resources.crystals.toNumber()).toBeGreaterThan(0);
    expect(a.resources.crystals.toNumber()).toBe(0);
  });

  it("gives the same result for one big step and many small steps", () => {
    const s = withGens({ miningDrone: 3 });
    let small = s;
    for (let i = 0; i < 100; i++) small = step(small, 100, rules);
    expect(small.resources.ore.toNumber()).toBeCloseTo(step(s, 10_000, rules).resources.ore.toNumber(), 6);
  });

  it("ignores negative dt", () => {
    const s = newGame(0, 5);
    expect(step(s, -1000, rules)).toBe(s);
  });
});

describe("energy and refineries", () => {
  it("refineries turn ore into metal at full energy", () => {
    const s = withGens({ solarArray: 1, refinery: 1 }, 1000);
    const next = step(s, 10_000, rules);
    expect(next.resources.metal.toNumber()).toBeCloseTo(10);
    expect(next.resources.ore.toNumber()).toBeCloseTo(1000 - 30);
  });

  it("run slower without enough energy, but never stop production entirely", () => {
    const s = withGens({ solarArray: 1, refinery: 3 }, 1000);
    // One panel (3 energy, times the sun factor where the ship is) for 6 energy of refineries.
    const eff = (3 * sunFactor(s, rules, "ship")) / 6;
    expect(eff).toBeLessThan(1);
    expect(energyBalance(s, rules).efficiency).toBeCloseTo(eff);
    expect(step(s, 10_000, rules).resources.metal.toNumber()).toBeCloseTo(30 * eff);
  });

  it("never use more ore than there is", () => {
    const s = withGens({ solarArray: 5, refinery: 5 }, 30);
    // Without drones Aurex's start aid would top up the ore; switched off to test the refineries alone.
    const next = step(s, 100_000, { ...rules, start: { aid: false } });
    expect(next.resources.ore.toNumber()).toBe(0);
    expect(next.resources.metal.toNumber()).toBeCloseTo(10);
  });

  it("offline chunks keep a drone-fed refinery running", () => {
    const s = withGens({ miningDrone: 6, solarArray: 1, refinery: 1 });
    const { state } = catchUp(s, HOUR, 24 * HOUR, rules);
    // 6 ore/s mined, 3 ore/s refined -> about 1 metal/s for an hour.
    expect(state.resources.metal.toNumber()).toBeCloseTo(3600, -1);
  });

  it("reports net rates", () => {
    const r = rates(withGens({ miningDrone: 2, solarArray: 1, refinery: 1 }), rules);
    expect(r.ore).toBe(2);
    expect(r.oreUse).toBe(3);
    expect(r.metal).toBe(1);
  });
});

describe("buying", () => {
  it("costs grow exponentially", () => {
    expect(generatorCost(drone, 0).toNumber()).toBe(drone.cost.base);
    expect(generatorCost(drone, 2).toNumber()).toBeCloseTo(drone.cost.base * drone.cost.growth ** 2);
  });

  it("buys when affordable and refuses otherwise", () => {
    const rich = buyGenerator(newGame(0, drone.cost.base), drone);
    expect(rich.generators.miningDrone).toBe(1);
    expect(rich.resources.ore.toNumber()).toBe(0);
    const poor = newGame(0, drone.cost.base - 1);
    expect(buyGenerator(poor, drone)).toBe(poor);
  });

  it("locked generators cannot be bought", () => {
    const s = newGame(0, 1e6);
    expect(canBuy(s, gen("refinery"), rules)).toBe(false);
    const unlocked = { ...s, tech: { unlocked: ["miningDrone", "solarArray", "refinery"], probe: null } };
    expect(canBuy(unlocked, gen("refinery"), rules)).toBe(true);
  });

  it("every generator has a node in the skill tree or a blueprint from a person (M12)", () => {
    for (const g of rules.generators) {
      expect(rules.tech.some((n) => n.unlocks.kind === "generator" && n.unlocks.id === g.id) || !!g.requiresDeals, g.id).toBe(true);
    }
  });
});

describe("asteroid fields", () => {
  it("surveys finish on their own, also offline", () => {
    const s = startSurvey(newGame(0, 1000), field("beta"), 0, rules);
    expect(s.resources.ore.toNumber()).toBe(1000 - surveyCost(newGame(0, 1000), rules).amount);
    expect(s.fields.scouting?.id).toBe("beta");
    expect(setActiveField(s, rules, "beta")).toBe(s); // not yet scouted
    const later = catchUp(s, 10 * 60_000, 24 * HOUR, rules).state;
    expect(later.fields.scouted).toContain("beta");
    expect(later.fields.scouting).toBeNull();
    expect(setActiveField(later, rules, "beta").fields.active).toBe("beta");
  });

  it("only one survey at a time and only when affordable", () => {
    const s = startSurvey(newGame(0, 10_000), field("beta"), 0, rules);
    expect(startSurvey(s, field("gamma"), 0, rules)).toBe(s);
    const poor = newGame(0, 10);
    expect(startSurvey(poor, field("beta"), 0, rules)).toBe(poor);
  });
});

describe("story", () => {
  it("unlocks entries by progress and tracks unread", () => {
    let s = checkStory(newGame(0, 0, 1, null), rules.story, 5);
    expect(s.story.log.map((l) => l.id)).toEqual(["arrival"]);
    expect(unreadCount(s)).toBe(1);
    s = markStoryRead(s);
    expect(unreadCount(s)).toBe(0);
    expect(s.story.introSeen).toBe(true);
    s = checkStory({ ...s, generators: { miningDrone: 1 } }, rules.story, 6);
    expect(unreadCount(s)).toBe(1);
    expect(checkStory(s, rules.story, 7)).toBe(s);
  });

  it("every story entry has texts", async () => {
    const { de } = await import("../src/content/i18n/de");
    for (const e of rules.story) {
      expect(de).toHaveProperty(e.titleKey);
      expect(de).toHaveProperty(e.bodyKey);
    }
  });

  it("story triggers refer to existing generators", () => {
    for (const e of rules.story) if (e.trigger.kind === "owned") expect(gen(e.trigger.generator)).toBeDefined();
  });
});

describe("offline progress", () => {
  it("caps offline time and resets the reference point", () => {
    // A big cargo hold, so the limit does not cut the 24 h short.
    const { state, report } = catchUp({ ...withGens({ miningDrone: 1 }), structures: { cargoHold: 10 } }, 48 * HOUR, 24 * HOUR, rules);
    expect(report.elapsedMs).toBe(24 * HOUR);
    expect(report.oreGained.toNumber()).toBeCloseTo(24 * 3600);
    expect(state.lastTickAt).toBe(48 * HOUR);
  });

  it("gives nothing and loses nothing when the clock went backwards", () => {
    const s = { ...withGens({ miningDrone: 1 }, 7), lastTickAt: 10 * HOUR };
    const { state, report } = catchUp(s, 5 * HOUR, 24 * HOUR, rules);
    expect(report.elapsedMs).toBe(0);
    expect(state.resources.ore.eq(D(7))).toBe(true);
    expect(state.lastTickAt).toBe(5 * HOUR);
  });
});
