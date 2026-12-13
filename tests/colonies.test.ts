import { describe, expect, it } from "vitest";
import { D, buildOutpost as buildOutpostAnywhere, buildTradePost as buildTradePostAnywhere, canBuildOutpost as canBuildOutpostAnywhere, checkStory, deserialize, energyBalance, generateSystem, newGame, outpostCost, rates, serialize, step, type GameState, type PlanetRef } from "../src/core";
import { rules } from "../src/content/rules";

function rich(stations = 2): GameState {
  const s = newGame(0, 0, 1);
  const unlocked = rules.tech.map((n) => n.id);
  const list = Array.from({ length: stations }, (_, i) => ({ id: `s${i + 1}`, at: `planet:p-st${i}`, containers: [] }));
  return { ...s, resources: { ...s.resources, credits: D(1e9) }, stations: list, tech: { unlocked, probe: null } };
}
const planet = (kind: PlanetRef["kind"], index = 1): PlanetRef => ({ id: `p-${kind}`, kind, index });
/** The ship has to be at the planet; the tests dock it there first. */
const dock = (s: GameState, p: PlanetRef): GameState => ({ ...s, ship: { at: `planet:${p.id}`, travel: null } });
const buildOutpost = (s: GameState, r: typeof rules, p: PlanetRef) => buildOutpostAnywhere(dock(s, p), r, p);
const buildTradePost = (s: GameState, r: typeof rules, p: PlanetRef) => buildTradePostAnywhere(dock(s, p), r, p);
const canBuildOutpost = (s: GameState, r: typeof rules, p: PlanetRef) => canBuildOutpostAnywhere(dock(s, p), r, p);

describe("planetary outposts", () => {
  it("need the ship at the planet", () => {
    expect(canBuildOutpostAnywhere(rich(2), rules, planet("rocky"))).toBe(false);
  });

  it("need 2 space stations", () => {
    expect(canBuildOutpost(rich(1), rules, planet("rocky"))).toBe(false);
    expect(canBuildOutpost(rich(2), rules, planet("rocky"))).toBe(true);
  });

  it("farther planets cost more", () => {
    expect(outpostCost(rules, planet("rocky", 4), 0).gt(outpostCost(rules, planet("rocky", 0), 0))).toBe(true);
  });

  it("each planet type yields its own resource", () => {
    let s = rich();
    for (const k of ["lava", "rocky", "ocean", "ice", "gas"] as const) s = buildOutpost(s, rules, planet(k));
    const r = rates(s, rules);
    expect(r.metal).toBeGreaterThan(0);
    expect(r.ore).toBeGreaterThan(0);
    expect(r.credits).toBeGreaterThan(0);
    expect(r.crystals).toBeGreaterThan(0);
    expect(energyBalance(s, rules).supply).toBe(rules.colonies.kinds.gas.output.rate);
    const later = step(s, 10_000, rules);
    expect(later.resources.metal.toNumber()).toBeGreaterThan(0);
  });

  it("levels are capped", () => {
    let s = rich();
    for (let i = 0; i < 20; i++) s = buildOutpost(s, rules, planet("lava"));
    expect(s.planets["p-lava"]?.outpost).toBe(rules.colonies.outpostMaxLevel);
  });

  it("trade posts need an outpost and raise all credits", () => {
    let s = rich();
    expect(buildTradePost(s, rules, planet("ocean")).planets).toEqual(s.planets);
    s = buildOutpost(s, rules, planet("ocean"));
    const before = rates(s, rules).credits;
    s = buildTradePost(s, rules, planet("ocean"));
    expect(rates(s, rules).credits).toBeCloseTo(before * (1 + rules.colonies.tradePostBonus));
  });

  it("every generated planet type has an output", () => {
    for (let seed = 1; seed < 100; seed++) for (const p of generateSystem(seed).planets) expect(rules.colonies.kinds[p.kind]).toBeDefined();
  });

  it("story reacts to the first outpost and texts exist", async () => {
    const s = checkStory(buildOutpost(rich(), rules, planet("rocky")), rules.story, 1);
    expect(s.story.log.map((l) => l.id)).toContain("firstOutpost");
    const { de } = await import("../src/content/i18n/de");
    for (const k of Object.values(rules.colonies.kinds)) expect(de).toHaveProperty(k.descKey);
  });

  it("colonies survive a save round trip", () => {
    const s = buildTradePost(buildOutpost(rich(), rules, planet("ocean", 2)), rules, planet("ocean", 2));
    expect(deserialize(serialize(s, 1)).planets).toEqual(s.planets);
  });
});
