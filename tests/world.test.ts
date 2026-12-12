import { describe, expect, it } from "vitest";
import { D, deserialize, launchProbe, newGame, parseSeedInput, rates, serialize, techCost, generateSystem } from "../src/core";
import { rules } from "../src/content/rules";

describe("world settings", () => {
  it("seeds: numbers are used as is, words are hashed, empty is none", () => {
    expect(parseSeedInput(" 1234 ")).toBe(1234);
    expect(parseSeedInput("4294967295")).toBe(4294967295);
    expect(parseSeedInput("Nebula")).toBe(parseSeedInput("Nebula"));
    expect(parseSeedInput("Nebula")).not.toBe(parseSeedInput("nebula"));
    expect(parseSeedInput("99999999999")).toBeGreaterThanOrEqual(0);
    expect(parseSeedInput("   ")).toBeNull();
  });

  it("the same seed gives the same system", () => {
    const seed = parseSeedInput("Nebula")!;
    expect(generateSystem(seed)).toEqual(generateSystem(seed));
  });

  it("difficulty changes production and probe costs", () => {
    const base = { ...newGame(0, 0, 1), generators: { miningDrone: 10 } };
    const easy = rates({ ...base, difficulty: "easy" }, rules).ore;
    const normal = rates(base, rules).ore;
    const hard = rates({ ...base, difficulty: "hard" }, rules).ore;
    expect(easy).toBeGreaterThan(normal);
    expect(hard).toBeLessThan(normal);
    const node = rules.tech[0]!;
    expect(techCost({ ...base, difficulty: "hard" }, rules, node)).toBeGreaterThan(techCost(base, rules, node));
  });

  it("every difficulty can afford the first probe at the start", () => {
    for (const d of ["easy", "normal", "hard"] as const) {
      const s = newGame(0, rules.difficulty[d].startingOre, 1, "alpha", d);
      expect(launchProbe(s, rules, rules.tech[0]!, 0).tech.probe).not.toBeNull();
    }
  });

  it("difficulty and texture quality survive a save; old saves become normal", () => {
    const s = { ...newGame(0, 0, 1, "alpha", "hard"), resources: { ...newGame(0, 0).resources, ore: D(5) } };
    const back = deserialize(serialize(s, 1));
    expect(back.difficulty).toBe("hard");
    expect(back.settings.textureQuality).toBe("medium");
    const old = JSON.parse(serialize(s, 1)) as Record<string, unknown>;
    delete old.difficulty;
    old.version = 9;
    expect(deserialize(JSON.stringify(old)).difficulty).toBe("normal");
  });
});
