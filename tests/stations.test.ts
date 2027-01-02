import { describe, expect, it } from "vitest";
import {
  D, addContainer, applyServices, baySlots, buildStation, buildStructure, buyGenerator, canAddContainer, canBuildStation, canDeploy, canRelocateTrade, cargoCap,
  containersTotal, deploy, deserialize, fulfilContract, acceptContract, canAccept, cancelContract, cancelCost, marketPrice, newGame, placePriceFactor, rates, refreshContracts, relocateTrade, sellAtMarket, startTravel,
  stationBlock, stationCost, stationOutput, stationStacks, stationFill, stationProduces, step, storageStacks, syncWorld, takeFromStation, type GameState,
} from "../src/core";
import { rules as allRules } from "../src/content/rules";

// Mechanics without achievement boni, which would change the rates when one is earned mid-test (tests/achievements.test.ts covers them).
const rules = { ...allRules, achievements: [] };

const def = (id: string) => rules.generators.find((g) => g.id === id)!;
const allTech = { unlocked: rules.tech.map((n) => n.id), probe: null };
const base = (): GameState => {
  const s = newGame(0, 0, 1);
  // Goals all done, so their small rewards do not mix into the amounts checked here.
  return { ...s, goals: { done: rules.goals.map((g) => g.id), seeded: true }, fields: { ...s.fields, scouted: ["alpha", "beta", "gamma", "delta"] }, tech: allTech, resources: { ...s.resources, ore: D(4000), metal: D(4000), credits: D(1e9) } };
};
const at = (s: GameState, loc: string): GameState => ({ ...s, ship: { at: loc, travel: null } });
/** A state with one station at alpha (ship parked there). */
const withStation = (): GameState => buildStation(at(base(), "field:alpha"), rules);

describe("space stations", () => {
  it("the first station is free, then 4,000 metal + 1,000 credits, x3; one per place; limited by research", () => {
    let s = withStation();
    expect(s.stations).toHaveLength(1);
    expect(s.stations[0]).toMatchObject({ id: "s1", at: "field:alpha" });
    expect(s.stations[0]!.containers).toHaveLength(1);
    expect(stationBlock(s, rules)).toBe("taken");
    expect(stationCost(s, rules)).toEqual({ metal: 4000, credits: 1000 });
    s = buildStation(at(s, "field:beta"), rules);
    expect(s.stations.map((x) => x.id)).toEqual(["s1", "s2"]);
    expect(s.resources.metal.toNumber()).toBe(0);
    expect(stationCost(s, rules)).toEqual({ metal: 12000, credits: 3000 });
    const oneAllowed = { ...s, tech: { unlocked: ["nexus"], probe: null } };
    expect(stationBlock(at(oneAllowed, "field:gamma"), rules)).toBe("limit");
    expect(canBuildStation(at(withStation(), "access:aurex"), rules)).toBe(false);
  });

  it("a station has 8 solar slots and 5 drone slots; buying while docked puts drones there", () => {
    let s = withStation();
    expect(baySlots(s, rules, "s1", "solar")).toBe(8);
    expect(baySlots(s, rules, "s1", "slot")).toBe(5);
    s = buyGenerator(s, def("miningDrone"), rules);
    expect(Object.keys(s.bays)).toEqual(["s1:slot:0"]);
    s = buyGenerator(s, def("solarArray"), rules, undefined, "ship");
    expect(Object.keys(s.bays).sort()).toEqual(["s1:slot:0", "ship:solar:0"]);
  });
});

