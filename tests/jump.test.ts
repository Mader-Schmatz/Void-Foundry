import { describe, expect, it } from "vitest";
import { ACCESS_LOCATION, D, deliverGate, deserialize, jump, jumpTargets, newGame, runValue, serialize, stardustFor, step, systemEffects, rates, type GameState } from "../src/core";
import { rules } from "../src/content/rules";

/** A finished system: gate complete, some history, a module installed, a probe under way. */
function finished(): GameState {
  const s = newGame(0, 0, 4242, "alpha");
  let x: GameState = {
    ...s,
    ship: { at: ACCESS_LOCATION, travel: null },
    tech: { unlocked: rules.tech.map((n) => n.id), probe: null },
    resources: { ...s.resources, metal: D(300_000), crystals: D(600), credits: D(500_000) },
    stats: { ...s.stats, earnedCredits: D(2e6), producedMetal: D(5e5), minedCrystals: D(2000), playMs: 3 * 3_600_000 },
    vessel: { ...s.vessel, modules: [{ id: 1, category: "mining", rarity: "rare" }] },
    claude: { ...s.claude, totals: { ...s.claude.totals, sessions: 7 } },
    settings: { ...s.settings, maxFps: 144 },
  };
  x = deliverGate(x, rules);
  return x;
}

describe("jump (R3, C5, C10, R20)", () => {
  it("only through a finished gate", () => {
    const s = newGame(0, 0, 1, "alpha");
    const tg = jumpTargets(s, rules)[0]!;
    expect(jump(s, rules, tg, "normal", 0)).toBe(s);
  });

  it("targets are reproducible, distinct and the first jump offers the calm system", () => {
    const s = finished();
    const a = jumpTargets(s, rules);
    expect(jumpTargets(s, rules)).toEqual(a);
    expect(a).toHaveLength(3);
    expect(new Set(a.map((x) => x.modifier)).size).toBe(3);
    expect(a[0]!.modifier).toBe("calm");
    const later = { ...s, meta: { ...s.meta, jumps: 1 } };
    expect(jumpTargets(later, rules)).not.toEqual(a);
  });

  it("keeps stardust, history, modules, Claude data and settings; everything else starts anew", () => {
    const s = finished();
    const tg = jumpTargets(s, rules)[1]!;
    const value = runValue(s, rules);
    const j = jump(s, rules, tg, "hard", 1000);
    const sd = stardustFor(value, rules);
    expect(j.meta.stardust).toBe(sd);
    expect(j.meta.stardustTotal).toBe(sd);
    expect(j.meta.jumps).toBe(1);
    expect(j.meta.systems).toEqual([{ seed: s.systemSeed, value, stardust: sd, at: 1000 }]);
    expect(j.meta.lifetime.playMs).toBe(3 * 3_600_000);
    expect(j.meta.lifetime.credits.toNumber()).toBe(2e6);
    expect(j.systemSeed).toBe(tg.seed);
    expect(j.modifier).toBe(tg.modifier);
    expect(j.difficulty).toBe("hard");
    expect(j.vessel.modules).toEqual(s.vessel.modules);
    expect(j.claude).toBe(s.claude);
    expect(j.settings.maxFps).toBe(144);
    expect(j.tech.unlocked).toEqual([]);
    expect(j.stations).toEqual([]);
    expect(j.gate.segment).toBe(0);
    expect(j.resources.credits.toNumber()).toBe(0);
    expect(j.stats.earnedCredits.toNumber()).toBe(0);
    expect(j.ship.at).toBe(ACCESS_LOCATION);
    // The new system runs and saves.
    expect(deserialize(serialize(j, 1000))).toEqual(j);
    expect(() => step(j, 60_000, rules)).not.toThrow();
  });

  it("modifiers change what they say", () => {
    const s = newGame(0, 0, 1, "alpha");
    const pale = { ...s, modifier: "paleStar" };
    expect(systemEffects(pale, rules).solar).toBe(0.7);
    expect(systemEffects(s, rules)).toEqual({ solar: 1, ore: 1, crystals: 1, travel: 1, visitors: 1, market: 1 });
    const withSolar = { ...s, generators: { solarArray: 2 } };
    expect(rates({ ...withSolar, modifier: "paleStar" }, rules).energy.supply).toBeCloseTo(rates(withSolar, rules).energy.supply * 0.7);
  });
});
