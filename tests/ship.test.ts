import { describe, expect, it } from "vitest";
import {
  D, canTravel, catchUp, deserialize, depositInto, newGame, storageStacks, serialize, startTravel, step, storageSlots, storageMaxLevel, storedTotal,
  takeAll, takeSlot, upgradeStorage, canUpgradeStorage, type GameState,
} from "../src/core";
import { rules } from "../src/content/rules";

const STACKS = storageStacks(rules);
function game(extra: Partial<GameState> = {}): GameState {
  const s = newGame(0, 0, 1);
  return { ...s, generators: { miningDrone: 20 }, fields: { ...s.fields, scouted: ["alpha", "beta"] }, ...extra };
}
const withStorage = (s: GameState, kind: "simple" | "complex" = "simple"): GameState => ({
  ...s,
  storages: { alpha: { [kind]: { level: 1, slots: Array(rules.storage.kinds[kind].startSlots).fill(null) } } },
});

describe("ship", () => {
  it("starts at the first field and mines into the hold there", () => {
    const s = step(game(), 10_000, rules);
    expect(s.ship.at).toBe("field:alpha");
    expect(s.resources.ore.toNumber()).toBeGreaterThan(0);
  });

  it("travels only to known places and arrives, also offline; the drones follow to fields", () => {
    const s = game();
    expect(canTravel(s, "field:gamma")).toBe(false); // not scouted
    expect(canTravel(s, "station:tradeMetal")).toBe(false); // not built
    const moving = startTravel(s, "field:beta", 20_000, 0);
    expect(moving.ship.at).toBeNull();
    expect(startTravel(moving, "field:alpha", 1000, 0)).toBe(moving);
    const later = catchUp(moving, 3_600_000, 8 * 3_600_000, rules).state;
    expect(later.ship.at).toBe("field:beta");
    expect(later.fields.active).toBe("beta");
    expect(startTravel(later, "planet:p1", 5000, 0).ship.travel?.to).toBe("planet:p1");
  });

  it("away from the field nothing is mined: no mining without the ship; old field storages are no longer filled", () => {
    const away = withStorage({ ...game(), ship: { at: "planet:x", travel: null } });
    const later = step(away, 60_000, rules);
    expect(later.resources.ore.toNumber()).toBe(0);
    expect(storedTotal(later.storages.alpha, "ore")).toBe(0);
  });
});

describe("storage stations", () => {
  it("stack sizes: 1000 in simple storage, 5000 in complex storage", () => {
    expect(STACKS).toEqual({ simple: 1000, complex: 5000 });
  });

  it("slot counts and grid as specified: simple 4..24 in rows of 4, complex 24..96 in rows of 12", () => {
    expect(storageSlots(rules, "simple", 1)).toBe(4);
    expect(storageSlots(rules, "simple", storageMaxLevel(rules, "simple"))).toBe(24);
    expect(storageSlots(rules, "complex", 1)).toBe(24);
    expect(storageSlots(rules, "complex", storageMaxLevel(rules, "complex"))).toBe(96);
    expect(rules.storage.kinds.simple.columns).toBe(4);
    expect(rules.storage.kinds.complex.columns).toBe(12);
  });

  it("stacks fill up to 1000 (simple) before a new slot is used, items do not mix", () => {
    const st = { simple: { level: 1, slots: [null, null, null, null] } };
    const a = depositInto(st, STACKS, "ore", 1200).storage;
    expect(a.simple?.slots.map((s) => s?.amount ?? 0)).toEqual([1000, 200, 0, 0]);
    const b = depositInto(a, STACKS, "crystals", 10).storage;
    expect(b.simple?.slots[2]).toEqual({ item: "crystals", amount: 10 });
    const c = depositInto(b, STACKS, "ore", 3000);
    expect(c.left).toBeCloseTo(3000 - 800 - 1000);
  });

  it("taking needs the ship at the field: single stacks and everything", () => {
    let s = withStorage(game());
    s = { ...s, storages: { alpha: depositInto(s.storages.alpha!, STACKS, "ore", 1320).storage } };
    const away = { ...s, ship: { at: "planet:x", travel: null } };
    expect(takeAll(away, "alpha", "simple")).toBe(away);
    const one = takeSlot(s, "alpha", "simple", 1);
    expect(one.resources.ore.toNumber()).toBe(320);
    const all = takeAll(one, "alpha", "simple");
    expect(all.resources.ore.toNumber()).toBe(1320);
    expect(storedTotal(all.storages.alpha, "ore")).toBe(0);
  });

  it("needs the skill tree node and the ship at the field to build or upgrade", () => {
    const rich = { ...game(), resources: { ...game().resources, metal: D(1e9), credits: D(1e9) } };
    expect(canUpgradeStorage(rich, rules, "alpha", "simple")).toBe(false);
    const unlocked = { ...rich, tech: { unlocked: rules.tech.map((n) => n.id), probe: null } };
    expect(canUpgradeStorage(unlocked, rules, "beta", "simple")).toBe(false);
    // New field storages are no longer built (space stations replaced them); existing ones can be upgraded.
    expect(canUpgradeStorage(unlocked, rules, "alpha", "simple")).toBe(false);
    let s: GameState = withStorage(unlocked);
    for (let i = 0; i < 20; i++) s = upgradeStorage(s, rules, "alpha", "simple");
    expect(s.storages.alpha?.simple?.slots.length).toBe(24);
  });

  it("the storage node comes after the first space station", () => {
    const node = rules.tech.find((n) => n.unlocks.kind === "storage" && n.unlocks.id === "simple")!;
    expect(node.prerequisites).toContain("nexus");
  });

  it("ship and storage survive a save; old saves park the ship at the active field", () => {
    let s = withStorage({ ...game(), ship: { at: "planet:x", travel: null } });
    s = step(s, 60_000, rules);
    const back = deserialize(serialize(s, 1));
    expect(back.ship).toEqual(s.ship);
    expect(storedTotal(back.storages.alpha, "ore")).toBeCloseTo(storedTotal(s.storages.alpha, "ore"));
    const old = JSON.parse(serialize(game(), 1)) as Record<string, unknown>;
    delete old.ship;
    delete old.storages;
    old.version = 10;
    expect(deserialize(JSON.stringify(old)).ship.at).toBe("field:alpha");
  });
});

