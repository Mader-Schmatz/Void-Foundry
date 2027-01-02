import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { currentGoal, deserialize, goalMet, newGame, updateGoals } from "../src/core";
import { rules } from "../src/content/rules";
import { de } from "../src/content/i18n/de";
import { runBot } from "./helpers/bot";

describe("goal bar (R4)", () => {
  it("every goal has a German text and a unique id; tech goals name real nodes", () => {
    const ids = new Set<string>();
    for (const g of rules.goals) {
      expect(ids.has(g.id)).toBe(false);
      ids.add(g.id);
      expect(de[g.textKey as keyof typeof de], g.textKey).toBeTruthy();
      if (g.done.kind === "tech") expect(rules.tech.some((n) => n.id === (g.done as { id: string }).id)).toBe(true);
    }
  });

  it("a new game starts with the first goal; reaching it moves on, also inside a long offline step", () => {
    const s = newGame(0, 100, 5, null);
    expect(currentGoal(s, rules)?.id).toBe("scout");
    const scouted = { ...s, fields: { ...s.fields, scouted: ["alpha"], active: "alpha" } };
    const next = updateGoals(scouted, rules);
    expect(next.goals.done).toEqual(["scout"]);
    expect(currentGoal(next, rules)?.id).toBe("flyToField");
    expect(updateGoals(next, rules)).toBe(next);
  });

  it("rewards are paid once, in order", () => {
    const s = { ...newGame(0, 0, 5, "alpha"), goals: { done: ["scout", "flyToField", "droneBlueprint"], seeded: true }, generators: { miningDrone: 1 } };
    const g = updateGoals(s, rules);
    expect(g.goals.done).toContain("firstDrone");
    expect(g.resources.ore.toNumber()).toBe(20);
    expect(updateGoals(g, rules).resources.ore.toNumber()).toBe(20);
  });

  it("old saves count goals they already met as done, without rewards", () => {
    const old = deserialize(readFileSync(new URL("./fixtures/saves/v21.json", import.meta.url), "utf8"));
    expect(old.goals.seeded).toBe(false);
    const credits = old.resources.credits.toNumber();
    const s = updateGoals(old, rules);
    expect(s.goals.seeded).toBe(true);
    expect(s.goals.done.length).toBeGreaterThan(5);
    expect(s.resources.credits.toNumber()).toBe(credits);
    expect(s.resources.ore.eq(old.resources.ore)).toBe(true);
  });

  it("the bot reaches the first ten goals in its first hour", () => {
    const r = runBot(rules, { seed: 12345, minutes: 60, actEvery: 60 });
    const at = rules.goals.findIndex((g) => !r.state.goals.done.includes(g.id));
    expect(at === -1 ? rules.goals.length : at).toBeGreaterThanOrEqual(10);
    expect(goalMet(r.state, rules, { kind: "resource", resource: "ore", amount: 0 })).toBe(true);
  });
});
