import { describe, expect, it } from "vitest";
import { D, catchUp, canBuy, canLaunchProbe, launchProbe, newGame, probeProgress, probeSeconds, reconcileTech, step, techReachable, type GameState } from "../src/core";
import { rules } from "../src/content/rules";

const node = (id: string) => {
  const n = rules.tech.find((t) => t.id === id);
  if (!n) throw new Error(id);
  return n;
};
const gen = (id: string) => {
  const g = rules.generators.find((x) => x.id === id);
  if (!g) throw new Error(id);
  return g;
};
function rich(s: GameState = newGame(0, 0, 1)): GameState {
  const big = D(1e12);
  return { ...s, resources: { ...s.resources, ore: big, metal: big, crystals: big, credits: big } };
}

describe("skill tree", () => {
  it("a new game can only start with the first node", () => {
    const s = rich();
    const open = rules.tech.filter((n) => techReachable(s, n)).map((n) => n.id);
    expect(open).toEqual(["miningDrone"]);
    expect(canBuy(s, gen("miningDrone"), rules)).toBe(false);
  });

  it("the first probe takes 10 s there and back and brings the blueprint, nothing is built", () => {
    const s = launchProbe(newGame(0, 10, 1), rules, node("miningDrone"), 0);
    expect(probeSeconds(rules, node("miningDrone"))).toBe(10);
    expect(s.resources.ore.toNumber()).toBe(0);
    expect(s.tech.probe?.returnAt).toBe(10_000);
    expect(probeProgress(s, 5_000)).toBeCloseTo(1);
    const mid = step(s, 9_000, rules);
    expect(mid.tech.unlocked).not.toContain("miningDrone");
    const back = step(mid, 1_000, rules);
    expect(back.tech.unlocked).toContain("miningDrone");
    expect(back.tech.probe).toBeNull();
    expect(back.generators.miningDrone ?? 0).toBe(0);
    expect(canBuy(rich(back), gen("miningDrone"), rules)).toBe(true);
  });

  it("only one probe flies at a time and the path is fixed", () => {
    const s = launchProbe(rich(), rules, node("miningDrone"), 0);
    expect(canLaunchProbe(s, rules, node("miningDrone"))).toBe(false);
    expect(canLaunchProbe(rich(), rules, rules.tech[2]!)).toBe(false); // refinery before solar
    expect(launchProbe(rich(), rules, node("refinery"), 0).tech.probe).toBeNull();
  });

  it("probes finish offline", () => {
    const s = launchProbe(newGame(0, 10, 1), rules, node("miningDrone"), 0);
    const r = catchUp(s, 3_600_000, 3_600_000 * 8, rules);
    expect(r.state.tech.unlocked).toContain("miningDrone");
  });

  it("trips get longer with progress", () => {
    const secs = rules.tech.map((n) => probeSeconds(rules, n));
    for (let i = 1; i < rules.tech.length; i++) {
      if (rules.tech[i]!.tier > rules.tech[i - 1]!.tier) expect(secs[i]).toBeGreaterThan(secs[i - 1]!);
    }
  });

  it("every node is reachable through its prerequisites", () => {
    const ids = new Set(rules.tech.map((n) => n.id));
    let s: GameState = rich();
    for (let guard = 0; guard < 50; guard++) {
      const n = rules.tech.find((t) => canLaunchProbe(s, rules, t));
      if (!n) {
        // some nodes need space stations: build them like a player would
        s = { ...s, stations: [{ id: "s1", at: "field:alpha", containers: [] }, { id: "s2", at: "field:beta", containers: [] }] };
        if (!rules.tech.some((t) => canLaunchProbe(s, rules, t))) break;
        continue;
      }
      s = step(launchProbe(s, rules, n, s.lastTickAt), 1_000_000, rules);
      s = rich(s);
    }
    expect(new Set(s.tech.unlocked)).toEqual(ids);
    for (const n of rules.tech) for (const p of n.prerequisites) expect(ids.has(p)).toBe(true);
  });

  it("old saves keep what they already own", () => {
    const s = { ...newGame(0, 0, 1), generators: { miningDrone: 3, solarArray: 1, refinery: 2 } };
    const r = reconcileTech(s, rules);
    expect(r.tech.unlocked).toEqual(["miningDrone", "solarArray", "refinery"]);
    expect(reconcileTech(r, rules)).toBe(r);
  });

  it("every node has texts", async () => {
    const { de } = await import("../src/content/i18n/de");
    for (const n of rules.tech) {
      expect(de).toHaveProperty([n.nameKey]);
      expect(de).toHaveProperty([n.descKey]);
    }
  });
});

describe("after the probe", () => {
  it("a new game can afford the drone blueprint and then the first drone, on every difficulty", async () => {
    const { buyGenerator } = await import("../src/core");
    for (const d of ["easy", "normal", "hard"] as const) {
      let s = newGame(0, rules.difficulty[d].startingOre, 1, "alpha", d);
      s = step(launchProbe(s, rules, node("miningDrone"), 0), 10_000, rules);
      s = buyGenerator(s, gen("miningDrone"), rules);
      expect(s.generators.miningDrone).toBe(1);
    }
  });

  it("licences need their blueprint before they can be bought", async () => {
    const { canBuyUpgrade } = await import("../src/core");
    const u = rules.upgrades[0]!;
    const s = { ...rich(), structures: { nexus: 5 }, stats: { producedOre: D(1e12), producedMetal: D(1e12), aid: 0, exported: D(0) }, generators: { miningDrone: 100, heavyDrone: 100, refinery: 100 } };
    expect(canBuyUpgrade(s, u, rules)).toBe(false);
    expect(canBuyUpgrade({ ...s, tech: { unlocked: rules.tech.map((n) => n.id), probe: null } }, u, rules)).toBe(true);
  });
});
