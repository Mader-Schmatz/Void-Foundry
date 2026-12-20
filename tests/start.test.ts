import { describe, expect, it } from "vitest";
import {
  ACCESS_LOCATION, D, DIFFICULTIES, applyStarterAid, buyGenerator, canBuy, canLaunchProbe, checkStory, flightPlan, launchProbe, newGame, planTravel, startSurvey,
  starterAidNeed, step, travel, type GameState,
} from "../src/core";
import { rules } from "../src/content/rules";
import { de } from "../src/content/i18n/de";

const T0 = 1_800_000_000_000;
const field = (id: string) => rules.fields.find((f) => f.id === id)!;
const drone = rules.generators.find((g) => g.id === "miningDrone")!;
const droneNode = rules.tech.find((n) => n.id === "miningDrone")!;

/** The first steps exactly as a player would take them; returns the state with the first drone, or why it failed. */
function firstDrone(seed: number, difficulty: (typeof DIFFICULTIES)[number], first: string): { ok: boolean; why?: string; state: GameState } {
  let now = T0 + seed * 7_777_777;
  let s = newGame(now, rules.difficulty[difficulty].startingOre, seed, null, difficulty);
  s = startSurvey(s, field(first), now, rules);
  if (!s.fields.scouting) return { ok: false, why: "survey", state: s };
  const wait = (ms: number) => {
    s = step(s, ms, rules);
    now += ms;
  };
  wait(15 * 60_000);
  s = travel(s, rules, `field:${first}`, now);
  if (!s.ship.travel) return { ok: false, why: "travel", state: s };
  wait(s.ship.travel.arriveAt - now + 1000);
  if (!canLaunchProbe(s, rules, droneNode)) return { ok: false, why: `probe (ore ${s.resources.ore.toNumber()})`, state: s };
  s = launchProbe(s, rules, droneNode, now);
  wait(60_000);
  if (!canBuy(s, drone, rules)) return { ok: false, why: `drone (ore ${s.resources.ore.toNumber()})`, state: s };
  s = buyGenerator(s, drone, rules);
  return { ok: (s.generators.miningDrone ?? 0) === 1, state: s };
}

describe("safe start", () => {
  it("500 worlds x every difficulty x Alpha/Beta: survey, flight, probe and first drone always work", () => {
    const failures: string[] = [];
    for (let seed = 1; seed <= 500; seed++)
      for (const d of DIFFICULTIES)
        for (const f of ["alpha", "beta"]) {
          const r = firstDrone(seed, d, f);
          if (!r.ok) failures.push(`seed ${seed} ${d} ${f}: ${r.why}`);
        }
    expect(failures).toEqual([]);
  }, 120_000);

  it("the access point refuels for free", () => {
    const s = { ...newGame(T0, 85, 7, null), resources: { ...newGame(T0, 85, 7, null).resources, ore: D(0) } };
    expect(s.ship.at).toBe(ACCESS_LOCATION);
    const plan = flightPlan(s, rules, 2000);
    expect(plan.fuel).toBe(0);
    expect(plan.emergency).toBe(false);
  });

  it("with no drone and too little ore, Aurex tops up exactly what the first steps cost, once", () => {
    const s = { ...newGame(T0, 0, 7, null), resources: { ...newGame(T0, 0, 7, null).resources, ore: D(5) } };
    const need = starterAidNeed(s, rules);
    // Cheapest survey + drone blueprint + first drone.
    expect(need).toBe(Math.min(...rules.fields.flatMap((f) => (f.survey?.resource === "ore" ? [f.survey.amount] : []))) + droneNode.cost.amount + drone.cost.base);
    const aided = applyStarterAid(s, rules);
    expect(aided.resources.ore.toNumber()).toBe(need);
    expect(aided.stats.aid).toBe(1);
    expect(applyStarterAid(aided, rules)).toBe(aided);
    // Spread over many simulation chunks it never gives more.
    expect(step(s, 10 * 60_000, rules).resources.ore.toNumber()).toBe(need);
    expect(checkStory(aided, rules.story, T0).story.log.some((l) => l.id === "aid")).toBe(true);
  });

  it("no aid once a drone exists (also in the depot), and less while the blueprint is on its way", () => {
    const base = newGame(T0, 0, 7, "alpha");
    expect(starterAidNeed({ ...base, generators: { miningDrone: 1 } }, rules)).toBe(0);
    expect(starterAidNeed({ ...base, generators: { heavyDrone: 1 } }, rules)).toBe(0);
    expect(starterAidNeed({ ...base, depot: { miningDrone: 1 }, generators: { miningDrone: 1 } }, rules)).toBe(0);
    const flying = { ...base, tech: { unlocked: [], probe: { node: droneNode.id, departAt: T0, returnAt: T0 + 10_000 } } };
    expect(starterAidNeed(flying, rules)).toBe(drone.cost.base);
    expect(starterAidNeed({ ...base, tech: { unlocked: [droneNode.id], probe: null } }, rules)).toBe(drone.cost.base);
  });

  it("an old save stuck without drones gets going again after loading", () => {
    const stuck = { ...newGame(T0, 0, 12345, "beta"), resources: { ...newGame(T0, 0, 12345, "beta").resources, ore: D(9) } };
    const next = step(stuck, 1000, rules);
    expect(canLaunchProbe(next, rules, droneNode)).toBe(true);
  });

  it("the arrival message is short (at most 40 words)", () => {
    const words = de["story.arrival.body"].split(/\s+/).filter(Boolean).length;
    expect(words).toBeLessThanOrEqual(40);
  });

  it("flights are planned by the core: from a field without a station they cost fuel", () => {
    const s = { ...newGame(T0, 500, 7, "alpha"), fields: { scouted: ["alpha", "beta"], active: "alpha", scouting: null } };
    const plan = planTravel(s, rules, "field:beta", T0);
    expect(plan.fuel).toBeGreaterThan(0);
  });
});
