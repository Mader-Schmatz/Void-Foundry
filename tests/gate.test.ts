import { describe, expect, it } from "vitest";
import { ACCESS_LOCATION, D, canDeliverGate, deliverGate, gateComplete, gateMissing, gateProgress, newGame, type GameState } from "../src/core";
import { rules } from "../src/content/rules";

const at = (s: GameState, loc: string): GameState => ({ ...s, ship: { at: loc, travel: null } });
const withGate = (res: Partial<Record<"metal" | "crystals" | "credits", number>>): GameState => {
  const s = newGame(0, 0, 1, "alpha");
  return at({ ...s, tech: { unlocked: rules.tech.map((n) => n.id), probe: null }, resources: { ...s.resources, metal: D(res.metal ?? 0), crystals: D(res.crystals ?? 0), credits: D(res.credits ?? 0) } }, ACCESS_LOCATION);
};

describe("jump gate", () => {
  it("needs the blueprint and the ship at the access point", () => {
    const s = withGate({ metal: 1000, credits: 1000 });
    expect(canDeliverGate(s, rules)).toBe(true);
    expect(canDeliverGate(at(s, "field:alpha"), rules)).toBe(false);
    expect(canDeliverGate({ ...s, tech: { unlocked: [], probe: null } }, rules)).toBe(false);
  });

  it("takes partial amounts, fills segments in order and never loses anything", () => {
    let s = withGate({ metal: 15_000, credits: 10_000, crystals: 50 });
    s = deliverGate(s, rules);
    expect(s.gate.segment).toBe(0);
    expect(s.gate.delivered).toEqual({ metal: 15_000, crystals: 0, credits: 10_000 });
    expect(s.resources.metal.toNumber()).toBe(0);
    expect(s.resources.crystals.toNumber()).toBe(50); // the foundation needs no crystals: they stay in the hold
    // Rich enough for two segments and a bit: moves on by itself, the rest stays.
    s = { ...s, resources: { ...s.resources, metal: D(100_000), credits: D(100_000), crystals: D(150) } };
    s = deliverGate(s, rules);
    expect(s.gate.segment).toBe(2);
    expect(s.gate.delivered.metal).toBe(100_000 - 5_000 - 40_000);
    expect(s.resources.metal.toNumber()).toBe(0);
    expect(s.resources.crystals.toNumber()).toBe(50);
    expect(gateMissing(s, rules).metal).toBe(60_000 - 55_000);
    expect(gateProgress(s, rules)).toBeGreaterThan(0.2);
  });

  it("is complete after all five segments; then nothing more is taken", () => {
    const need = rules.gate.reduce((a, g) => ({ metal: a.metal + g.need.metal, crystals: a.crystals + g.need.crystals, credits: a.credits + g.need.credits }), { metal: 0, crystals: 0, credits: 0 });
    expect(need).toEqual({ metal: 250_000, crystals: 500, credits: 400_000 });
    let s = withGate({ metal: need.metal + 7, crystals: need.crystals, credits: need.credits });
    s = deliverGate(s, rules);
    expect(gateComplete(s, rules)).toBe(true);
    expect(gateProgress(s, rules)).toBe(1);
    expect(s.resources.metal.toNumber()).toBe(7);
    expect(canDeliverGate(s, rules)).toBe(false);
    expect(deliverGate(s, rules)).toBe(s);
  });
});
