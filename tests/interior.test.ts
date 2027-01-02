import { describe, expect, it } from "vitest";
import { SAVE_VERSION,
  D, buyGenerator, canBuy, energyBalance, layoutExtra, migrate, moveBay, newGame, panelEnergy, rates, slotFromDepot, sunFactor, syncBays, targetYield, unslot, fieldOreMultiplier,
  type GameState,
} from "../src/core";
import { rules } from "../src/content/rules";

const def = (id: string) => rules.generators.find((g) => g.id === id)!;
const rich = (): GameState => {
  const s = newGame(0, 0, 1);
  return { ...s, fields: { ...s.fields, scouted: ["alpha", "beta", "gamma"] }, tech: { unlocked: rules.tech.map((n) => n.id), probe: null }, resources: { ...s.resources, ore: D(1e12), metal: D(1e12), credits: D(1e12) } };
};
const buy = (s: GameState, id: string, n = 1, at?: string): GameState => {
  for (let i = 0; i < n; i++) s = buyGenerator(s, def(id), rules, at, "ship");
  return s;
};

describe("ship interior", () => {
  it("one kind per slot, at most 10 per slot; full slots block buying", () => {
    let s = buy(rich(), "refinery", 12);
    expect(s.bays["ship:slot:0"]).toMatchObject({ kind: "refinery", level: 10 });
    expect(s.bays["ship:slot:1"]).toMatchObject({ kind: "refinery", level: 2 });
    s = buy(s, "powerNode", 1);
    s = buy(s, "miningDrone", 1);
    s = buy(s, "heavyDrone", 1);
    // All five slots are taken: a sixth kind cannot be bought, the refinery slot with room can.
    expect(Object.keys(s.bays).filter((k) => k.startsWith("ship:slot:"))).toHaveLength(5);
    expect(canBuy(buy(s, "refinery", 8), def("refinery"), rules, "ship")).toBe(false);
    expect(canBuy(s, def("refinery"), rules, "ship")).toBe(true);
    // A ship expansion adds a slot.
    expect(canBuy(buy({ ...s, structures: { segment: 1 } }, "refinery", 8), def("refinery"), rules, "ship")).toBe(true);
  });

  it("removing goes into the depot, never lost; putting back is free", () => {
    let s = buy(rich(), "refinery", 4);
    const ore = s.resources.ore;
    s = unslot(s, "ship:slot:0");
    expect(s.bays["ship:slot:0"]).toBeUndefined();
    expect(s.depot.refinery).toBe(4);
    expect(s.generators.refinery).toBe(4);
    expect(rates(s, rules).metal).toBe(0);
    s = slotFromDepot(s, rules, "refinery", "ship:slot:3");
    expect(s.bays["ship:slot:3"]).toMatchObject({ kind: "refinery", level: 4 });
    expect(s.depot.refinery).toBe(0);
    expect(s.resources.ore.eq(ore)).toBe(true);
    // Syncing keeps the depot as it is.
    expect(syncBays(s, rules)).toEqual({ ...s, depot: {} });
  });

  it("power distributor next to a refinery: +5 % per distributor unit, only left and right, at most +50 %", () => {
    let s = buy(rich(), "refinery", 2, "ship:slot:1");
    s = buy(s, "powerNode", 3, "ship:slot:0");
    expect(layoutExtra(s, rules, "refinery")).toBeCloseTo(2 * 0.15);
    s = buy(s, "powerNode", 1, "ship:slot:2");
    expect(layoutExtra(s, rules, "refinery")).toBeCloseTo(2 * 0.2);
    // Moving the refinery away from both loses the bonus; next to one again gives it back.
    s = moveBay(s, rules, "ship:slot:1", "ship:slot:4");
    expect(layoutExtra(s, rules, "refinery")).toBe(0);
    s = moveBay(s, rules, "ship:slot:4", "ship:slot:3");
    expect(layoutExtra(s, rules, "refinery")).toBeCloseTo(0.05 * 2);
  });

  it("a full distributor slot between two full refinery slots is worth at least a third refinery slot", () => {
    let s = buy(rich(), "refinery", 10, "ship:slot:0");
    s = buy(s, "refinery", 10, "ship:slot:2");
    s = buy(s, "powerNode", 10, "ship:slot:1");
    expect(layoutExtra(s, rules, "refinery")).toBeGreaterThanOrEqual(10 - 1e-9);
    // More distributors next door do not go beyond the cap.
    s = buy(s, "powerNode", 10, "ship:slot:3");
    expect(layoutExtra(s, rules, "refinery")).toBeCloseTo(2 * 10 * rules.layout.capPerModule);
  });

  it("older saves: platform modules and hangars move into the interior, the rest into the depot", () => {
    const old = { version: 13, bays: { "ship:hangar:0": { kind: "miningDrone", level: 3, target: "field:alpha", stay: false }, "ship:solar:0": { kind: "solarArray", level: 2 } }, platform: { modules: { "0,0": { kind: "refinery", level: 25 } } } };
    const m = migrate(old);
    expect(m.version).toBe(SAVE_VERSION);
    expect(m.platform).toBeUndefined();
    expect(Object.keys(m.bays as object)).toEqual(["ship:slot:0", "ship:solar:0"]);
    let s: GameState = { ...rich(), generators: { miningDrone: 3, solarArray: 2, refinery: 25, powerNode: 30 }, bays: m.bays as GameState["bays"], depot: {} };
    s = syncBays(s, rules);
    expect(s.bays["ship:slot:0"]).toMatchObject({ kind: "miningDrone", level: 3, target: "field:alpha" });
    // 4 free slots: refinery 10 + 10 + 5, power distributors 10; the rest waits in the depot.
    expect(s.bays["ship:slot:1"]).toMatchObject({ kind: "refinery", level: 10 });
    expect(s.depot.powerNode).toBe(20);
    expect(s.generators.powerNode).toBe(30);
  });
});

describe("solar panels and the star", () => {
  it("a panel grows 3 x 1.3^(level-1); stacking needs no extra slot", () => {
    expect(panelEnergy(rules, 3, 1)).toBe(3);
    expect(panelEnergy(rules, 3, 10)).toBeCloseTo(3 * 1.3 ** 9);
  });

  it("closer to the star gives more energy, clamped to 0.5..2", () => {
    let s = buy(rich(), "solarArray", 1);
    const atField = energyBalance(s, rules).supply;
    s = { ...s, ship: { at: "access:aurex", travel: null } };
    expect(sunFactor(s, rules, "ship")).toBe(0.5);
    expect(energyBalance(s, rules).supply).toBeLessThan(atField);
    s = { ...s, ship: { at: "planet:p1", travel: null } };
    expect(sunFactor(s, rules, "ship")).toBeGreaterThan(1);
    expect(sunFactor(s, rules, "ship")).toBeLessThanOrEqual(2);
  });

  it("outer fields: more ore and crystals", () => {
    const s = rich();
    const inner = targetYield(s, rules, "field:alpha")!;
    const outer = targetYield(s, rules, "field:gamma")!;
    expect(inner.ore).toBe(fieldOreMultiplier(s, rules, rules.fields.find((f) => f.id === "alpha")!));
    expect(outer.ore).toBeCloseTo(fieldOreMultiplier(s, rules, rules.fields.find((f) => f.id === "gamma")!) * 1.3);
    expect(outer.crystals).toBeGreaterThan(0);
  });
});
