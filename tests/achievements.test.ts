import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { achievementBonus, checkAchievements, deserialize, jump, jumpStardust, jumpTargets, markAchievementsSeen, newGame, productionMultiplier, runValue, serialize, stardustFor, step, unseenAchievements, upgradeMultiplier, type GameState } from "../src/core";
import { achievements } from "../src/content/achievements";
import { de } from "../src/content/i18n/de";
import { rules } from "../src/content/rules";
import { runBot } from "./helpers/bot";

const earn = (s: GameState, ...ids: string[]): GameState => ({ ...s, meta: { ...s.meta, achievements: [...s.meta.achievements, ...ids.map((id) => ({ id, at: 0 }))] } });

describe("achievements (M11 step 3)", () => {
  it("24 achievements with unique ids, German texts, and about +35 % in all", () => {
    expect(achievements).toHaveLength(24);
    expect(new Set(achievements.map((a) => a.id)).size).toBe(24);
    for (const a of achievements) {
      expect(de[a.nameKey as keyof typeof de], a.nameKey).toBeTruthy();
      expect(de[a.descKey as keyof typeof de], a.descKey).toBeTruthy();
    }
    const sum = achievements.reduce((x, a) => x + a.bonus.value, 0);
    expect(sum).toBeGreaterThan(0.3);
    expect(sum).toBeLessThan(0.4);
  });

  it("boni add up and raise the right factor", () => {
    const s = newGame(0, 0, 5, "alpha");
    const e = earn(s, "network", "regular", "firstRock", "swarm", "firstCredits");
    expect(achievementBonus(e, rules, "production")).toBeCloseTo(0.03);
    expect(productionMultiplier(e, rules, false) / productionMultiplier(s, rules, false)).toBeCloseTo(1.03 / 1, 6);
    expect(upgradeMultiplier(e, rules, "ore") / upgradeMultiplier(s, rules, "ore")).toBeCloseTo(1.02, 6);
    expect(upgradeMultiplier(e, rules, "credits") / upgradeMultiplier(s, rules, "credits")).toBeCloseTo(1.01, 6);
    expect(achievementBonus(earn(s, "unknownId"), rules, "ore")).toBe(0);
  });

  it("are earned in the step, once, and counted as new until seen", () => {
    let s = newGame(0, 0, 5, "alpha");
    s = { ...s, generators: { ...s.generators, miningDrone: 1 } };
    s = step(s, 1000, rules);
    expect(s.meta.achievements.map((a) => a.id)).toContain("firstRock");
    expect(checkAchievements(s, rules, 0)).toBe(s);
    expect(unseenAchievements(s)).toBe(s.meta.achievements.length);
    const seen = markAchievementsSeen(s);
    expect(unseenAchievements(seen)).toBe(0);
    expect(markAchievementsSeen(seen)).toBe(seen);
  });

  it("stay through a jump; stardust boni raise the stardust of the jump", () => {
    const s0 = newGame(0, 0, 5, "alpha");
    const done = { ...s0, gate: { segment: rules.gate.length, delivered: { metal: 0, crystals: 0, credits: 0 } } };
    const s = checkAchievements(done, rules, 0);
    expect(s.meta.achievements.map((a) => a.id)).toContain("gateBuilder");
    const rich = { ...earn(s, "traveller", "strangeLight"), stats: { ...s.stats, earnedCredits: s.stats.earnedCredits.add(5e7) } };
    expect(jumpStardust(rich, rules)).toBe(Math.floor(stardustFor(runValue(rich, rules), rules) * 1.04));
    const j = jump(rich, rules, jumpTargets(rich, rules)[0]!, "normal", 0);
    expect(j.meta.achievements).toEqual(rich.meta.achievements);
  });

  it("survive save and load; a v32 save starts without and finds the earned ones again", () => {
    const s = earn(newGame(0, 0), "outing");
    expect(deserialize(serialize(s, 0)).meta.achievements).toEqual([{ id: "outing", at: 0 }]);
    const old = deserialize(readFileSync(new URL("./fixtures/saves/v32.json", import.meta.url), "utf8"));
    expect(old.meta.achievements).toEqual([]);
    const ids = step(old, 1000, rules).meta.achievements.map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining(["firstRock", "firstMelt", "firstCredits"]));
  });

  it("a normal first run earns a good part of them", () => {
    const r = runBot(rules, { seed: 7, minutes: 240, actEvery: 60 });
    const ids = r.state.meta.achievements.map((a) => a.id);
    expect(ids.length).toBeGreaterThanOrEqual(6);
    expect(achievementBonus(r.state, rules, "production")).toBeLessThanOrEqual(0.1);
  });
});

describe("statistics redesign (2026-12-29)", () => {
  it("open achievements show their progress; yes/no checks have none", async () => {
    const { achievementProgress } = await import("../src/core");
    const s = { ...newGame(0, 0, 5, "alpha"), generators: { miningDrone: 32 } };
    const swarm = achievements.find((a) => a.id === "swarm")!;
    expect(achievementProgress(s, rules, swarm.check)).toEqual({ value: 32, target: 50 });
    const zone = achievements.find((a) => a.id === "dangerZone")!;
    expect(achievementProgress(s, rules, zone.check)).toBeNull();
    const many = { ...s, generators: { miningDrone: 80 } };
    expect(achievementProgress(many, rules, swarm.check)).toEqual({ value: 50, target: 50 });
  });

  it("system records keep play time, modifier and difficulty; v33 records load without them", () => {
    const s0 = newGame(0, 0, 5, "alpha");
    const done = { ...s0, gate: { segment: rules.gate.length, delivered: { metal: 0, crystals: 0, credits: 0 } }, stats: { ...s0.stats, playMs: 7_200_000 } };
    const j = jump(done, rules, jumpTargets(done, rules)[0]!, "hard", 0);
    expect(j.meta.systems[0]).toMatchObject({ playMs: 7_200_000, modifier: "calm", difficulty: "normal" });
    expect(deserialize(serialize(j, 0)).meta.systems).toEqual(j.meta.systems);
    const old = deserialize(readFileSync(new URL("./fixtures/saves/v33.json", import.meta.url), "utf8"));
    expect(old.meta.systems).toEqual([]);
  });
});
