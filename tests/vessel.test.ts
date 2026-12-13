import { describe, expect, it } from "vitest";
import {
  D, buyModule, canSurvey, canTravel, defense, dismissTrader, installModule, maxHull, miningBonus, moduleSlots, newGame, rates, removeModule, stationOffers, step,
  stepTrader, targetYield, type GameState, type ShipModule,
} from "../src/core";
import { rules } from "../src/content/rules";

const rich = (): GameState => {
  const s = newGame(0, 0, 1);
  return { ...s, resources: { ...s.resources, ore: D(1e9), metal: D(1e9), credits: D(1e9) } };
};
const withModules = (s: GameState, mods: Omit<ShipModule, "id">[]): GameState => ({ ...s, vessel: { ...s.vessel, modules: mods.map((m, i) => ({ ...m, id: 100 + i })) } });

describe("ship configuration", () => {
  it("3 module slots, +1 per ship expansion, at most 6", () => {
    const s = rich();
    expect(moduleSlots(s, rules)).toBe(3);
    expect(moduleSlots({ ...s, structures: { segment: 3 } }, rules)).toBe(6);
  });

  it("bonuses of a category add up and are capped", () => {
    const s = rich();
    expect(maxHull(withModules(s, [{ category: "hull", rarity: "rare" }, { category: "hull", rarity: "epic" }]), rules)).toBe(800);
    expect(defense(withModules(s, [{ category: "defense", rarity: "common" }]), rules)).toBe(15);
    const many = Array.from({ length: 6 }, () => ({ category: "mining" as const, rarity: "epic" as const }));
    expect(miningBonus(withModules(s, many), rules)).toBeCloseTo(1.25);
    expect(miningBonus(withModules(s, [{ category: "mining", rarity: "common" }]), rules)).toBeCloseTo(1.015);
  });

  it("modules are bought into the cargo, installed and removed for free", () => {
    let s = rich();
    const [offer] = stationOffers(s, rules, "tradeMetal", 0);
    s = buyModule(s, offer!);
    expect(s.vessel.cargo).toHaveLength(1);
    expect(buyModule(s, offer!)).toBe(s); // once only
    const id = s.vessel.cargo[0]!.id;
    s = installModule(s, rules, id);
    expect(s.vessel.modules.map((m) => m.id)).toEqual([id]);
    s = removeModule(s, id);
    expect(s.vessel.cargo.map((m) => m.id)).toEqual([id]);
  });

  it("a travelling trader arrives on schedule, also offline, and waits", () => {
    let s = step(rich(), 1000, rules);
    expect(s.vessel.trader).toBeNull();
    s = step(s, 46 * 60_000, rules);
    expect(s.vessel.trader?.offers).toHaveLength(3);
    // Days later it is still there, with the same offers.
    const later = step(s, 3 * 24 * 3_600_000, rules);
    expect(later.vessel.trader).toEqual(s.vessel.trader);
    const gone = dismissTrader(later, rules, later.lastTickAt);
    expect(gone.vessel.trader).toBeNull();
    expect(stepTrader(gone, rules, later.lastTickAt + 60_000).vessel.trader).toBeNull();
  });
});

describe("dangerous field", () => {
  const eps = rules.fields.find((f) => f.id === "epsilon")!;
  it("needs defence to scout and fly there", () => {
    const s = { ...rich(), fields: { scouted: ["alpha", "epsilon"], active: "alpha", scouting: null } };
    expect(canSurvey({ ...s, fields: { ...s.fields, scouted: ["alpha"] } }, eps, rules)).toBe(false);
    expect(canTravel(s, "field:epsilon", rules)).toBe(false);
    const armed = withModules(s, [{ category: "defense", rarity: "rare" }, { category: "defense", rarity: "common" }]);
    expect(canTravel(armed, "field:epsilon", rules)).toBe(true);
  });

  it("damages the hull while parked there, but nothing is lost; the bonus stops below half hull; repair is passive", () => {
    let s = withModules({ ...rich(), fields: { scouted: ["alpha", "epsilon"], active: "epsilon", scouting: null }, ship: { at: "field:epsilon", travel: null }, generators: { miningDrone: 5 } }, [
      { category: "defense", rarity: "rare" },
      { category: "defense", rarity: "common" },
    ]);
    const before = targetYield(s, rules, "field:epsilon")!.ore;
    s = step(s, 80 * 60_000, rules);
    expect(s.vessel.hull).toBeLessThan(0.5);
    expect(s.generators.miningDrone).toBe(5);
    expect(targetYield(s, rules, "field:epsilon")!.ore).toBeCloseTo(before / 1.5);
    expect(rates(s, rules).ore).toBeGreaterThanOrEqual(0);
    // Away from danger it repairs itself.
    s = step({ ...s, ship: { at: "field:alpha", travel: null } }, 100 * 60_000, rules);
    expect(s.vessel.hull).toBe(1);
  });
});
