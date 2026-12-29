import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { D, buyGenerator, buyUpgrade, canBuyUpgrade, dealWith, deserialize, generationBlock, generationCost, generatorAvailable, newGame, rates, slotMk, step, takeEvent, upgradeGeneration, type GameState, type InboxItem } from "../src/core";
import { rules } from "../src/content/rules";

const foundry = rules.generators.find((g) => g.id === "foundry")!;
const deals = (s: GameState, n: number): GameState => {
  for (let i = 0; i < n; i++) s = dealWith(s, rules, "henrik", i);
  return s;
};
function base(): GameState {
  const s = { ...step({ ...deserialize(readFileSync(new URL("./fixtures/saves/v35.json", import.meta.url), "utf8")) }, 1, rules) };
  return { ...s, resources: { ...s.resources, metal: D(1e6), crystals: D(1e4), credits: D(1e8) } };
}

describe("alloy (M12 step 3)", () => {
  it("the foundry blueprint comes with the first deal with Henrik", () => {
    const s = base();
    expect(generatorAvailable(s, rules, foundry)).toBe(false);
    expect(generatorAvailable(deals(s, 1), rules, foundry)).toBe(true);
  });

  it("a foundry melts metal and crystals into alloy, also offline, and stops without input", () => {
    const n = newGame(0, 0, 5, "alpha");
    let s: GameState = deals({ ...n, generators: { solarArray: 10 }, bays: { "ship:solar:0": { kind: "solarArray", level: 10, target: null } }, resources: { ...n.resources, metal: D(1e6), crystals: D(1e4) } }, 1);
    s = buyGenerator(s, foundry, rules);
    expect(s.generators.foundry).toBe(1);
    const r = rates(s, rules);
    expect(r.alloy).toBeGreaterThan(0);
    expect(r.alloyUse.metal / r.alloyUse.crystals).toBeCloseTo(100);
    const later = step(s, 3_600_000, rules);
    expect(later.resources.alloy.toNumber()).toBeGreaterThan(0);
    const dry = step({ ...s, resources: { ...s.resources, crystals: D(0) } }, 60_000, rules);
    expect(dry.resources.alloy.toNumber()).toBeLessThan(r.alloy * 60);
    expect(dry.resources.crystals.toNumber()).toBeGreaterThanOrEqual(0);
  });

  it("Henrik sells alloy for credits once there is a foundry", () => {
    const s = deals(base(), 1);
    const item: InboxItem = { id: 900, event: "alloySale", arrivedAt: 0, expiresAt: 1e12, amount: 0, seed: 1 };
    const t = takeEvent({ ...s, inbox: { ...s.inbox, items: [item] } }, rules, 900, { share: 0.5 }, 0);
    expect(t.resources.alloy.sub(s.resources.alloy).toNumber()).toBe(500);
    expect(s.resources.credits.sub(t.resources.credits).toNumber()).toBe(150_000);
  });

  it("Mk IV needs two deals with Henrik and alloy; late upgrades need three (M14)", () => {
    let s = base();
    const key = Object.keys(s.bays).find((k) => k.startsWith("ship:slot:") && s.bays[k]!.level >= rules.bays.maxLevel)!;
    s = { ...s, slotMk: { ...s.slotMk, [key]: 3 } };
    expect(generationBlock(deals(s, 1), rules, key)).toBe("locked");
    s = deals(s, 2);
    expect(generationCost(s, rules, key)!.alloy).toBe(3_000);
    expect(generationBlock(s, rules, key)).toBe("cost");
    s = { ...s, resources: { ...s.resources, alloy: D(10_000) } };
    expect(slotMk(upgradeGeneration(s, rules, key), key)).toBe(4);
    expect(canBuyUpgrade(s, rules.upgrades.find((u) => u.id === "alloyDrills")!)).toBe(false);
    const t = deals(s, 1);
    const u = rules.upgrades.find((x) => x.id === "alloyDrills")!;
    expect(canBuyUpgrade(t, u)).toBe(true);
    expect(buyUpgrade(t, u).resources.alloy.toNumber()).toBe(8_000);
  });

  it("v35 saves load with no alloy", () => {
    expect(base().resources.alloy.toNumber()).toBe(0);
  });
});
