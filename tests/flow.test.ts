import { describe, expect, it } from "vitest";
import { rates, step, travelFuel, type GameState } from "../src/core";
import { rules } from "../src/content/rules";
import { runBot } from "./helpers/bot";

const SEEDS = [12345, 7, 99];
const runs = SEEDS.map((seed) => {
  const samples: { minute: number; state: GameState }[] = [];
  const r = runBot(rules, { seed, minutes: 240, actEvery: 60, onRound: (s, minute) => (minute % 30 === 0 ? samples.push({ minute, state: s }) : 0) });
  return { seed, r, samples };
});

/** Plays the game with a greedy test player (acting every minute) and checks the pacing stays in its corridors. */
describe("game flow (corridors)", () => {
  it("never stuck; the first steps come quickly", () => {
    for (const { seed, r } of runs) {
      expect(r.stuck, `seed ${seed}`).toBe(false);
      expect(r.events["gen:miningDrone"], `seed ${seed}`).toBeLessThan(6);
      expect(r.events["gen:refinery"], `seed ${seed}`).toBeLessThan(15);
      expect(r.events["station:1"], `seed ${seed}`).toBeLessThan(25);
      // The first node that costs crystals (outer field needed) within the first hour.
      expect(r.events["tech:stationBuild1"] ?? Infinity, `seed ${seed}`).toBeLessThan(60);
      // Never long without anything to do (the longest wait is after the gate, until the jump comes in M8 step 3).
      expect(r.longestIdle.minutes, `seed ${seed}`).toBeLessThanOrEqual(40);
    }
  }, 120_000);

  it("the jump gate is finished after 2-4 hours (CLAUDE.md: first prestige after 2-4 h); the rest of the tree fits too", () => {
    for (const { seed, r } of runs) {
      const gate = r.events[`gate:${rules.gate.length}`] ?? Infinity;
      expect(gate, `seed ${seed}`).toBeGreaterThanOrEqual(120);
      expect(gate, `seed ${seed}`).toBeLessThanOrEqual(240);
      const last = Math.max(...rules.tech.map((n) => r.events[`tech:${n.id}`] ?? Infinity));
      expect(last, `seed ${seed}`).toBeLessThanOrEqual(240);
      expect(r.state.goals.done.length, `seed ${seed}`).toBe(rules.goals.length);
    }
  });

  it("fuel grows slower than income (A4)", () => {
    for (const { seed, samples } of runs) {
      const a = samples.find((x) => x.minute === 30)!.state;
      const b = samples.find((x) => x.minute === 180)!.state;
      const income = (s: GameState) => rates(s, rules).mined.ore + rates(s, rules).away.reduce((sum, x) => sum + x.ore, 0);
      const fuelGrowth = travelFuel(b, rules, 1000) / travelFuel(a, rules, 1000);
      expect(fuelGrowth, `seed ${seed}`).toBeLessThan(income(b) / income(a));
    }
  });

  it("offline time is simulated the same in one piece or in small steps; nothing pauses (C3)", () => {
    const s = runs[0]!.samples.find((x) => x.minute === 120)!.state;
    const whole = step(s, 8 * 3_600_000, rules);
    let pieces = s;
    for (let i = 0; i < 8 * 60; i++) pieces = step(pieces, 60_000, rules);
    const value = (x: GameState) => x.resources.credits.toNumber() + x.resources.metal.toNumber() * 5 + x.resources.ore.toNumber();
    expect(value(whole) / value(pieces)).toBeGreaterThan(0.99);
    expect(value(whole) / value(pieces)).toBeLessThan(1.01);
    // Eight hours away pay: overflow goes to export instead of stopping.
    expect(whole.stats.exported.gt(s.stats.exported)).toBe(true);
    expect(value(whole)).toBeGreaterThan(value(s));
  });
});
