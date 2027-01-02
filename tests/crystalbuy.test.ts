import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { D, buyCrystals, crystalPacketPrice, deserialize, newGame, serialize, type GameState } from "../src/core";
import { rules } from "../src/content/rules";

const H = 3_600_000;
const b = rules.station.crystalBuy;
function docked(credits: number): GameState {
  const s = newGame(0, 0, 4711, "alpha");
  return { ...s, structures: { tradeMetal: 1 }, trade: { at: "field:alpha" }, ship: { ...s.ship, at: "field:alpha", travel: null }, resources: { ...s.resources, credits: D(credits) } };
}

describe("buying crystals at the market (M14)", () => {
  it("each packet costs more, credits go, crystals come", () => {
    const s = docked(1e8);
    const p0 = crystalPacketPrice(s, rules, 0);
    expect(p0).toBe(b.packet * b.price);
    const after = buyCrystals(s, rules, 10, 0);
    expect(after.resources.crystals.toNumber()).toBe(10 * b.packet);
    expect(crystalPacketPrice(after, rules, 0)).toBeGreaterThan(p0);
    expect(after.resources.credits.toNumber()).toBeLessThan(1e8 - 10 * p0);
  });

  it("demand halves with game time, offline too; never below the base price", () => {
    const s = buyCrystals(docked(1e8), rules, 20, 0);
    const now = crystalPacketPrice(s, rules, 0);
    const later = crystalPacketPrice(s, rules, b.halfLifeHours * H);
    expect(later).toBeLessThan(now);
    expect(crystalPacketPrice(s, rules, 200 * H)).toBe(b.packet * b.price);
  });

  it("only what the credits pay for, only when docked, and doubling credits does not double crystals", () => {
    const s = docked(b.packet * b.price * 2.5);
    expect(buyCrystals(s, rules, 10, 0).resources.crystals.toNumber()).toBe(2 * b.packet);
    const away = { ...docked(1e8), ship: { ...docked(1e8).ship, at: "field:beta" } };
    expect(buyCrystals(away, rules, 1, 0)).toBe(away);
    const n = (cr: number) => buyCrystals(docked(cr), rules, 1000, 0).resources.crystals.toNumber();
    expect(n(2e7)).toBeLessThan(1.6 * n(1e7));
  });

  it("demand is saved; v38 saves start without demand", () => {
    const s = buyCrystals(docked(1e8), rules, 5, 0);
    expect(deserialize(serialize(s, 1)).station.crystalDemand.value).toBeCloseTo(5 * b.demandPerPacket, 6);
    const old = deserialize(readFileSync(new URL("./fixtures/saves/v38.json", import.meta.url), "utf8"));
    expect(old.station.crystalDemand).toEqual({ value: 0, at: 0 });
  });
});
