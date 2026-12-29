import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { D, buyModule, characterPerk, dealWith, dealsToNext, deserialize, dismissEvent, jump, jumpTargets, newGame, serialize, stepInbox, stepTrader, takeEvent, trustLevel, type GameState, type InboxItem } from "../src/core";
import { characters } from "../src/content/characters";
import { de } from "../src/content/i18n/de";
import { rules } from "../src/content/rules";

const H = 3_600_000;
function world(): GameState {
  const s = newGame(0, 0, 4711, "alpha");
  return {
    ...s,
    stations: [{ id: "s1", at: "field:alpha", containers: [] }],
    resources: { ...s.resources, ore: D(10_000), metal: D(50_000), crystals: D(1_000), credits: D(1e6) },
    stats: { ...s.stats, producedMetal: D(1e5), minedCrystals: D(1e3) },
  };
}
const offer = (s: GameState, event: string, amount = 0, id = 900): GameState => {
  const item: InboxItem = { id, event, arrivedAt: 0, expiresAt: 8 * H, amount, seed: 5 };
  return { ...s, inbox: { ...s.inbox, items: [...s.inbox.items, item] } };
};
const deals = (s: GameState, id: string, n: number): GameState => {
  for (let i = 0; i < n; i++) s = dealWith(s, rules, id, i);
  return s;
};

describe("characters (M12 step 1+2)", () => {
  it("six people with texts, five trust levels and three story entries each", () => {
    expect(characters.map((c) => c.id)).toEqual(["mara", "ilias", "henrik", "juna", "okoro", "vera"]);
    for (const c of characters) {
      for (const k of [c.nameKey, c.roleKey, c.bioKey]) expect(de[k as keyof typeof de], k).toBeTruthy();
      expect(c.trustAt).toHaveLength(5);
      expect(c.story).toHaveLength(3);
      for (const st of c.story) expect(rules.story.some((e) => e.id === st.entry && e.character === c.id), st.entry).toBe(true);
      // Everyone has at least one offer of their own, so their trust can grow.
      const own = rules.events.some((e) => e.character === c.id) || rules.vessel.traderCharacter === c.id;
      expect(own, c.id).toBe(true);
    }
    for (const e of rules.events) if (e.character) expect(characters.some((c) => c.id === e.character), e.id).toBe(true);
  });

  it("trust follows the deals, never falls, and unlocks the story step by step", () => {
    let s = world();
    expect(trustLevel(s, rules, "ilias")).toBe(0);
    s = deals(s, "ilias", 1);
    expect(trustLevel(s, rules, "ilias")).toBe(1);
    expect(s.story.log.map((l) => l.id)).toContain("ilias1");
    expect(s.story.log.map((l) => l.id)).not.toContain("ilias2");
    expect(dealsToNext(s, rules, "ilias")).toBe(2);
    s = deals(s, "ilias", 14);
    expect(trustLevel(s, rules, "ilias")).toBe(5);
    expect(dealsToNext(s, rules, "ilias")).toBeNull();
    expect(s.story.log.filter((l) => l.id.startsWith("ilias")).map((l) => l.id)).toEqual(["ilias1", "ilias2", "ilias3"]);
    // Letting offers go or staying away changes nothing.
    const away = dismissEvent(offer(s, "oreBuyer"), 900);
    expect(trustLevel(stepInbox(away, rules, 48 * H, 48 * H, 1), rules, "ilias")).toBe(5);
  });

  it("an offer of a person introduces them; taking it is a deal", () => {
    let s = world();
    for (let h = 1; h <= 30 && Object.keys(s.meta.characters).length === 0; h++) s = stepInbox(s, rules, h * H, H, 1);
    const met = Object.keys(s.meta.characters);
    expect(met.length).toBeGreaterThan(0);
    const t = takeEvent(offer(world(), "inspection"), rules, 900, {}, 10);
    expect(t.meta.characters.okoro).toEqual({ met: 10, deals: 1 });
  });

  it("better offers need trust: Ilias buys metal only from trust 2, and pays more with more trust", () => {
    const s = world();
    const pool = (st: GameState) => {
      const ids = new Set<string>();
      let x = st;
      for (let h = 1; h <= 200; h++) {
        x = stepInbox({ ...x, inbox: { ...x.inbox, items: [] } }, rules, h * H, H, 1);
        for (const i of x.inbox.items) ids.add(i.event);
      }
      return ids;
    };
    expect(pool(s).has("metalBuyer")).toBe(false);
    expect(pool(deals(s, "ilias", 3)).has("metalBuyer")).toBe(true);
    const sell = (st: GameState) => takeEvent(offer(st, "metalBuyer"), rules, 900, { share: 0.5 }, 0).resources.credits.sub(st.resources.credits).toNumber();
    expect(sell(s)).toBeCloseTo(25_000 * 5 * 1.25, 0);
    expect(sell(deals(s, "ilias", 15))).toBeCloseTo(25_000 * 5 * 1.45, 0);
  });

  it("Mara runs the trader: her offers count as deals, and with trust 5 they cost 10 % less", () => {
    let s = stepTrader(stepTrader(world(), rules, 0), rules, 46 * 60_000);
    expect(s.meta.characters.mara).toBeDefined();
    const o = s.vessel.trader!.offers[0]!;
    s = buyModule(s, o, rules, 1);
    expect(s.meta.characters.mara!.deals).toBe(1);
    expect(characterPerk(deals(s, "mara", 15), rules, "mara", "moduleDiscount")).toBeCloseTo(0.1);
    const rich = deals(world(), "mara", 15);
    const t = stepTrader(stepTrader(rich, rules, 0), rules, 46 * 60_000);
    for (const x of t.vessel.trader!.offers) expect(x.price).toBe(Math.round(rules.vessel.prices[["common", "rare", "epic"].indexOf(x.rarity)]! * 0.9));
  });

  it("Juna and Vera trade metal for cores or crystals", () => {
    const j = takeEvent(offer(world(), "passage", 300), rules, 900, {}, 0);
    expect(j.resources.computeCores.toNumber()).toBe(30);
    expect(j.resources.metal.toNumber()).toBe(49_700);
    const v = takeEvent(offer(world(), "helionBarter", 500), rules, 900, {}, 0);
    expect(v.resources.crystals.toNumber()).toBe(1_120);
  });

  it("people and trust survive save, load and the jump; v34 saves start with nobody", () => {
    const s = deals(world(), "henrik", 4);
    expect(deserialize(serialize(s, 0)).meta.characters).toEqual(s.meta.characters);
    const done = { ...s, gate: { segment: rules.gate.length, delivered: { metal: 0, crystals: 0, credits: 0 } } };
    const j = jump(done, rules, jumpTargets(done, rules)[0]!, "normal", 0);
    expect(trustLevel(j, rules, "henrik")).toBe(2);
    const old = deserialize(readFileSync(new URL("./fixtures/saves/v34.json", import.meta.url), "utf8"));
    expect(old.meta.characters).toEqual({});
  });
});