describe("mining only on site", () => {
  const shipDrones = (): GameState => buyGenerator(buyGenerator(at(base(), "field:alpha"), def("miningDrone"), rules, undefined, "ship"), def("miningDrone"), rules, undefined, "ship");
  const noRange = (s: GameState): GameState => ({ ...s, tech: { unlocked: s.tech.unlocked.filter((n) => !n.startsWith("droneRange")), probe: null } });

  it("ship drones mine only where the ship is; with range research also on neighbouring fields of the belt", () => {
    const s = noRange(shipDrones());
    expect(canDeploy(s, rules, "ship:slot:0", "field:alpha")).toBe(true);
    expect(canDeploy(s, rules, "ship:slot:0", "field:beta")).toBe(false);
    const d = deploy(s, rules, "ship:slot:0", "field:alpha");
    expect(rates(d, rules).mined.ore).toBeGreaterThan(0);
    // Ring by angle: epsilon, beta, alpha, gamma, delta (closed).
    const r1 = { ...s, tech: { unlocked: [...s.tech.unlocked, "droneRange1"], probe: null } };
    expect(canDeploy(r1, rules, "ship:slot:0", "field:beta")).toBe(true);
    expect(canDeploy(r1, rules, "ship:slot:0", "field:gamma")).toBe(true);
    expect(canDeploy(r1, rules, "ship:slot:0", "field:delta")).toBe(false);
  });

  it("leaving: the ship drones come back on board, there is no mining without the ship", () => {
    const s = deploy(shipDrones(), rules, "ship:slot:0", "field:alpha");
    const gone = startTravel(s, "field:beta", 10_000, 0);
    expect(gone.bays["ship:slot:0"]?.target).toBeNull();
    expect(rates(gone, rules).mined.ore).toBe(0);
  });

  it("drones out of reach (older saves) go home: recalled, not deleted", () => {
    const s = noRange(shipDrones());
    const bad = { ...s, bays: { ...s.bays, "ship:slot:0": { ...s.bays["ship:slot:0"]!, target: "field:delta" } } };
    const fixed = syncWorld(bad, rules);
    expect(fixed.bays["ship:slot:0"]).toMatchObject({ target: null, level: 2 });
  });
});

