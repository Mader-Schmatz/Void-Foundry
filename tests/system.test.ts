import { describe, expect, it } from "vitest";
import { createRng, generateSystem, planetPosition } from "../src/core";

describe("rng", () => {
  it("is deterministic per seed", () => {
    const a = createRng(42);
    const b = createRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(createRng(43)()).not.toBe(createRng(42)());
  });
});

describe("solar system generator", () => {
  const seeds = Array.from({ length: 200 }, (_, i) => i * 7919 + 1);

  it("builds the same system for the same seed", () => {
    expect(generateSystem(1234)).toEqual(generateSystem(1234));
  });

  it("always has 5-7 planets on strictly increasing orbits that clear each other", () => {
    for (const seed of seeds) {
      const s = generateSystem(seed);
      expect(s.planets.length).toBeGreaterThanOrEqual(5);
      expect(s.planets.length).toBeLessThanOrEqual(7);
      expect(s.planets[0]!.orbitRadius - s.planets[0]!.radius).toBeGreaterThan(s.star.radius * 1.5);
      for (let i = 1; i < s.planets.length; i++) {
        const prev = s.planets[i - 1]!;
        const cur = s.planets[i]!;
        expect(cur.orbitRadius - cur.radius).toBeGreaterThan(prev.orbitRadius + prev.radius + 40);
      }
    }
  });

  it("keeps the asteroid belt clear of planet orbits", () => {
    for (const seed of seeds) {
      const s = generateSystem(seed);
      for (const p of s.planets) {
        const clear = p.orbitRadius + p.radius < s.belt.inner || p.orbitRadius - p.radius > s.belt.outer;
        expect(clear).toBe(true);
      }
    }
  });

  it("starts the ship between two planets, just inside the belt", () => {
    for (const seed of seeds) {
      const s = generateSystem(seed);
      const d = Math.hypot(s.start.x, s.start.y);
      expect(d).toBeLessThan(s.belt.inner);
      const inner = s.planets.filter((p) => p.orbitRadius < s.belt.inner);
      expect(inner.length).toBeGreaterThan(0);
      expect(d).toBeGreaterThan(Math.max(...inner.map((p) => p.orbitRadius)));
    }
  });

  it("puts gas giants only outside the belt", () => {
    for (const seed of seeds) {
      const s = generateSystem(seed);
      for (const p of s.planets) if (p.kind === "gas") expect(p.orbitRadius).toBeGreaterThan(s.belt.outer);
    }
  });

  it("moves planets slowly and outer planets slower", () => {
    const s = generateSystem(99);
    const p = s.planets[0]!;
    const a = planetPosition(p, 0);
    const b = planetPosition(p, 1000);
    // Less than 1 % of the orbit per second.
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(p.orbitRadius * 2 * Math.PI * 0.01);
    expect(s.planets[s.planets.length - 1]!.periodMin).toBeGreaterThan(p.periodMin);
  });
});
