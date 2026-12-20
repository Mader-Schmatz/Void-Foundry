import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SAVE_VERSION, deserialize, migrate, serialize, step } from "../src/core";
import { rules } from "../src/content/rules";

/** Every fixture save (one per format version from v16 on) must load in the current game and survive a round trip. */
const dir = new URL("./fixtures/saves/", import.meta.url);
const fixtures = readdirSync(dir)
  .map((f) => /^v(\d+)\.json$/.exec(f))
  .filter((m): m is RegExpExecArray => !!m && Number(m[1]) >= 16)
  .map((m) => ({ version: Number(m[1]), json: readFileSync(new URL(m[0], dir), "utf8") }));

describe("save fixtures", () => {
  it("there is a fixture for every version from v16 up to the one before the current", () => {
    for (let v = 16; v < SAVE_VERSION; v++) expect(fixtures.some((f) => f.version === v), `fixture v${v}`).toBe(true);
  });

  for (const f of fixtures) {
    it(`v${f.version} loads, migrates to v${SAVE_VERSION}, keeps its progress and round-trips`, () => {
      const raw = JSON.parse(f.json) as { version: number; generators: Record<string, number> };
      expect(migrate(raw).version).toBe(SAVE_VERSION);
      const s = deserialize(f.json);
      for (const [id, n] of Object.entries(raw.generators)) expect(s.generators[id]).toBe(n);
      const again = deserialize(serialize(s, s.lastTickAt));
      expect(serialize(again, s.lastTickAt)).toBe(serialize(s, s.lastTickAt));
      // The loaded game keeps running.
      expect(() => step(s, 60_000, rules)).not.toThrow();
    });
  }
});
