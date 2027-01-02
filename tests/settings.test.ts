import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, FPS_OPTIONS, newGame, parseSettings, serializeSettings, settingsFromCandidates, step, withSettings } from "../src/core";
import { rules } from "../src/content/rules";

describe("settings", () => {
  it("default is 60 fps with background throttling; choices 30/60/120/144", () => {
    expect(DEFAULT_SETTINGS.maxFps).toBe(60);
    expect(DEFAULT_SETTINGS.throttleBackground).toBe(true);
    expect(FPS_OPTIONS).toEqual([30, 60, 120, 144]);
  });

  it("an invalid or missing value falls back to its default, the others stay", () => {
    const s = parseSettings({ maxFps: 77, textureQuality: "high", notifyWhenWaiting: true, throttleBackground: "yes", autoReserve: 0.3 });
    expect(s).toEqual({ maxFps: 60, textureQuality: "high", notifyWhenWaiting: true, throttleBackground: true, autoReserve: 0.5, animations: true });
    expect(parseSettings({ animations: false }).animations).toBe(false);
    expect(parseSettings({ animations: "nein" }).animations).toBe(true);
    expect(parseSettings({ autoReserve: 0.25 }).autoReserve).toBe(0.25);
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
  });

  it("reads the newest readable file, then backups, then defaults", () => {
    const good = serializeSettings({ ...DEFAULT_SETTINGS, maxFps: 144 });
    expect(settingsFromCandidates(["{broken", good]).maxFps).toBe(144);
    expect(settingsFromCandidates([])).toEqual(DEFAULT_SETTINGS);
  });

  it("a new game or a broken save does not change them: they are applied on top", () => {
    const mine = { ...DEFAULT_SETTINGS, maxFps: 120, textureQuality: "low" as const };
    expect(withSettings(newGame(0, 0), mine).settings).toEqual(mine);
  });

  it("production does not depend on the frame rate", () => {
    const base = { ...newGame(0, 0), generators: { miningDrone: 5 } };
    const at15 = step(withSettings(base, { maxFps: 30 }), 60_000, rules);
    const at144 = step(withSettings(base, { maxFps: 144 }), 60_000, rules);
    expect(at15.resources.ore.toNumber()).toBe(at144.resources.ore.toNumber());
  });
});
