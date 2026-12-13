import { describe, expect, it } from "vitest";
import {
  D, addContainer, applyServices, baySlots, buyGenerator, canAddContainer, canDeploy, deploy, fulfilContract, marketPrice, nexusTotal, newGame, rates,
  refreshContracts, setStay, startTravel, step, syncNexusStorage, takeFromNexus, type GameState,
} from "../src/core";
import { rules } from "../src/content/rules";

const def = (id: string) => rules.generators.find((g) => g.id === id)!;
const base = (): GameState => {
  const s = newGame(0, 0, 1);
  return { ...s, fields: { ...s.fields, scouted: ["alpha", "beta"] }, tech: { unlocked: rules.tech.map((n) => n.id), probe: null }, resources: { ...s.resources, ore: D(1e9), metal: D(1e9), credits: D(1e9) } };
};

describe("solar and hangar slots", () => {
  it("ship: 4 solar slots (+2 per solar ring), 5 interior slots; the Nexus has its own", () => {
    const s = base();
    expect(baySlots(s, rules, "ship", "solar")).toBe(4);
    expect(baySlots({ ...s, structures: { solarRing: 1 } }, rules, "ship", "solar")).toBe(6);
    expect(baySlots(s, rules, "ship", "hangar")).toBe(0);
    expect(baySlots(s, rules, "ship", "slot")).toBe(5);
    expect(baySlots(s, rules, "nexus", "solar")).toBe(0);
    expect(baySlots({ ...s, structures: { nexus: 2 } }, rules, "nexus", "hangar")).toBe(3);
  });

  it("buying at the Nexus while docked puts panels there", () => {
    let s: GameState = { ...base(), structures: { nexus: 1 }, ship: { at: "station:nexus", travel: null } };
    s = buyGenerator(s, def("solarArray"), rules);
    expect(Object.keys(s.bays)).toEqual(["nexus:solar:0"]);
    s = buyGenerator(s, def("solarArray"), rules, undefined, "ship");
    expect(Object.keys(s.bays).sort()).toEqual(["nexus:solar:0", "ship:solar:0"]);
  });
});

describe("deploying drones", () => {
  const withDrones = (): GameState => buyGenerator(buyGenerator(base(), def("miningDrone"), rules), def("miningDrone"), rules);

  it("drones mine nothing until deployed, then into the hold", () => {
    const s = withDrones();
    expect(rates(s, rules).mined.ore).toBe(0);
    const d = deploy(s, rules, "ship:slot:0", "field:alpha", true);
    expect(rates(d, rules).mined.ore).toBeGreaterThan(0);
    expect(rates(d, rules).deployed["field:alpha"]).toBe(2);
  });

  it("out of range, unscouted or a planet without the certificate: no deployment", () => {
    const s = withDrones();
    expect(canDeploy(s, rules, "ship:slot:0", "field:alpha", false)).toBe(false);
    expect(canDeploy(s, rules, "ship:slot:0", "field:delta", true)).toBe(false);
    const noCert = { ...s, tech: { unlocked: s.tech.unlocked.filter((n) => n !== "planetMining"), probe: null } };
    const planet = `planet:${"p"}`;
    expect(canDeploy(noCert, rules, "ship:slot:0", planet, true)).toBe(false);
  });

  it("leaving: drones come along, unless left at a field with storage", () => {
    let s = deploy(withDrones(), rules, "ship:slot:0", "field:alpha", true);
    const gone = startTravel(s, "field:beta", 10_000, 0);
    expect(gone.bays["ship:slot:0"]?.target).toBeNull();
    expect(setStay(s, "ship:slot:0", true)).toBe(s); // no storage there
    s = { ...s, storages: { alpha: { simple: { level: 1, slots: [null, null, null, null] } } } };
    s = setStay(s, "ship:slot:0", true);
    const away = step({ ...startTravel({ ...s, fields: { ...s.fields, scouted: ["alpha", "beta"] } }, "field:beta", 10_000, 0) }, 60_000, rules);
    expect(away.bays["ship:slot:0"]?.target).toBe("field:alpha");
    expect(away.storages.alpha?.simple?.slots[0]?.amount ?? 0).toBeGreaterThan(0);
  });
});

describe("Nexus containers and services", () => {
  const nexus = (): GameState => syncNexusStorage({ ...base(), structures: { nexus: 1 }, ship: { at: "station:nexus", travel: null } }, rules);

  it("the first Nexus level brings one simple container; bays: simple 1, complex 2, 4 in total", () => {
    let s = nexus();
    expect(s.nexusStorage).toHaveLength(1);
    s = addContainer(s, rules, "complex");
    expect(s.nexusStorage).toHaveLength(2);
    expect(canAddContainer(s, rules, "simple")).toBe(true);
    s = addContainer(s, rules, "simple");
    expect(canAddContainer(s, rules, "simple")).toBe(false);
  });

  it("Nexus drones deliver into the containers; taking needs docking", () => {
    let s = buyGenerator(nexus(), def("miningDrone"), rules);
    expect(Object.keys(s.bays)).toEqual(["nexus:hangar:0"]);
    s = deploy(s, rules, "nexus:hangar:0", "field:alpha", true);
    s = { ...s, station: { ...s.station, fuelSales: false } };
    s = step(s, 60_000, rules);
    expect(nexusTotal(s, "ore")).toBeGreaterThan(0);
    const before = s.resources.ore.toNumber();
    const took = takeFromNexus(s);
    expect(took.resources.ore.toNumber()).toBeGreaterThan(before);
    expect(takeFromNexus({ ...s, ship: { at: "field:alpha", travel: null } })).toEqual({ ...s, ship: { at: "field:alpha", travel: null } });
  });

  it("visitors pay fees: high fee = more per ship but fewer ships", () => {
    const s = { ...nexus(), station: { ...nexus().station, fuelSales: false, repairs: false } };
    const credits = (fee: "low" | "mid" | "high") => applyServices({ ...s, station: { ...s.station, fee } }, rules, 3600).resources.credits.toNumber() - s.resources.credits.toNumber();
    expect(credits("low")).toBeCloseTo(6 * 1.5 * 25);
    expect(credits("mid")).toBeCloseTo(6 * 50);
    expect(credits("high")).toBeCloseTo(3 * 110);
  });

  it("market prices swing around the base price; contracts pay on delivery", () => {
    const s = refreshContracts(nexus(), rules, 0);
    const prices = [0, 1, 2, 3, 4, 5].map((h) => marketPrice(s, rules, "metal", h * 3_600_000));
    expect(Math.min(...prices)).toBeGreaterThan(rules.station.market.metal * (1 - rules.station.market.swing) - 1e-9);
    expect(new Set(prices.map((p) => p.toFixed(3))).size).toBeGreaterThan(1);
    expect(s.station.contracts).toHaveLength(rules.station.contracts.offers);
    const c = s.station.contracts[0]!;
    const done = fulfilContract(s, c.id);
    expect(done.resources[c.reward.resource].gt(s.resources[c.reward.resource])).toBe(true);
    expect(done.station.contracts.find((x) => x.id === c.id)).toBeUndefined();
  });
});
