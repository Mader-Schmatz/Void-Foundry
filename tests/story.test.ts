import { describe, expect, it } from "vitest";
import { checkStory, newGame } from "../src/core";
import { rules } from "../src/content/rules";
import { de } from "../src/content/i18n/de";

const text = (k: string) => (de as Record<string, string>)[k];

describe("story (R18, C1)", () => {
  it("every entry has a title and a body of at most 50 words", () => {
    for (const e of rules.story) {
      expect(text(e.titleKey), e.titleKey).toBeTruthy();
      const body = text(e.bodyKey);
      expect(body, e.bodyKey).toBeTruthy();
      expect(body!.split(/\s+/).filter(Boolean).length, e.bodyKey).toBeLessThanOrEqual(50);
    }
  });

  it("no outdated texts: no platform, no leaving drones at a field storage", () => {
    for (const e of rules.story) {
      const body = text(e.bodyKey)!;
      expect(body, e.bodyKey).not.toMatch(/Bauplattform|Feld mit Lager/);
    }
  });

  it("the echo arc follows goals, gate segments and jumps", () => {
    const s = newGame(0, 0, 1, "alpha");
    const ids = (x: typeof s) => checkStory(x, rules.story, 0).story.log.map((l) => l.id);
    expect(ids({ ...s, goals: { done: ["gateBlueprint"], seeded: true } })).toContain("gateBlueprint");
    expect(ids({ ...s, gate: { segment: 3, delivered: { metal: 0, crystals: 0, credits: 0 } } })).toContain("gateHalf");
    const five = ids({ ...s, meta: { ...s.meta, jumps: 5 } });
    for (const id of ["firstJump", "fragment2", "fragment3", "fragment4", "fragment5"]) expect(five).toContain(id);
    expect(ids(s)).not.toContain("firstJump");
  });
});
