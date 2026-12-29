import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { D, SAVE_VERSION, deserialize, migrate, newGame, pickValidSave, serialize } from "../src/core";

const v1 = readFileSync(new URL("./fixtures/saves/v1.json", import.meta.url), "utf8");

describe("savegame", () => {
  it("round-trips the current format with Decimal strings", () => {
    const s = { ...newGame(1000, 0), resources: { ore: D("1.5e300"), metal: D(2), crystals: D(0), credits: D(9), computeCores: D(3), alloy: D(0) }, generators: { miningDrone: 4 } };
    const json = serialize(s, 2000);
    expect(typeof JSON.parse(json).resources.ore).toBe("string");
    const back = deserialize(json);
    expect(back.resources.ore.eq(s.resources.ore)).toBe(true);
    expect(back.generators).toEqual({ miningDrone: 4 });
  });

  it("loads the v1 fixture", () => {
    const s = deserialize(v1);
    expect(s.resources.ore.toNumber()).toBe(123.5);
    expect(s.generators.miningDrone).toBe(3);
  });

  it("rejects saves from a newer game and invalid versions", () => {
    expect(() => migrate({ version: SAVE_VERSION + 1 })).toThrow();
    expect(() => migrate({ version: "1" })).toThrow();
  });

  it("falls back to the first valid backup", () => {
    const result = pickValidSave(["{broken", '{"version":1}', v1]);
    expect(result.usedIndex).toBe(2);
    expect(result.errors).toHaveLength(2);
  });

  it("returns null when nothing is valid", () => {
    expect(pickValidSave([]).state).toBeNull();
  });
});

describe("migration v1 -> v2", () => {
  it("adds empty Claude bookkeeping to a v1 save", () => {
    const s = deserialize(v1);
    expect(s.claude.totals.cores).toBe(0);
    expect(s.claude.sessions).toEqual({});
  });

  it("keeps Claude bookkeeping through a round trip", () => {
    const base = newGame(0, 0);
    const s = { ...base, claude: { ...base.claude, day: "2026-12-12", dayCores: 12.5, sessions: { a: { weighted: 99, lastDay: "2026-12-12" } } } };
    const back = deserialize(serialize(s, 1));
    expect(back.claude.dayCores).toBe(12.5);
    expect(back.claude.sessions.a?.weighted).toBe(99);
  });

  it("tolerates garbage in the Claude section", () => {
    const json = JSON.stringify({ ...JSON.parse(serialize(newGame(0, 0), 1)), claude: { dayCores: "x", sessions: [1] } });
    expect(deserialize(json).claude.dayCores).toBe(0);
  });
});

describe("migration v2 -> v3", () => {
  const v2 = readFileSync(new URL("./fixtures/saves/v2.json", import.meta.url), "utf8");
  it("keeps Claude data and adds default settings", () => {
    const s = deserialize(v2);
    expect(s.claude.dayCores).toBe(12.5);
    expect(s.resources.computeCores.toNumber()).toBe(12.5);
    expect(s.settings.notifyWhenWaiting).toBe(false);
  });
  it("stores the toast setting", () => {
    const s = { ...newGame(0, 0), settings: { notifyWhenWaiting: true, maxFps: 60, throttleBackground: false, textureQuality: "high" as const, autoReserve: 0.75, animations: false } };
    expect(deserialize(serialize(s, 1)).settings.textureQuality).toBe("high");
    expect(deserialize(serialize(s, 1)).settings.notifyWhenWaiting).toBe(true);
    expect(deserialize(serialize(s, 1)).settings.autoReserve).toBe(0.75);
    expect(deserialize(serialize(s, 1)).settings.animations).toBe(false);
    expect(newGame(0, 0).settings.animations).toBe(true);
  });
});

describe("migration v3 -> v4", () => {
  it("gives old saves a deterministic system seed", () => {
    const a = deserialize(v1);
    const b = deserialize(v1);
    expect(a.systemSeed).toBe(b.systemSeed);
    expect(Number.isInteger(a.systemSeed)).toBe(true);
  });
  it("round-trips the seed", () => {
    expect(deserialize(serialize(newGame(5, 0, 123456), 1)).systemSeed).toBe(123456);
  });
});

describe("migration v4 -> v5", () => {
  it("adds fields and story, skipping the intro for existing players", () => {
    const s = deserialize(v1);
    expect(s.fields.active).toBe("alpha");
    expect(s.story.introSeen).toBe(true);
    expect(s.resources.metal.toNumber()).toBe(0);
  });
  it("round-trips fields and story", () => {
    const base = newGame(0, 0);
    const s = { ...base, fields: { scouted: ["alpha", "beta"], active: "beta", scouting: { id: "gamma", doneAt: 99 } }, story: { introSeen: true, log: [{ id: "arrival", at: 1 }], read: 1 } };
    const back = deserialize(serialize(s, 1));
    expect(back.fields).toEqual(s.fields);
    expect(back.story).toEqual(s.story);
  });
});

describe("migration v5 -> v6", () => {
  it("adds empty stations and licences", () => {
    const s = deserialize(v1);
    expect(s.structures).toEqual({});
    expect(s.upgrades).toEqual([]);
    expect(s.resources.credits.toNumber()).toBe(0);
  });
  it("round-trips stations and licences", () => {
    const s = { ...newGame(0, 0), structures: { nexus: 2 }, upgrades: ["droneFirmware"] };
    const back = deserialize(serialize(s, 1));
    expect(back.structures).toEqual({ nexus: 2 });
    expect(back.upgrades).toEqual(["droneFirmware"]);
  });
});

describe("migration v7 -> v8", () => {
  it("adds performance settings with defaults", () => {
    const s = deserialize(v1);
    expect(s.settings.maxFps).toBe(60);
    expect(s.settings.throttleBackground).toBe(true);
  });
  it("an invalid frame rate falls back to the default", () => {
    const json = JSON.stringify({ ...JSON.parse(serialize(newGame(0, 0), 1)), settings: { maxFps: 999 } });
    expect(deserialize(json).settings.maxFps).toBe(60);
  });
});