describe("delivery: hold, station storage, cargo limit", () => {
  const stationDrones = (): GameState => {
    let s = withStation();
    for (let i = 0; i < 5; i++) s = buyGenerator(s, def("miningDrone"), rules);
    return deploy({ ...s, station: { ...s.station, fuelSales: false } }, rules, "s1:slot:0", "field:alpha");
  };

  it("station drones fill the hold while the ship is there, the containers while it is away", () => {
    const docked = step(stationDrones(), 60_000, rules);
    expect(docked.resources.ore.toNumber()).toBeGreaterThan(stationDrones().resources.ore.toNumber());
    expect(containersTotal(docked.stations[0]!.containers, "ore")).toBe(0);
    const away = step(at(stationDrones(), "field:beta"), 60_000, rules);
    expect(containersTotal(away.stations[0]!.containers, "ore")).toBeGreaterThan(0);
  });

  it("a station container holds ~45 min of its output; beyond that drones keep working and the overflow is exported", () => {
    let s = at(stationDrones(), "field:beta");
    const out = stationOutput(s, rules, "s1");
    expect(out).toBeGreaterThan(0);
    const stack = stationStacks(s, rules, "s1").simple;
    expect(stack).toBe(Math.max(rules.storage.kinds.simple.stack, Math.ceil((out * 2700) / 4)));
    s = step(s, 3 * 3_600_000, rules);
    const stored = containersTotal(s.stations[0]!.containers, "ore");
    expect(stored).toBeCloseTo(4 * stack, 3);
    expect(s.stats.exported.toNumber()).toBeGreaterThan(0);
    const later = step(s, 3_600_000, rules);
    expect(containersTotal(later.stations[0]!.containers, "ore")).toBeCloseTo(stored, 3);
    // A full hour of output goes to export at 40 % of the ore price; nothing pauses.
    expect(later.stats.exported.sub(s.stats.exported).toNumber()).toBeCloseTo(out * 3600 * rules.storage.exportPrice.ore, 0);
    expect(later.resources.credits.sub(s.resources.credits).toNumber()).toBeGreaterThanOrEqual(later.stats.exported.sub(s.stats.exported).toNumber() - 1e-6);
  });

  it("the container shrinks when drones leave, but nothing stored is lost", () => {
    let s = at(stationDrones(), "field:beta");
    s = step(s, 3 * 3_600_000, rules);
    const stored = containersTotal(s.stations[0]!.containers, "ore");
    const none = { ...s, bays: Object.fromEntries(Object.entries(s.bays).map(([k, b]) => [k, { ...b, target: null }])) };
    expect(stationStacks(none, rules, "s1").simple).toBe(rules.storage.kinds.simple.stack);
    expect(containersTotal(step(none, 600_000, rules).stations[0]!.containers, "ore")).toBeCloseTo(stored, 3);
  });

  it("ore that fits in no hold and no station is exported, not lost", () => {
    const s = deploy(buyGenerator(at(base(), "field:alpha"), def("miningDrone"), rules, undefined, "ship"), rules, "ship:slot:0", "field:alpha");
    const full = { ...s, resources: { ...s.resources, ore: D(cargoCap(s, rules)) } };
    const next = step(full, 60_000, rules);
    expect(next.resources.ore.toNumber()).toBe(cargoCap(s, rules));
    expect(next.stats.exported.toNumber()).toBeCloseTo(rates(full, rules).mined.ore * 60 * rules.storage.exportPrice.ore, 6);
  });

  it("arriving at the station collects its storage up to the cargo limit; the rest stays", () => {
    let s = at(stationDrones(), "field:beta");
    s = step(s, 3 * 3_600_000, rules);
    s = { ...s, resources: { ...s.resources, ore: D(cargoCap(s, rules) - 1500) } };
    s = startTravel(s, "field:alpha", 1000, s.lastTickAt);
    s = step(s, 2000, rules);
    expect(s.ship.at).toBe("field:alpha");
    expect(s.resources.ore.toNumber()).toBeCloseTo(cargoCap(s, rules), 0);
    expect(containersTotal(s.stations[0]!.containers, "ore")).toBeGreaterThan(2000);
  });

  it("the hold is limited per resource and grows by 50 % per cargo hold level; old surplus is kept", () => {
    const s = deploy(buyGenerator(at(base(), "field:alpha"), def("miningDrone"), rules, undefined, "ship"), rules, "ship:slot:0", "field:alpha");
    const full = { ...s, resources: { ...s.resources, ore: D(5000) } };
    expect(step(full, 60_000, rules).resources.ore.toNumber()).toBe(5000);
    expect(cargoCap({ ...s, structures: { cargoHold: 2 } }, rules)).toBe(11250);
    const over = { ...s, resources: { ...s.resources, ore: D(9000) } };
    expect(step(over, 60_000, rules).resources.ore.toNumber()).toBe(9000);
  });

  it("buying while docked also pays ore from the station's containers", () => {
    let s = at(stationDrones(), "field:beta");
    s = step(s, 3_600_000, rules);
    s = at({ ...s, resources: { ...s.resources, ore: D(0) } }, "field:alpha");
    const inStorage = containersTotal(s.stations[0]!.containers, "ore");
    const bought = buyGenerator(s, def("solarArray"), rules, undefined, "ship");
    expect(bought.generators.solarArray).toBe(1);
    expect(containersTotal(bought.stations[0]!.containers, "ore")).toBeLessThan(inStorage);
    expect(takeFromStation(s, rules, "s1").resources.ore.toNumber()).toBeGreaterThan(0);
  });

  it("containers: simple 1 bay, complex 2, 4 in total; only while docked", () => {
    let s = withStation();
    s = addContainer(s, rules, "s1", "complex");
    expect(canAddContainer(s, rules, "s1", "simple")).toBe(true);
    s = addContainer(s, rules, "s1", "simple");
    expect(canAddContainer(s, rules, "s1", "simple")).toBe(false);
    expect(canAddContainer(at(withStation(), "field:beta"), rules, "s1", "simple")).toBe(false);
  });
});

