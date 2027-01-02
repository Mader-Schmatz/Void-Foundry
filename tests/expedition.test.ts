import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  D, buildExpedition, canBuildExpedition, canLaunchMission, deserialize, dismissEvent, expeditionDefense, expeditionHull, installExpeditionModule, jump, jumpTargets, launchMission,
  newGame, removeExpeditionModule, serialize, step, takeEvent, type GameState,
} from "../src/core";
import { rules } from "../src/content/rules";

const H = 3_600_000;

function base(): GameState {
  const s = newGame(0, 0, 99, "alpha");
  return {
    ...s,
    generators: { miningDrone: 10 },
    bays: { "ship:slot:0": { kind: "miningDrone", level: 10, target: "field:alpha" } },
    resources: { ...s.resources, metal: D(100_000), credits: D(200_000) },
    tech: { unlocked: ["expeditionShip"], probe: null },
    vessel: { ...s.vessel, cargo: [{ id: 50, category: "hull", rarity: "epic" }, { id: 51, category: "defense", rarity: "rare" }], nextId: 60 },
  };
}

describe("expedition ship (M10 step 3)", () => {
  it("needs its blueprint, costs 20k metal and 50k credits, is built once", () => {
    const none = { ...base(), tech: { unlocked: [], probe: null } };
    expect(canBuildExpedition(none, rules)).toBe(false);
    const s = buildExpedition(base(), rules);
    expect(s.expedition.built).toBe(true);
    expect(s.resources.metal.toNumber()).toBe(80_000);
    expect(s.resources.credits.toNumber()).toBe(150_000);
    expect(canBuildExpedition(s, rules)).toBe(false);
  });

  it("has its own hull, defence and 3 module slots; modules come from the cargo hold and go back", () => {
    let s = buildExpedition(base(), rules);
    expect(expeditionHull(s, rules)).toBe(500);
    expect(expeditionDefense(s, rules)).toBe(10);
    s = installExpeditionModule(installExpeditionModule(s, rules, 50), rules, 51);
    expect(expeditionHull(s, rules)).toBe(700);
    expect(expeditionDefense(s, rules)).toBe(20);
    expect(s.vessel.cargo).toEqual([]);
    s = removeExpeditionModule(s, 51);
    expect(s.vessel.cargo.map((m) => m.id)).toEqual([51]);
  });
});

describe("missions (M10 step 4)", () => {
  it("only when the need is met; always a success; the result waits in the inbox without expiry", () => {
    let s = buildExpedition(base(), rules);
    expect(canLaunchMission(s, rules, "comet")).toBe(false); // hull 600
    s = installExpeditionModule(s, rules, 50);
    expect(canLaunchMission(s, rules, "comet")).toBe(true);
    s = launchMission(s, rules, "patrol", 0);
    expect(canLaunchMission(s, rules, "comet")).toBe(false); // one at a time
    s = step(s, 4 * 60_000, rules);
    expect(s.expedition.mission).not.toBeNull();
    s = step(s, 2 * 60_000, rules);
    expect(s.expedition.mission).toBeNull();
    const res = s.inbox.items.find((i) => i.loot)!;
    expect(res.expiresAt).toBeNull();
    expect(res.loot!.resources.ore).toBeGreaterThanOrEqual(200);
    // Cannot be thrown away, and stays through a long absence.
    expect(dismissEvent(s, res.id)).toBe(s);
    const later = step(s, 48 * H, rules);
    expect(later.inbox.items.some((i) => i.id === res.id)).toBe(true);
    const ore = later.resources.ore.toNumber();
    const got = takeEvent(later, rules, res.id, {}, later.lastTickAt);
    expect(got.resources.ore.toNumber()).toBeCloseTo(ore + res.loot!.resources.ore!);
    expect(got.inbox.items.some((i) => i.id === res.id)).toBe(false);
  });

  it("rewards follow the output at launch and are seeded", () => {
    const a = launchMission(buildExpedition(base(), rules), rules, "moonSurvey", 0);
    const b = launchMission(buildExpedition(base(), rules), rules, "moonSurvey", 0);
    const ra = step(a, 61 * 60_000, rules).inbox.items.find((i) => i.loot)!.loot!;
    const rb = step(b, 61 * 60_000, rules).inbox.items.find((i) => i.loot)!.loot!;
    expect(ra).toEqual(rb);
    expect(ra.probeDiscount).toBeCloseTo(0.1);
    expect(ra.resources.credits).toBeGreaterThanOrEqual(5_000);
  });

  it("the wreck brings the story entry and a module; the signal brings stardust", () => {
    let s = buildExpedition(base(), rules);
    s = installExpeditionModule(s, rules, 51);
    s = { ...s, expedition: { ...s.expedition, modules: [...s.expedition.modules, { id: 70, category: "defense", rarity: "epic" }, { id: 71, category: "defense", rarity: "epic" }] } };
    expect(expeditionDefense(s, rules)).toBe(60);
    const w = step(launchMission(s, rules, "wreck", 0), 46 * 60_000, rules);
    const item = w.inbox.items.find((i) => i.loot)!;
    const got = takeEvent(w, rules, item.id, {}, w.lastTickAt);
    expect(got.story.log.some((l) => l.id === "wreck")).toBe(true);
    expect(got.vessel.cargo.length).toBe(w.vessel.cargo.length + 1);
    const sig = step(launchMission(s, rules, "signal", 0), 361 * 60_000, rules);
    const it2 = sig.inbox.items.find((i) => i.loot)!;
    const after = takeEvent(sig, rules, it2.id, {}, sig.lastTickAt);
    expect(after.meta.stardustTotal).toBeGreaterThanOrEqual(3);
    expect(after.meta.stardustTotal).toBeLessThanOrEqual(5);
  });

  it("a jump keeps the expedition modules, the ship is rebuilt", () => {
    let s = installExpeditionModule(buildExpedition(base(), rules), rules, 50);
    s = { ...s, gate: { segment: rules.gate.length, delivered: { metal: 0, crystals: 0, credits: 0 } } };
    const j = jump(s, rules, jumpTargets(s, rules)[0]!, "normal", 0);
    expect(j.expedition.built).toBe(false);
    expect(j.expedition.modules.map((m) => m.id)).toEqual([50]);
    // Stardust from a result that was not collected comes along.
    const loot = { mission: "signal", resources: {}, modules: [], stardust: 4, probeDiscount: 0, buff: null, story: null };
    const withLoot = { ...s, inbox: { ...s.inbox, items: [{ id: 1, event: "expedition:signal", arrivedAt: 0, expiresAt: null, amount: 0, seed: 1, loot }] } };
    const j2 = jump(withLoot, rules, jumpTargets(withLoot, rules)[0]!, "normal", 0);
    expect(j2.meta.stardustTotal - j.meta.stardustTotal).toBe(4);
  });

  it("survives save and load (mission and result); v29 saves have no ship", () => {
    let s = launchMission(buildExpedition(base(), rules), rules, "patrol", 0);
    expect(deserialize(serialize(s, 0)).expedition).toEqual(s.expedition);
    s = step(s, 6 * 60_000, rules);
    const back = deserialize(serialize(s, s.lastTickAt));
    expect(back.inbox.items).toEqual(s.inbox.items);
    const old = deserialize(readFileSync(new URL("./fixtures/saves/v29.json", import.meta.url), "utf8"));
    expect(old.expedition.built).toBe(false);
  });
});
