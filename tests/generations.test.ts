import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { D, deserialize, effectiveCount, energyBalance, generationBlock, generationCost, genFactor, moveBay, newGame, rates, serialize, slotMk, unslot, upgradeGeneration, type GameState } from "../src/core";
import { rules } from "../src/content/rules";

/** Ship with a full slot of heavy drones at alpha, a full refinery slot and a full solar panel; rich. */
function rich(): GameState {
  const s = newGame(0, 0, 1, "alpha");
  return {
    ...s,
    generators: { heavyDrone: 10, refinery: 10, solarArray: 10 },
    bays: {
      "ship:slot:0": { kind: "heavyDrone", level: 10, target: "field:alpha" },
      "ship:slot:1": { kind: "refinery", level: 10, target: null },
      "ship:solar:0": { kind: "solarArray", level: 10, target: null },
    },
    resources: { ...s.resources, ore: D(1e6), metal: D(1e6), crystals: D(1e4), credits: D(1e7) },
    tech: { ...s.tech, unlocked: ["mk2", "mk3"] },
  };
}

describe("Mk generations (M9 step 1)", () => {
  it("a full slot goes Mk I -> II -> III and pays metal, crystals and credits", () => {
    let s = rich();
    expect(slotMk(s, "ship:slot:0")).toBe(1);
    expect(generationCost(s, rules, "ship:slot:0")).toEqual({ metal: 15_000, crystals: 100, credits: 150_000, alloy: 0 });
    s = upgradeGeneration(s, rules, "ship:slot:0");
    expect(slotMk(s, "ship:slot:0")).toBe(2);
    expect(s.resources.metal.toNumber()).toBe(1e6 - 15_000);
    expect(s.resources.crystals.toNumber()).toBe(1e4 - 100);
    expect(s.resources.credits.toNumber()).toBe(1e7 - 150_000);
    s = upgradeGeneration(s, rules, "ship:slot:0");
    expect(slotMk(s, "ship:slot:0")).toBe(3);
    // Mk IV (M12) needs three deals with Henrik first, then alloy.
    expect(generationBlock(s, rules, "ship:slot:0")).toBe("locked");
    expect(upgradeGeneration(s, rules, "ship:slot:0")).toBe(s);
  });

  it("Mk II and Mk III each need their blueprint", () => {
    const none = { ...rich(), tech: { unlocked: [], probe: null } };
    expect(generationBlock(none, rules, "ship:slot:0")).toBe("locked");
    const two = { ...rich(), tech: { unlocked: ["mk2"], probe: null } };
    const up = upgradeGeneration(two, rules, "ship:slot:0");
    expect(slotMk(up, "ship:slot:0")).toBe(2);
    expect(generationBlock(up, rules, "ship:slot:0")).toBe("locked");
    const mk3 = rules.tech.find((n) => n.id === "mk3")!;
    expect(mk3.prerequisites).toEqual(["mk2", "stationBuild2"]);
  });

  it("solar panels pay half", () => {
    expect(generationCost(rich(), rules, "ship:solar:0")).toEqual({ metal: 7_500, crystals: 50, credits: 75_000, alloy: 0 });
  });

  it("only full slots, only with enough of everything", () => {
    const s = rich();
    const half = { ...s, generators: { ...s.generators, heavyDrone: 5 }, bays: { ...s.bays, "ship:slot:0": { kind: "heavyDrone", level: 5, target: "field:alpha" } } };
    expect(generationBlock(half, rules, "ship:slot:0")).toBe("notFull");
    expect(generationBlock(s, rules, "ship:slot:4")).toBe("notFull");
    const poor = { ...s, resources: { ...s.resources, crystals: D(99) } };
    expect(generationBlock(poor, rules, "ship:slot:0")).toBe("cost");
    expect(upgradeGeneration(poor, rules, "ship:slot:0")).toBe(poor);
  });

  it("each generation multiplies drones, refineries and panels by 2.5", () => {
    const s = rich();
    const up = { ...s, slotMk: { "ship:slot:0": 2, "ship:slot:1": 3, "ship:solar:0": 2 } };
    expect(genFactor(up, rules, "ship:slot:0")).toBe(2.5);
    expect(genFactor(up, rules, "ship:slot:1")).toBeCloseTo(6.25);
    expect(rates(up, rules).mined.ore / rates(s, rules).mined.ore).toBeCloseTo(2.5);
    expect(effectiveCount(up, rules, "refinery")).toBeCloseTo(62.5);
    expect(energyBalance(up, rules).supply / energyBalance(s, rules).supply).toBeCloseTo(2.5);
    // Demand: heavy drones 1 x 10 x 2.5 + refineries 2 x 10 x 6.25 = 150 instead of 30.
    expect(energyBalance(up, rules).demand / energyBalance(s, rules).demand).toBeCloseTo(5);
  });

  it("the generation belongs to the slot: moving and unslotting never lose it", () => {
    const s = { ...rich(), slotMk: { "ship:slot:0": 2 } };
    const moved = moveBay(s, rules, "ship:slot:0", "ship:slot:3");
    expect(slotMk(moved, "ship:slot:0")).toBe(2);
    expect(moved.bays["ship:slot:3"]?.kind).toBe("heavyDrone");
    const out = unslot(s, "ship:slot:0");
    expect(out.depot.heavyDrone).toBe(10);
    expect(slotMk(out, "ship:slot:0")).toBe(2);
  });

  it("station slots need the ship docked there", () => {
    const s = rich();
    const st = { ...s, stations: [{ id: "s1", at: "field:beta", containers: [] }], generators: { ...s.generators, heavyDrone: 20 }, bays: { ...s.bays, "s1:slot:0": { kind: "heavyDrone", level: 10, target: "field:beta" } } };
    expect(generationBlock(st, rules, "s1:slot:0")).toBe("notDocked");
  });

  it("survives save and load; v26 saves start at Mk I", () => {
    const s = { ...rich(), slotMk: { "ship:slot:0": 3, "bogus": 2 } as Record<string, number> };
    expect(deserialize(serialize(s, 0)).slotMk).toEqual({ "ship:slot:0": 3 });
    const old = deserialize(readFileSync(new URL("./fixtures/saves/v26.json", import.meta.url), "utf8"));
    expect(old.slotMk).toEqual({});
  });
});