describe("trade station", () => {
  const trade = (loc = "field:alpha"): GameState => buildStructure(at(withStation(), loc), rules.structures.find((d) => d.id === "tradeMetal")!, rules);

  it("is built where the ship is parked and can be moved for credits", () => {
    let s = trade();
    expect(s.trade.at).toBe("field:alpha");
    expect(canRelocateTrade(s, rules)).toBe(false);
    s = at(s, "field:gamma");
    expect(canRelocateTrade(s, rules)).toBe(true);
    const moved = relocateTrade(s, rules);
    expect(moved.trade.at).toBe("field:gamma");
    expect(s.resources.credits.toNumber() - moved.resources.credits.toNumber()).toBe(rules.station.relocate);
  });

  it("prices depend on the place: metal cheaper near the star, crystals dearer far out", () => {
    const inner = trade("field:alpha");
    const outer = { ...inner, trade: { at: "field:delta" } };
    expect(placePriceFactor(inner, rules, "metal")).toBe(0.8);
    expect(placePriceFactor(outer, rules, "metal")).toBe(1.2);
    expect(placePriceFactor(outer, rules, "crystals")).toBe(1.3);
    expect(marketPrice(outer, rules, "metal", 0) / marketPrice(inner, rules, "metal", 0)).toBeCloseTo(1.5);
  });

  it("visitors pay fees: high fee = more per ship but fewer ships", () => {
    const s0 = trade();
    const s = { ...s0, station: { ...s0.station, fuelSales: false, repairs: false } };
    const credits = (fee: "low" | "mid" | "high") => applyServices({ ...s, station: { ...s.station, fee } }, rules, 3600).resources.credits.toNumber() - s.resources.credits.toNumber();
    expect(credits("low")).toBeCloseTo(6 * 1.5 * 25);
    expect(credits("mid")).toBeCloseTo(6 * 50);
    expect(credits("high")).toBeCloseTo(3 * 110);
    const none = withStation();
    expect(applyServices(none, rules, 3600)).toBe(none);
  });

  it("the market works only while docked; contracts pay on delivery", () => {
    const s = refreshContracts(trade(), rules, 0);
    expect(sellAtMarket(at(s, "field:beta"), rules, "metal", 1, 0).resources.metal.toNumber()).toBe(s.resources.metal.toNumber());
    expect(sellAtMarket(s, rules, "metal", 1, 0).resources.metal.toNumber()).toBe(0);
    expect(s.station.contracts).toHaveLength(rules.station.contracts.offers);
    const c = s.station.contracts[0]!;
    const rich = { ...s, resources: { ...s.resources, ore: D(1e6), metal: D(1e6), crystals: D(1e6) } };
    const done = fulfilContract(rich, c.id);
    expect(done.resources[c.reward.resource].gt(rich.resources[c.reward.resource])).toBe(true);
  });

  it("offers wait 8 h, accepted contracts never expire, at most 5, cancelling costs 10 % (min 100 Cr)", () => {
    const k = rules.station.contracts;
    let s = refreshContracts(trade(), rules, 0);
    const first = s.station.contracts[0]!;
    expect(first.expiresAt).toBe(k.hours * 3_600_000);
    s = acceptContract(s, rules, first.id);
    expect(s.station.accepted.map((c) => c.id)).toEqual([first.id]);
    expect(s.station.contracts.some((c) => c.id === first.id)).toBe(false);
    // Accept until the limit; offers refill over time, the accepted ones stay through a week offline.
    let t = 0;
    while (s.station.accepted.length < k.maxAccepted) {
      t += 60_000;
      s = refreshContracts(s, rules, t);
      s = acceptContract(s, rules, s.station.contracts[0]!.id);
    }
    expect(canAccept(refreshContracts(s, rules, t), rules, s.station.contracts[0]!.id)).toBe(false);
    const ids = s.station.accepted.map((c) => c.id);
    const week = refreshContracts(s, rules, t + 7 * 24 * 3_600_000);
    expect(week.station.accepted.map((c) => c.id)).toEqual(ids);
    expect(week.station.contracts.every((c) => c.expiresAt > t + 7 * 24 * 3_600_000)).toBe(true);
    // Cancel: 10 % of the reward value, at least 100 credits; not without the credits.
    const c = s.station.accepted[0]!;
    const cost = cancelCost(rules, c);
    const value = c.reward.resource === "credits" ? c.reward.amount : c.reward.amount * k.coreValue;
    expect(cost).toBe(Math.max(100, Math.round(value * 0.1)));
    const poor = { ...s, resources: { ...s.resources, credits: D(cost - 1) } };
    expect(cancelContract(poor, rules, c.id)).toBe(poor);
    const paid = cancelContract({ ...s, resources: { ...s.resources, credits: D(cost) } }, rules, c.id);
    expect(paid.resources.credits.toNumber()).toBe(0);
    expect(paid.station.accepted).toHaveLength(k.maxAccepted - 1);
    // Delivering an accepted contract pays and frees its place.
    const rich = { ...s, resources: { ...s.resources, ore: D(1e6), metal: D(1e6), crystals: D(1e6) } };
    expect(fulfilContract(rich, c.id).station.accepted).toHaveLength(k.maxAccepted - 1);
  });
});

