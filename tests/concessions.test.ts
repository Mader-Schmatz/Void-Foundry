import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { D, buyConcession, canBuyConcession, concessionCost, deserialize, jump, jumpTargets, newGame, productionMultiplier, serialize, type GameState } from "../src/core";
import { rules as base } from "../src/content/rules";

const rules = { ...base, achievements: [] };
const rich = (credits: number): GameState => {
  const s = newGame(0, 0, 4711, "alpha");
  return { ...s, resources: { ...s.resources, credits: D(credits) } };
};

describe("Aurex concessions (M14)", () => {
  it("cost grows by the factor per level and is taken from credits", () => {
    let s = rich(1e9);
    expect(concessionCost(s, rules).toNumber()).toBe(rules.concessions.base);
    s = buyConcession(s, rules);
    expect(s.concessions).toBe(1);
    expect(s.resources.credits.toNumber()).toBe(1e9 - rules.concessions.base);
    expect(concessionCost(s, rules).toNumber()).toBeCloseTo(rules.concessions.base * rules.concessions.growth, 3);
  });

  it("each level adds its share to production; without credits nothing happens", () => {
    const s = rich(1e9);
    const before = productionMultiplier(s, rules, false);
    const after = productionMultiplier(buyConcession(buyConcession(s, rules), rules), rules, false);
    expect(after / before).toBeCloseTo((1 + 2 * rules.concessions.perLevel) / 1, 5);
    const poor = rich(rules.concessions.base - 1);
    expect(canBuyConcession(poor, rules)).toBe(false);
    expect(buyConcession(poor, rules)).toBe(poor);
  });

  it("doubling the credits buys at most two more levels (no runaway)", () => {
    const levels = (credits: number) => {
      let s = rich(credits);
      while (canBuyConcession(s, rules)) s = buyConcession(s, rules);
      return s.concessions;
    };
    expect(levels(2e7) - levels(1e7)).toBeLessThanOrEqual(2);
    expect(levels(1e7)).toBeGreaterThanOrEqual(4);
  });

  it("ends with the jump, survives a save, and v37 saves start at 0", () => {
    let s = buyConcession(rich(1e9), rules);
    expect(deserialize(serialize(s, 1)).concessions).toBe(1);
    s = { ...s, gate: { segment: rules.gate.length, delivered: { metal: 0, crystals: 0, credits: 0 } } };
    expect(jump(s, rules, jumpTargets(s, rules)[0]!, "normal", 10).concessions).toBe(0);
    const old = deserialize(readFileSync(new URL("./fixtures/saves/v37.json", import.meta.url), "utf8"));
    expect(old.concessions).toBe(0);
  });
});

describe("leftover credits at the jump (M14)", () => {
  it("add stardust on a log scale: 10 M ≈ +10 %, capped, nothing without credits", async () => {
    const { leftoverBonus } = await import("../src/core");
    expect(leftoverBonus(rich(0), rules)).toBe(0);
    expect(leftoverBonus(rich(1e7), rules)).toBeGreaterThan(0.09);
    expect(leftoverBonus(rich(1e7), rules)).toBeLessThan(0.11);
    expect(leftoverBonus(rich(2e7), rules) - leftoverBonus(rich(1e7), rules)).toBeLessThan(0.04);
    expect(leftoverBonus(rich(1e30), rules)).toBe(rules.prestige.leftover.max);
  });
});

describe("late-game corridor (M14)", () => {
  it("after 6 h the bot always has something to spend credits on and keeps at most about one concession unbought", async () => {
    const { runBot } = await import("./helpers/bot");
    for (const seed of [1, 2]) {
      const s = runBot(base, { seed, minutes: 360, actEvery: 60 }).state;
      expect(s.concessions, `seed ${seed}`).toBeGreaterThanOrEqual(4);
      expect(s.resources.credits.toNumber(), `seed ${seed}`).toBeLessThan(concessionCost(s, base).toNumber() + 500_000);
    }
  }, 300_000);
});
