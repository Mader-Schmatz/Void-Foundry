import { describe, expect, it } from "vitest";
import { beltRotation, generateSystem, INNER_PERIOD_MIN, onBelt, OUTER_PERIOD_MIN, sunDistance } from "../src/core";

describe("orbits", () => {
  const sys = generateSystem(42);

  it("inner planet takes about 6 hours, the outermost orbit about 24", () => {
    expect(sys.planets[0]!.periodMin).toBeCloseTo(INNER_PERIOD_MIN, 5);
    const outer = Math.max(...sys.planets.map((p) => p.periodMin), sys.belt.periodMin);
    expect(outer).toBeLessThanOrEqual(OUTER_PERIOD_MIN + 1e-6);
    const last = sys.planets[sys.planets.length - 1]!;
    if (last.orbitRadius >= sys.belt.outer) expect(last.periodMin).toBeCloseTo(OUTER_PERIOD_MIN, 5);
    // Outer is always slower.
    for (let i = 1; i < sys.planets.length; i++) expect(sys.planets[i]!.periodMin).toBeGreaterThan(sys.planets[i - 1]!.periodMin);
  });

  it("belt positions come from the clock and keep their distance to the star", () => {
    const t = 1_800_000_000_000;
    const a = onBelt(sys, sys.start, t);
    const b = onBelt(sys, sys.start, t + 3_600_000);
    expect(sunDistance(a)).toBeCloseTo(sunDistance(sys.start), 6);
    expect(sunDistance(b)).toBeCloseTo(sunDistance(sys.start), 6);
    // One hour of belt rotation, computed directly, matches.
    const turned = beltRotation(sys, t + 3_600_000) - beltRotation(sys, t);
    expect(b.x).toBeCloseTo(a.x * Math.cos(turned) - a.y * Math.sin(turned), 6);
    expect(b.y).toBeCloseTo(a.x * Math.sin(turned) + a.y * Math.cos(turned), 6);
    // Same input, same output: offline and online agree.
    expect(onBelt(sys, sys.start, t)).toEqual(a);
  });
});
