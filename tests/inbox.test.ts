import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { D, buffFactor, canTakeEvent, deserialize, dismissEvent, energyBalance, genFactor, launchProbe, newGame, rates, serialize, step, stepInbox, takeEvent, type GameState, type InboxItem } from "../src/core";
import { rules } from "../src/content/rules";

const H = 3_600_000;

/** A world with one station, drones at alpha, a solar panel and a refinery. */
function world(): GameState {
  const s = newGame(0, 0, 4711, "alpha");
  return {
    ...s,
    stations: [{ id: "s1", at: "field:alpha", containers: [] }],
    generators: { miningDrone: 10, solarArray: 5, refinery: 4 },
    bays: {
      "ship:slot:0": { kind: "miningDrone", level: 10, target: "field:alpha" },
      "ship:slot:1": { kind: "refinery", level: 4, target: null },
      "ship:solar:0": { kind: "solarArray", level: 5, target: null },
    },
    resources: { ...s.resources, ore: D(10_000), metal: D(50_000), crystals: D(1_000), credits: D(0) },
    stats: { ...s.stats, producedMetal: D(1e5), minedCrystals: D(1e3) },
  };
}

const offer = (s: GameState, event: string, amount = 0): GameState => {
  const item: InboxItem = { id: 900, event, arrivedAt: 0, expiresAt: 8 * H, amount, seed: 5 };
  return { ...s, inbox: { ...s.inbox, items: [...s.inbox.items, item] } };
};

describe("inbox (M10 step 1)", () => {
  it("events arrive every 20-45 min once there is a station, at most 5 open", () => {
    const quiet = stepInbox(newGame(0, 0, 4711, "alpha"), rules, 3 * H, 3 * H, 0);
    expect(quiet.inbox.items).toEqual([]);
    let s = world();
    s = stepInbox(s, rules, 3 * H, 3 * H, 1);
    expect(s.inbox.items.length).toBeGreaterThanOrEqual(2);
    expect(s.inbox.items.length).toBeLessThanOrEqual(5);
    for (const i of s.inbox.items) expect(i.expiresAt! - i.arrivedAt).toBe(8 * H);
    const gaps = s.inbox.items.slice(1).map((i, n) => i.arrivedAt - s.inbox.items[n]!.arrivedAt);
    for (const g of gaps) expect(g).toBeGreaterThanOrEqual(rules.inbox.minMinutes * 60_000);
    // Many hours away: never more than 5, and nothing older than its offer time.
    const long = stepInbox(world(), rules, 30 * H, 30 * H, 1);
    expect(long.inbox.items.length).toBeLessThanOrEqual(5);
    for (const i of long.inbox.items) expect(i.expiresAt!).toBeGreaterThan(30 * H);
  });

  it("the same world brings the same events", () => {
    const a = stepInbox(world(), rules, 6 * H, 6 * H, 1).inbox.items.map((i) => i.event);
    const b = stepInbox(world(), rules, 6 * H, 6 * H, 1).inbox.items.map((i) => i.event);
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(0);
  });

  it("ore buyer pays 30 % over the base price for the chosen share", () => {
    const s = offer(world(), "oreBuyer");
    expect(canTakeEvent(s, rules, 900, {})).toBe(false);
    const t = takeEvent(s, rules, 900, { share: 0.5 }, 0);
    expect(t.resources.ore.toNumber()).toBe(5_000);
    expect(t.resources.credits.toNumber()).toBeCloseTo(6_500);
    expect(t.stats.earnedCredits.toNumber()).toBeCloseTo(6_500);
    expect(t.inbox.items).toEqual([]);
  });

  it("boni start when taken and run out in game time, offline too", () => {
    let s = takeEvent(offer(world(), "solarWind"), rules, 900, {}, 0);
    expect(buffFactor(s, "solar")).toBe(1.5);
    expect(energyBalance(s, rules).supply / energyBalance(world(), rules).supply).toBeCloseTo(1.5);
    s = step(s, 30 * 60_000, rules);
    expect(buffFactor(s, "solar")).toBe(1.5);
    s = step(s, 31 * 60_000, rules);
    expect(buffFactor(s, "solar")).toBe(1);
    const m = offer(world(), "meteorShower");
    expect(canTakeEvent(m, rules, 900, { target: "field:beta" })).toBe(false);
    const met = takeEvent(m, rules, 900, { target: "field:alpha" }, 0);
    expect(rates(met, rules).mined.ore / rates(world(), rules).mined.ore).toBeCloseTo(3);
  });

  it("donations, veterans, stray probes, inspections and the crystal collector", () => {
    const d = takeEvent(offer(world(), "distress", 2_000), rules, 900, {}, 0);
    expect(d.resources.metal.toNumber()).toBe(48_000);
    expect(d.inbox.feeBonus).toBeCloseTo(0.05);
    const v = takeEvent(offer(world(), "veterans"), rules, 900, { target: "ship:slot:0" }, 0);
    expect(genFactor(v, rules, "ship:slot:0")).toBeCloseTo(1.05);
    const p = takeEvent(offer(world(), "strayProbe"), rules, 900, {}, 0);
    const node = rules.tech.find((n) => n.id === "miningDrone")!;
    const flown = launchProbe(p, rules, node, 0);
    const normal = launchProbe(world(), rules, node, 0);
    expect(flown.tech.probe!.returnAt).toBe(Math.round(normal.tech.probe!.returnAt * 0.7));
    expect(flown.inbox.probeDiscount).toBe(0);
    const i = takeEvent(offer(world(), "inspection"), rules, 900, {}, 0);
    expect(i.resources.computeCores.toNumber()).toBe(20);
    const c = takeEvent(offer(world(), "crystalCollector", 150), rules, 900, {}, 0);
    expect(c.resources.crystals.toNumber()).toBe(850);
    expect(c.vessel.cargo).toHaveLength(1);
    expect(c.vessel.cargo[0]!.rarity).toBe("rare");
  });

  it("letting an offer go costs nothing", () => {
    const s = offer(world(), "oreBuyer");
    const d = dismissEvent(s, 900);
    expect(d.inbox.items).toEqual([]);
    expect(d.resources).toEqual(s.resources);
  });

  it("survives save and load; v28 saves get an empty inbox", () => {
    const s = takeEvent(offer(offer(world(), "solarWind"), "oreBuyer"), rules, 900, {}, 0);
    const back = deserialize(serialize(s, 0));
    expect(back.inbox.buffs).toEqual(s.inbox.buffs);
    expect(back.inbox.items).toEqual(s.inbox.items);
    const old = deserialize(readFileSync(new URL("./fixtures/saves/v28.json", import.meta.url), "utf8"));
    expect(old.inbox.items).toEqual([]);
    expect(old.inbox.nextAt).toBe(old.lastTickAt + 45 * 60_000);
  });
});
