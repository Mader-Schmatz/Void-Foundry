import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { D, buildShuttle, canBuildShuttle, cargoCap, containersTotal, deserialize, newGame, serialize, step, stepShuttles, type GameState } from "../src/core";
import { rules } from "../src/content/rules";

/** Ship docked at station s1 (alpha) with 30,000 ore and 500 crystals in its container, empty hold. */
function docked(): GameState {
  const s = newGame(0, 0, 3, "alpha");
  const container = { kind: "simple" as const, level: 6, slots: [{ item: "ore" as const, amount: 30_000 }, { item: "crystals" as const, amount: 500 }] };
  return {
    ...s,
    stations: [{ id: "s1", at: "field:alpha", containers: [container as never] }],
    resources: { ...s.resources, ore: D(0), metal: D(20_000), credits: D(30_000) },
  };
}

describe("freight shuttle (M10 step 6)", () => {
  it("built while docked, once per station, costs 8k metal and 20k credits", () => {
    const s = docked();
    expect(canBuildShuttle(s, rules, "s1")).toBe(true);
    const b = buildShuttle(s, rules, "s1", 0);
    expect(b.stations[0]!.shuttle).toEqual({ nextAt: 20 * 60_000 });
    expect(b.resources.metal.toNumber()).toBe(12_000);
    expect(canBuildShuttle(b, rules, "s1")).toBe(false);
    const away = { ...s, ship: { at: "field:beta", travel: null } };
    expect(canBuildShuttle(away, rules, "s1")).toBe(false);
  });

  it("every 20 min up to a quarter of the hold, only as far as there is room; the rest waits", () => {
    let s = buildShuttle(docked(), rules, "s1", 0);
    s = { ...s, ship: { at: "field:beta", travel: null } };
    const load = cargoCap(s, rules) * rules.shuttle.loadShare;
    const one = stepShuttles(s, rules, 20 * 60_000);
    const moved = one.resources.ore.toNumber() + one.resources.crystals.toNumber();
    expect(moved).toBeCloseTo(Math.min(load, 30_500));
    expect(one.stations[0]!.shuttle!.nextAt).toBe(40 * 60_000);
    // Full hold: nothing moves, nothing is lost.
    const full = { ...s, resources: { ...s.resources, ore: D(cargoCap(s, rules)), crystals: D(cargoCap(s, rules)) } };
    const waited = stepShuttles(full, rules, 20 * 60_000);
    expect(containersTotal(waited.stations[0]!.containers, "ore")).toBe(30_000);
  });

  it("runs offline in the step; survives save and load; v30 saves have none", () => {
    let s = buildShuttle(docked(), rules, "s1", 0);
    s = { ...s, ship: { at: "field:beta", travel: null } };
    const later = step(s, 3 * 3_600_000, rules);
    expect(later.resources.ore.toNumber()).toBeGreaterThan(0);
    expect(deserialize(serialize(s, 0)).stations[0]!.shuttle).toEqual(s.stations[0]!.shuttle);
    const old = deserialize(readFileSync(new URL("./fixtures/saves/v30.json", import.meta.url), "utf8"));
    expect(old.stations.every((st) => !st.shuttle)).toBe(true);
  });
});