describe("trading at stations", () => {
  it("sells by hand only while docked", async () => {
    const { sellAtStation } = await import("../src/core");
    const def = rules.structures.find((d) => d.id === "tradeMetal")!;
    const s = { ...game(), structures: { tradeMetal: 1 }, trade: { at: "field:beta" }, resources: { ...game().resources, metal: D(100) } };
    expect(sellAtStation(s, rules, def, 1)).toBe(s);
    const docked = { ...s, ship: { at: "field:beta", travel: null } };
    const sold = sellAtStation(docked, rules, def, 0.5);
    expect(sold.resources.metal.toNumber()).toBe(50);
    expect(sold.resources.credits.toNumber()).toBeGreaterThan(0);
  });
});

describe("start at the access point", () => {
  it("a new game starts at the access point with no field scouted; drones have nowhere to mine", () => {
    const s = newGame(0, 60, 1, null);
    expect(s.ship.at).toBe("access:aurex");
    expect(s.fields.scouted).toEqual([]);
    const withDrones = { ...s, generators: { miningDrone: 3 } };
    expect(step(withDrones, 60_000, rules).resources.ore.toNumber()).toBe(60);
  });

  it("every difficulty can scout one of the first fields, fly there, then get the drone blueprint and the first drone", async () => {
    const { startSurvey, techCost, flightPlan, generateSystem } = await import("../src/core");
    const { SystemGeometry } = await import("../src/core/geometry");
    const firsts = rules.fields.filter((f) => f.survey && f.survey.resource === "ore" && f.survey.amount <= 60);
    expect(firsts.length).toBeGreaterThanOrEqual(2);
    for (const d of ["easy", "normal", "hard"] as const) {
      for (const f of firsts) {
        let s = newGame(0, rules.difficulty[d].startingOre, 1, null, d);
        s = startSurvey(s, f, 0, rules);
        expect(s.fields.scouting?.id).toBe(f.id);
        s = catchUp(s, 10_000 + 1, 3_600_000, rules).state;
        expect(canTravel(s, `field:${f.id}`)).toBe(true);
        const geo = new SystemGeometry(generateSystem(1), rules.fields, rules.structures);
        const plan = flightPlan(s, rules, geo.distance(s, `field:${f.id}`, 0));
        expect(plan.emergency).toBe(false);
        s = startTravel(s, `field:${f.id}`, plan.durationMs, 0, plan.fuel);
        const node = rules.tech.find((n) => n.id === "miningDrone")!;
        const left = s.resources.ore.toNumber() - techCost(s, rules, node);
        expect(left).toBeGreaterThanOrEqual(10);
      }
    }
  });

  it("the access point survives save and load", () => {
    const s = newGame(0, 60, 1, null);
    const back = deserialize(serialize(s, 1));
    expect(back.ship.at).toBe("access:aurex");
    expect(back.fields.scouted).toEqual([]);
  });
});

describe("fuel", () => {
  it("a flight burns ore once at departure, more for a heavier ship (not for research); nothing after arrival", async () => {
    const { flightPlan, travelFuel, shipMass } = await import("../src/core");
    const s = { ...game(), generators: {}, bays: {}, resources: { ...game().resources, ore: D(1000) } };
    const early = travelFuel(s, rules, 500);
    expect(shipMass(s, rules)).toBe(rules.mass.hull);
    expect(early).toBe(Math.ceil(500 / rules.storage.fuel.distancePerOre));
    expect(travelFuel({ ...s, tech: { unlocked: ["a", "b", "c", "d"], probe: null } }, rules, 500)).toBe(early);
    const heavy = { ...s, structures: { segment: 3, cargoHold: 10 }, bays: { "ship:slot:0": { kind: "refinery", level: 10, target: null } } };
    // 100 + 75 + 50 + 60 = 285 t: sqrt(2.85) = 1.69 times the fuel.
    expect(shipMass(heavy, rules)).toBe(285);
    expect(travelFuel(heavy, rules, 500)).toBe(Math.ceil(10 * Math.sqrt(2.85)));
    const plan = flightPlan(s, rules, 500);
    const flying = startTravel(s, "field:beta", plan.durationMs, 0, plan.fuel);
    expect(flying.resources.ore.toNumber()).toBe(1000 - early);
    const arrived = step(flying, plan.durationMs + 60_000, rules);
    expect(arrived.ship.at).toBe("field:beta");
    // No drones, no refineries: the hold does not shrink after arrival.
    expect(step({ ...arrived, generators: {} }, 600_000, rules).resources.ore.toNumber()).toBe(arrived.resources.ore.toNumber());
  });

  it("without enough ore the emergency drive is free but slower", async () => {
    const { flightPlan, travelMs } = await import("../src/core");
    const poor = { ...game(), resources: { ...game().resources, ore: D(0) } };
    const plan = flightPlan(poor, rules, 500);
    expect(plan.emergency).toBe(true);
    expect(plan.fuel).toBe(0);
    expect(plan.durationMs).toBe(travelMs(rules, 500) * rules.storage.fuel.emergencySlowdown);
    expect(startTravel(poor, "field:beta", plan.durationMs, 0, plan.fuel).ship.travel).not.toBeNull();
  });
});
