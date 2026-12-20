import { describe, expect, it } from "vitest";
import { rules } from "../src/content/rules";
import { runBot } from "./helpers/bot";

/** Plays the game with a greedy test player and checks the pacing stays in its corridors. */
describe("game flow", () => {
  it("an active player (acting every minute) gets going on a normal world", () => {
    const r = runBot(rules, { seed: 12345, minutes: 60, actEvery: 60 });
    expect(r.stuck).toBe(false);
    expect(r.events["gen:miningDrone"]).toBeLessThan(6);
    expect(r.events["gen:refinery"]).toBeLessThan(15);
    expect(r.events["station:1"]).toBeLessThan(25);
  }, 60_000);
});
