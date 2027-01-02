import { describe, expect, it } from "vitest";
import { D, buildStructure, buyUpgrade, catchUp, meetsRequirement, newGame, offlineCapMs, productionMultiplier, rates, step, type GameState } from "../src/core";
import { rules } from "../src/content/rules";

const st = (id: string) => rules.structures.find((s) => s.id === id)!;
const up = (id: string) => rules.upgrades.find((u) => u.id === id)!;
const HOUR = 3_600_000;

function rich(extra: Partial<GameState> = {}): GameState {
  const s = newGame(0, 0, 1);
  return {
    ...s,
    resources: { ...s.resources, metal: D(1e6), credits: D(1e6) },
    stats: { ...s.stats, producedMetal: D(1e6) },
    ...extra,
  };
}

describe("stations", () => {
  it("every space station raises all production by 15 %", async () => {
    const { buildStation } = await import("../src/core");
    const s = { ...rich(), tech: { unlocked: rules.tech.map((n) => n.id), probe: null } };
    expect(productionMultiplier(s, rules)).toBeCloseTo(1);
    const one = buildStation(s, rules);
    expect(one.stations).toHaveLength(1);
    expect(productionMultiplier(one, rules)).toBeCloseTo(1.15);
  });

  it("levels are capped", () => {
    let s: GameState = { ...rich(), tech: { unlocked: rules.tech.map((n) => n.id), probe: null } };
    for (let i = 0; i < 10; i++) s = buildStructure(s, st("solarRing"), rules);
    expect(s.structures.solarRing).toBe(st("solarRing").maxLevel);
  });

  it("the trade station sells metal for credits, never more than there is; the price depends on its place", () => {
    const base = newGame(0, 0, 1);
    const s: GameState = { ...base, resources: { ...base.resources, metal: D(10) }, structures: { tradeMetal: 4 }, trade: { at: "field:alpha" } };
    const after = step(s, 100_000, rules);
    // 4 levels x 0.5/s = 2/s for 100 s would be 200, but only 10 are in stock. Alpha is inner: metal x0.8.
    expect(after.resources.metal.toNumber()).toBeCloseTo(0);
    // Plus docking fees of the visitors (6 per hour and level, 50 credits each at the default fee).
    expect(after.resources.credits.toNumber()).toBeCloseTo(10 * 4 * 0.8 + (100 / 3600) * 6 * 4 * 50);
  });

  it("a refinery chain feeds trade offline", () => {
    const s: GameState = { ...newGame(0, 0, 1), generators: { miningDrone: 6, solarArray: 1, refinery: 1 }, structures: { tradeMetal: 1 }, trade: { at: "field:alpha" } };
    const { state } = catchUp(s, HOUR, 24 * HOUR, rules);
    // 1 metal/s produced, 0.5/s sold at 4 x 0.8; plus one hour of visitors: 6 x 50 fees and 6 x 40 for repairs.
    // Ore beyond the hold is exported on top.
    expect(state.resources.credits.sub(state.stats.exported).toNumber()).toBeCloseTo(3600 * 0.5 * 3.2 + 6 * 50 + 6 * 40, -2);
    expect(rates(state, rules).trade[0]?.rate).toBe(0.5);
  });

  it("every station is reachable", () => {
    const s = rich({ structures: { tradeMetal: 10 } });
    for (const def of rules.structures) expect(meetsRequirement(s, def.requires)).toBe(true);
  });
});

describe("licences", () => {
  it("multiply production and can only be bought once", () => {
    let s = rich({ structures: { tradeMetal: 1 }, generators: { miningDrone: 10 } });
    const before = rates(s, rules).ore;
    s = buyUpgrade(s, up("droneFirmware"));
    expect(rates(s, rules).ore).toBeCloseTo(before * 1.5);
    expect(buyUpgrade(s, up("droneFirmware"))).toBe(s);
  });

  it("the relay extends the offline cap", () => {
    const s = rich({ structures: { tradeMetal: 2 } });
    expect(offlineCapMs(buyUpgrade(s, up("longRangeRelay")), rules, 24 * HOUR)).toBe(36 * HOUR);
  });

  it("every licence has texts", async () => {
    const { de } = await import("../src/content/i18n/de");
    for (const u of rules.upgrades) {
      expect(de).toHaveProperty(u.nameKey);
      expect(de).toHaveProperty(u.descKey);
    }
    for (const s of rules.structures) {
      expect(de).toHaveProperty(s.nameKey);
      expect(de).toHaveProperty(s.descKey);
    }
  });
});