describe("saves from before space stations (v15)", () => {
  const v15 = {
    version: 15,
    savedAt: 0,
    lastTickAt: 0,
    resources: { ore: "100", metal: "50", crystals: "0", credits: "10", computeCores: "0" },
    generators: { miningDrone: 17, solarArray: 2 },
    stats: { producedOre: "0", producedMetal: "0" },
    claude: null,
    settings: {},
    systemSeed: 1,
    fields: { scouted: ["alpha", "beta"], active: "alpha", scouting: null },
    story: { introSeen: true, log: [], read: 0 },
    structures: { nexus: 2, tradeMetal: 1 },
    upgrades: [],
    planets: {},
    tech: { unlocked: ["miningDrone", "solarArray", "refinery", "nexus", "tradeMetal"], probe: null },
    difficulty: "normal",
    ship: { at: "station:nexus", travel: null },
    storages: { alpha: { simple: { level: 1, slots: [{ item: "ore", amount: 700 }, null, null, null] } } },
    bays: {
      "nexus:hangar:0": { kind: "miningDrone", level: 14, target: "field:beta", stay: false },
      "nexus:solar:0": { kind: "solarArray", level: 2, target: null, stay: false },
      "ship:slot:0": { kind: "miningDrone", level: 3, target: "field:beta", stay: true },
    },
    depot: {},
    vessel: null,
    nexusStorage: [{ kind: "simple", level: 1, slots: [{ item: "ore", amount: 400 }, null, null, null] }],
    station: null,
  };

  it("the Nexus becomes a space station at the nearest field, keeps its containers and drones; the trade station stays", () => {
    const s = syncWorld(deserialize(JSON.stringify(v15)), rules);
    expect(s.stations).toHaveLength(1);
    const st = s.stations[0]!;
    expect(st.at).toMatch(/^field:/);
    // Containers kept, the old field storage of that field merged in.
    expect(containersTotal(st.containers, "ore")).toBeCloseTo(st.at === "field:alpha" ? 1100 : 400);
    // 14 drones in the old hangar: split into slots of 10 + 4; all drones still owned.
    expect(s.bays["s1:slot:0"]?.level).toBe(10);
    expect(s.bays["s1:slot:1"]?.level).toBe(4);
    expect(s.bays["s1:solar:0"]?.level).toBe(2);
    expect(s.generators.miningDrone).toBe(17);
    // The ship is at the station's place; drones out of reach went home.
    expect(s.ship.at).toBe(st.at);
    expect(s.bays["ship:slot:0"]?.target ?? null).toBe(null);
    expect(s.trade.at).toMatch(/^field:/);
    expect(s.resources.ore.toNumber()).toBe(100);
  });

  it("storage shows its fill level and only what the station can produce", () => {
    let s = withStation();
    const st = () => s.stations[0]!;
    const stacks = storageStacks(rules);
    const empty = stationFill(st(), stacks);
    expect(empty.used).toBe(0);
    expect(empty.capacity).toBe(st().containers[0]!.slots.length * stacks.simple);
    // No drones yet: nothing to show.
    expect(stationProduces(s, rules, "s1")).toEqual([]);
    s = buyGenerator(s, def("miningDrone"), rules);
    expect(stationProduces(s, rules, "s1")).toContain("ore");
    const slots = st().containers[0]!.slots.map((x, i) => (i === 0 ? { item: "ore" as const, amount: 340 } : x));
    s = { ...s, stations: [{ ...st(), containers: [{ ...st().containers[0]!, slots }] }] };
    const f = stationFill(st(), stacks);
    expect(f.used).toBe(340);
    expect(f.ratio).toBeCloseTo(340 / f.capacity, 9);
  });
});
