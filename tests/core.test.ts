import { describe, expect, it } from "vitest";
import { buyGenerator, catchUp, clampElapsed, generatorCost, newGame, ratePerSecond, step } from "../src/core";
import { generators } from "../src/content/generators";

const drone = generators[0]!;
const HOUR = 3_600_000;

describe("time", () => {
  it("clamps negative and oversized spans", () => {
    expect(clampElapsed(1000, 500, HOUR)).toBe(0);
    expect(clampElapsed(0, 5 * HOUR, HOUR)).toBe(HOUR);
    expect(clampElapsed(0, 1500, HOUR)).toBe(1500);
    expect(clampElapsed(0, Number.NaN, HOUR)).toBe(0);
  });
});

describe("step", () => {
  it("produces linearly from owned generators", () => {
    const s = { ...newGame(0, 0), generators: { [drone.id]: 2 } };
    const next = step(s, 10_000, generators);
    expect(next.resources.ore.toNumber()).toBeCloseTo(2 * drone.baseRate * 10);
    expect(next.lastTickAt).toBe(10_000);
  });

  it("gives the same result for one big step and many small steps", () => {
    const s = { ...newGame(0, 0), generators: { [drone.id]: 3 } };
    let small = s;
    for (let i = 0; i < 100; i++) small = step(small, 100, generators);
    const big = step(s, 10_000, generators);
    expect(small.resources.ore.toNumber()).toBeCloseTo(big.resources.ore.toNumber(), 6);
  });

  it("ignores negative dt", () => {
    const s = newGame(0, 5);
    expect(step(s, -1000, generators)).toBe(s);
  });
});

describe("buying", () => {
  it("costs grow exponentially", () => {
    expect(generatorCost(drone, 0).toNumber()).toBe(drone.baseCost);
    expect(generatorCost(drone, 2).toNumber()).toBeCloseTo(drone.baseCost * drone.costGrowth ** 2);
  });

  it("buys when affordable and refuses otherwise", () => {
    const rich = buyGenerator(newGame(0, drone.baseCost), drone);
    expect(rich.generators[drone.id]).toBe(1);
    expect(rich.resources.ore.toNumber()).toBe(0);
    const poor = newGame(0, drone.baseCost - 1);
    expect(buyGenerator(poor, drone)).toBe(poor);
  });

  it("adds production after buying", () => {
    const s = buyGenerator(newGame(0, 100), drone);
    expect(ratePerSecond(s, generators, "ore").toNumber()).toBe(drone.baseRate);
  });
});

describe("offline progress", () => {
  it("caps offline time and resets the reference point", () => {
    const s = { ...newGame(0, 0), generators: { [drone.id]: 1 } };
    const { state, report } = catchUp(s, 48 * HOUR, 24 * HOUR, generators);
    expect(report.elapsedMs).toBe(24 * HOUR);
    expect(report.oreGained.toNumber()).toBeCloseTo(24 * 3600 * drone.baseRate);
    expect(state.lastTickAt).toBe(48 * HOUR);
  });

  it("gives nothing and loses nothing when the clock went backwards", () => {
    const s = { ...newGame(10 * HOUR, 7), generators: { [drone.id]: 1 } };
    const { state, report } = catchUp(s, 5 * HOUR, 24 * HOUR, generators);
    expect(report.elapsedMs).toBe(0);
    expect(state.resources.ore.toNumber()).toBe(7);
    expect(state.lastTickAt).toBe(5 * HOUR);
  });
});