describe("new slots (M9 step 3)", () => {
  it("station expansion: +1 slot per level in every station, 50k then 200k credits, max 2", async () => {
    const { baySlots, buildStructure, structureCost } = await import("../src/core");
    const def = rules.structures.find((d) => d.id === "stationExpansion")!;
    expect(structureCost(def, 0).toNumber()).toBe(50_000);
    expect(structureCost(def, 1).toNumber()).toBe(200_000);
    let s: GameState = { ...rich(), stations: [{ id: "s1", at: "field:beta", containers: [] }], tech: { unlocked: ["stationExpansion"], probe: null } };
    expect(baySlots(s, rules, "s1", "slot")).toBe(5);
    s = buildStructure(s, def, rules);
    s = buildStructure(s, def, rules);
    expect(baySlots(s, rules, "s1", "slot")).toBe(7);
    expect(buildStructure(s, def, rules)).toBe(s);
    expect(baySlots(s, rules, "ship", "slot")).toBe(5);
  });

  it("stardust shop: one more slot in every station", async () => {
    const { baySlots, buyShop } = await import("../src/core");
    let s: GameState = { ...rich(), stations: [{ id: "s1", at: "field:beta", containers: [] }] };
    s = { ...s, meta: { ...s.meta, stardust: 200, stardustTotal: 200 } };
    s = buyShop(s, rules, "stationSlot");
    expect(s.meta.stardust).toBe(50);
    expect(baySlots(s, rules, "s1", "slot")).toBe(6);
  });
});

describe("comfort (M9 step 4)", () => {
  /** A ship with 3 mining drones in slot 0 and lots of ore. */
  async function drones(ore: number) {
    const s = newGame(0, 0, 1, "alpha");
    return {
      ...s,
      generators: { miningDrone: 3 },
      bays: { "ship:slot:0": { kind: "miningDrone", level: 3, target: "field:alpha" } },
      resources: { ...s.resources, ore: D(ore) },
      tech: { unlocked: ["miningDrone", "aurexAutomation"], probe: null },
    } as GameState;
  }

  it("buy max fills a slot as far as the money goes", async () => {
    const { buyMax, maxAffordable } = await import("../src/core");
    const def = rules.generators.find((g) => g.id === "miningDrone")!;
    const s = await drones(1e6);
    expect(maxAffordable(s, def, rules, "ship:slot:0")).toBe(7);
    const full = buyMax(s, def, rules, "ship:slot:0");
    expect(full.bays["ship:slot:0"]?.level).toBe(10);
    expect(full.generators.miningDrone).toBe(10);
    const poor = await drones(30);
    expect(buyMax(poor, def, rules, "ship:slot:0").bays["ship:slot:0"]?.level).toBe(4);
  });

  it("automation needs the licence, buys only from surplus and keeps the reserve", async () => {
    const { autoBuy, setAuto, buyUpgrade, generatorCost } = await import("../src/core");
    const def = rules.generators.find((g) => g.id === "miningDrone")!;
    let s = await drones(60);
    expect(setAuto(s, rules, "ship:slot:0", true)).toBe(s);
    s = { ...s, resources: { ...s.resources, credits: D(25_000) } };
    s = buyUpgrade(s, rules.upgrades.find((u) => u.id === "aurexAutomation")!, rules);
    s = setAuto(s, rules, "ship:slot:0", true);
    expect(s.bays["ship:slot:0"]?.auto).toBe(true);
    const after = autoBuy(s, rules);
    const level = after.bays["ship:slot:0"]!.level;
    expect(level).toBeGreaterThan(3);
    expect(level).toBeLessThan(10);
    // The last unit bought left at least half of the ore before it; the next one would not.
    expect(generatorCost(def, after.generators.miningDrone!).toNumber()).toBeGreaterThan(after.resources.ore.toNumber() * 0.5);
    expect(after.resources.ore.toNumber()).toBeGreaterThan(0);
    // Off again: nothing more is bought.
    const off = setAuto(after, rules, "ship:slot:0", false);
    expect(off.bays["ship:slot:0"]?.auto).toBeUndefined();
    const rich = { ...off, resources: { ...off.resources, ore: D(1e9) } };
    expect(autoBuy(rich, rules)).toBe(rich);
  });

  it("automation runs in the step, offline too, and survives save and load", async () => {
    const { buyUpgrade, setAuto, step } = await import("../src/core");
    let s = await drones(1e5);
    s = { ...s, resources: { ...s.resources, credits: D(25_000) } };
    s = setAuto(buyUpgrade(s, rules.upgrades.find((u) => u.id === "aurexAutomation")!, rules), rules, "ship:slot:0", true);
    expect(deserialize(serialize(s, 0)).bays["ship:slot:0"]?.auto).toBe(true);
    const later = step(s, 60_000, rules);
    expect(later.bays["ship:slot:0"]?.level).toBe(10);
  });
});
