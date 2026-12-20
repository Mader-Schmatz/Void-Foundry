import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { D, deserialize, fulfilContract, lifetimeTotals, newGame, productionMultiplier, runValue, serialize, stardustBonus, stardustFor, step } from "../src/core";
import { rules } from "../src/content/rules";

describe("stardust formula (prestige.ts)", () => {
  it("25 for nothing, grows with the square root, never shrinks", () => {
    expect(stardustFor(0, rules)).toBe(25);
    expect(stardustFor(-5, rules)).toBe(25);
    let last = 0;
    for (const v of [0, 1e4, 1e5, 1e6, 5e6, 1e7, 1e9]) {
      expect(stardustFor(v, rules)).toBeGreaterThanOrEqual(last);
      last = stardustFor(v, rules);
    }
    // Four times the value, twice the extra.
    const extra = (v: number) => stardustFor(v, rules) - 25;
    expect(extra(4 * 2.5e6)).toBeCloseTo(2 * extra(2.5e6), -1);
    // A first gate after ~3.5 h (run value ~5-6 million) gives about 95-100.
    expect(stardustFor(5.5e6, rules)).toBeGreaterThanOrEqual(90);
    expect(stardustFor(5.5e6, rules)).toBeLessThanOrEqual(105);
  });

  it("the bonus is additive and follows all stardust ever earned, not the balance", () => {
    const s = newGame(0, 0, 1, "alpha");
    expect(stardustBonus(s, rules)).toBe(1);
    const rich = { ...s, meta: { ...s.meta, stardust: 0, stardustTotal: 100 } };
    expect(stardustBonus(rich, rules)).toBeCloseTo(2);
    expect(productionMultiplier(rich, rules) / productionMultiplier(s, rules)).toBeCloseTo(2);
  });

  it("run value counts earned credits, metal x 5 and crystals x 60", () => {
    const s = newGame(0, 0, 1, "alpha");
    const x = { ...s, stats: { ...s.stats, earnedCredits: D(1000), producedMetal: D(100), minedCrystals: D(10) } };
    expect(runValue(x, rules)).toBe(1000 + 500 + 600);
  });
});

describe("counters (R11 base)", () => {
  it("steps count play time, mined crystals and credits earned; actions count their credits", () => {
    const s = deserialize(readFileSync(new URL("./fixtures/saves/v22.json", import.meta.url), "utf8"));
    const later = step(s, 3_600_000, rules);
    expect(later.stats.playMs - s.stats.playMs).toBe(3_600_000);
    expect(later.stats.earnedCredits.sub(s.stats.earnedCredits).toNumber()).toBeCloseTo(later.resources.credits.sub(s.resources.credits).toNumber(), 3);
    const c = { id: 99, from: "trader" as const, resource: "ore" as const, amount: 1, reward: { resource: "credits" as const, amount: 500 }, expiresAt: Infinity };
    const withC = { ...later, station: { ...later.station, accepted: [c] } };
    expect(fulfilContract(withC, 99).stats.earnedCredits.sub(later.stats.earnedCredits).toNumber()).toBe(500);
    expect(lifetimeTotals(later).playMs).toBe(later.stats.playMs);
  });

  it("old saves start with what they can prove: export plus credits held", () => {
    const raw = JSON.parse(readFileSync(new URL("./fixtures/saves/v22.json", import.meta.url), "utf8")) as { resources: { credits: string }; stats: { exported: string } };
    const s = deserialize(JSON.stringify(raw));
    expect(s.stats.earnedCredits.toNumber()).toBeCloseTo(Number(raw.stats.exported) + Number(raw.resources.credits), 3);
    expect(s.meta.stardust).toBe(0);
    expect(deserialize(serialize(s, s.lastTickAt))).toEqual(s);
  });
});
