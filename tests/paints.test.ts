import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buyPaint, canBuyPaint, currentPaint, deserialize, jump, jumpTargets, newGame, selectPaint, serialize, type GameState } from "../src/core";
import { de } from "../src/content/i18n/de";
import { paints } from "../src/content/paints";
import { rules } from "../src/content/rules";

const rich = (stardust: number): GameState => {
  const s = newGame(0, 0, 4711, "alpha");
  return { ...s, meta: { ...s.meta, stardust, stardustTotal: stardust } };
};

describe("ship paints (M13)", () => {
  it("everyone starts in the free Aurex paint; every paint has a name and valid colours", () => {
    const s = newGame(0, 0, 1, "alpha");
    expect(currentPaint(s, rules).id).toBe("aurex");
    expect(paints[0]!.cost).toBe(0);
    for (const p of paints) {
      expect(de[p.nameKey as keyof typeof de], p.id).toBeTruthy();
      for (const c of [p.hull, p.stripe, p.trim]) expect(c).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(new Set(paints.map((p) => p.id)).size).toBe(paints.length);
  });

  it("buying takes from the balance only, puts the paint on, and cannot happen twice", () => {
    const cost = paints.find((p) => p.id === "graphite")!.cost;
    let s = rich(cost - 1);
    expect(canBuyPaint(s, rules, "graphite")).toBe(false);
    expect(buyPaint(s, rules, "graphite")).toBe(s);
    s = rich(cost + 5);
    s = buyPaint(s, rules, "graphite");
    expect(s.meta.stardust).toBe(5);
    expect(s.meta.stardustTotal).toBe(cost + 5);
    expect(currentPaint(s, rules).id).toBe("graphite");
    expect(canBuyPaint(s, rules, "graphite")).toBe(false);
  });

  it("switching between owned paints is free; unowned ones cannot be put on", () => {
    let s = buyPaint(rich(100), rules, "cobalt");
    s = selectPaint(s, rules, "aurex");
    expect(s.meta.paint).toBe("aurex");
    expect(s.meta.stardust).toBe(100 - paints.find((p) => p.id === "cobalt")!.cost);
    expect(selectPaint(s, rules, "obsidian").meta.paint).toBe("aurex");
    expect(selectPaint(s, rules, "cobalt").meta.paint).toBe("cobalt");
  });

  it("paints survive the jump and a save round trip", () => {
    let s = buyPaint(rich(100), rules, "sage");
    s = { ...s, gate: { segment: rules.gate.length, delivered: { metal: 0, crystals: 0, credits: 0 } } };
    const after = jump(s, rules, jumpTargets(s, rules)[0]!, "normal", 1000);
    expect(after.meta.paints).toContain("sage");
    expect(after.meta.paint).toBe("sage");
    const back = deserialize(serialize(after, 2000));
    expect(back.meta.paints).toEqual(after.meta.paints);
    expect(back.meta.paint).toBe("sage");
  });

  it("v36 saves get the Aurex paint; a save naming an unowned paint falls back to it", () => {
    const old = deserialize(readFileSync(new URL("./fixtures/saves/v36.json", import.meta.url), "utf8"));
    expect(old.meta.paints).toEqual(["aurex"]);
    expect(old.meta.paint).toBe("aurex");
    const raw = JSON.parse(serialize(old, 1)) as { meta: { paint: string; paints: unknown[] } };
    raw.meta.paint = "obsidian";
    raw.meta.paints = ["aurex", 5, "aurex"];
    const bad = deserialize(JSON.stringify(raw));
    expect(bad.meta.paint).toBe("aurex");
    expect(bad.meta.paints).toEqual(["aurex"]);
  });
});
