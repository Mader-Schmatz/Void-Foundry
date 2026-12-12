import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { D, SAVE_VERSION, deserialize, migrate, newGame, pickValidSave, serialize } from "../src/core";

const v1 = readFileSync(new URL("./fixtures/saves/v1.json", import.meta.url), "utf8");

describe("savegame", () => {
  it("round-trips the current format with Decimal strings", () => {
    const s = { ...newGame(1000, 0), resources: { ore: D("1.5e300"), computeCores: D(3) }, generators: { miningDrone: 4 } };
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
