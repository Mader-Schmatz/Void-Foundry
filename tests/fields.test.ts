import { describe, expect, it } from "vitest";
import { canSurvey, catchUp, deserialize, fieldOreMultiplier, newGame, startSurvey, surveyCost, targetYield, yieldFactor } from "../src/core";
import { D } from "../src/core/decimal";
import { rules } from "../src/content/rules";
import { readFileSync } from "node:fs";

const field = (id: string) => rules.fields.find((f) => f.id === id)!;

describe("fields (B2)", () => {
  it("every field costs the same; each known field makes the next survey four times dearer", () => {
    let s = { ...newGame(0, 0, 3, null), resources: { ...newGame(0, 0, 3, null).resources, ore: D(1e6) } };
    const costs: number[] = [];
    for (const id of ["beta", "alpha", "gamma", "delta"]) {
      const c = surveyCost(s, rules);
      costs.push(c.amount);
      expect(c.resource).toBe("ore");
      for (const f of rules.fields) if (!f.danger && !s.fields.scouted.includes(f.id)) expect(canSurvey(s, f, rules)).toBe(true);
      s = catchUp(startSurvey(s, field(id), s.lastTickAt, rules), s.lastTickAt + 3_600_000, 86_400_000, rules).state;
      expect(s.fields.scouted).toContain(id);
    }
    expect(costs).toEqual([20, 80, 320, 1280]);
  });

  it("the yield factor is seeded, stays in 70-140 % and clusters in the middle", () => {
    expect(yieldFactor(42, "alpha", rules)).toBe(yieldFactor(42, "alpha", rules));
    const all: number[] = [];
    for (let seed = 0; seed < 2000; seed++) for (const f of rules.fields) all.push(yieldFactor(seed, f.id, rules));
    expect(Math.min(...all)).toBeGreaterThanOrEqual(0.7);
    expect(Math.max(...all)).toBeLessThanOrEqual(1.4);
    const mean = all.reduce((a, b) => a + b, 0) / all.length;
    expect(mean).toBeGreaterThan(1.0);
    expect(mean).toBeLessThan(1.1);
    const middle = all.filter((x) => x >= 0.875 && x <= 1.225).length / all.length;
    expect(middle).toBeGreaterThan(0.6); // two draws: 75 % expected in the middle half, a single draw gives 50 %
    // Different worlds give different fields.
    expect(new Set([1, 2, 3, 4, 5].map((seed) => yieldFactor(seed, "beta", rules))).size).toBeGreaterThan(1);
  });

  it("drones mine with base x factor; old worlds keep their fixed yields", () => {
    const s = { ...newGame(0, 0, 99, "alpha") };
    expect(fieldOreMultiplier(s, rules, field("alpha"))).toBeCloseTo(1.6 * yieldFactor(99, "alpha", rules), 2);
    expect(targetYield(s, rules, "field:alpha")?.ore).toBeCloseTo(fieldOreMultiplier(s, rules, field("alpha")), 6);
    const old = deserialize(readFileSync(new URL("./fixtures/saves/v17.json", import.meta.url), "utf8"));
    expect(fieldOreMultiplier(old, rules, field("alpha"))).toBe(1);
    expect(fieldOreMultiplier(old, rules, field("beta"))).toBe(1.6);
    expect(fieldOreMultiplier(old, rules, field("delta"))).toBe(2.4);
  });
});
