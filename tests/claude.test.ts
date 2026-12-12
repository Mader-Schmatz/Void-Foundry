import { describe, expect, it } from "vitest";
import { applyClaudeEvents, claudeBoost, newGame, rollClaudeDay, sessionCores, softcapped, weightedTokens, type ClaudeEvent } from "../src/core";
import { claudeBalance as b } from "../src/content/balance";

const DAY = "2026-12-12";
let n = 0;
type Usage = Extract<ClaudeEvent, { kind: "usage" }>;
function usage(output: number, opts: Partial<Usage> = {}): Usage {
  n += 1;
  return {
    kind: "usage", sessionId: "s1", messageId: `m${n}`, timestamp: 0, day: DAY,
    inputTokens: 2, outputTokens: output, cacheReadTokens: 80_000, cacheCreationTokens: 2_000, stopReason: "tool_use", ...opts,
  };
}
function tool(opts: Partial<Extract<ClaudeEvent, { kind: "toolUse" }>> = {}): ClaudeEvent {
  n += 1;
  return { kind: "toolUse", sessionId: "s1", toolUseId: `t${n}`, name: "Bash", timestamp: 0, day: DAY, ...opts };
}

describe("token weighting", () => {
  it("output dominates and cache reads barely count", () => {
    const w = weightedTokens({ inputTokens: 2, outputTokens: 300, cacheReadTokens: 80_000, cacheCreationTokens: 0 }, b);
    expect(w).toBeLessThan(300 * 2);
    expect(weightedTokens({ inputTokens: 0, outputTokens: 0, cacheReadTokens: 1_000_000, cacheCreationTokens: 0 }, b)).toBeLessThan(
      weightedTokens({ inputTokens: 0, outputTokens: 1_000_000, cacheReadTokens: 0, cacheCreationTokens: 0 }, b) / 100,
    );
  });

  it("ignores negative or invalid counts", () => {
    expect(weightedTokens({ inputTokens: -5, outputTokens: Number.NaN, cacheReadTokens: 0, cacheCreationTokens: 0 }, b)).toBe(0);
  });
});

describe("cores", () => {
  it("doubling tokens does not double the cores", () => {
    expect(sessionCores(200_000, b)).toBeLessThan(2 * sessionCores(100_000, b) * 0.6);
  });

  it("softcap is continuous and strongly diminishing", () => {
    const cap = b.dailySoftcap;
    expect(softcapped(cap, cap)).toBe(cap);
    expect(softcapped(cap * 1.0001, cap)).toBeCloseTo(cap, 1);
    expect(softcapped(cap * 10, cap)).toBeLessThan(cap * 4);
  });

  it("credits cores for a session incrementally", () => {
    let s = newGame(0, 0);
    let total = 0;
    for (let i = 0; i < 50; i++) {
      const r = applyClaudeEvents(s, [usage(400)], b);
      s = r.state;
      total += r.credited;
    }
    expect(s.resources.computeCores.toNumber()).toBeCloseTo(total, 6);
    expect(s.claude.totals.sessions).toBe(1);
    expect(s.claude.totals.tokens.output).toBe(50 * 400);
    // Incremental crediting equals the closed formula for the whole session.
    const weighted = 50 * weightedTokens(usage(400), b);
    expect(total).toBeCloseTo(Math.min(sessionCores(weighted, b), softcapped(sessionCores(weighted, b), b.dailySoftcap)), 6);
  });

  it("caps the tool-call bonus per day", () => {
    const calls = Array.from({ length: 1000 }, () => tool());
    const { state } = applyClaudeEvents(newGame(0, 0), calls, b);
    expect(state.claude.totals.toolCalls).toBe(1000);
    expect(state.claude.dayRawCores).toBeCloseTo(b.toolBonusDailyCap);
  });

  it("a normal day of work lands in the +20-40 % boost range", () => {
    // Estimate: 3 sessions with ~80 responses each, ~300 output tokens per response, ~150 tool calls.
    const events: ClaudeEvent[] = [];
    for (const sessionId of ["a", "b", "c"]) for (let i = 0; i < 80; i++) events.push(usage(300, { sessionId }));
    for (let i = 0; i < 150; i++) events.push(tool());
    const { state } = applyClaudeEvents(newGame(0, 0), events, b);
    const boost = claudeBoost(state.claude, b);
    expect(boost).toBeGreaterThanOrEqual(0.2);
    expect(boost).toBeLessThanOrEqual(0.4);
  });

  it("boost never exceeds maxBoost, even with absurd activity", () => {
    const events = Array.from({ length: 2000 }, (_, i) => usage(50_000, { sessionId: `s${i}` }));
    const { state } = applyClaudeEvents(newGame(0, 0), events, b);
    expect(claudeBoost(state.claude, b)).toBeLessThan(b.maxBoost);
  });
});

describe("day change", () => {
  it("resets today's boost but keeps currency and totals", () => {
    const { state } = applyClaudeEvents(newGame(0, 0), [usage(5000)], b);
    const next = rollClaudeDay(state, "2026-12-13", b);
    expect(next.claude.dayCores).toBe(0);
    expect(next.resources.computeCores.eq(state.resources.computeCores)).toBe(true);
    expect(next.claude.totals.cores).toBe(state.claude.totals.cores);
  });

  it("drops stale sessions after the retention window", () => {
    const { state } = applyClaudeEvents(newGame(0, 0), [usage(100, { sessionId: "old" })], b);
    expect(rollClaudeDay(state, "2026-12-13", b).claude.sessions.old).toBeDefined();
    expect(rollClaudeDay(state, "2026-12-20", b).claude.sessions.old).toBeUndefined();
  });

  it("never moves the day backwards", () => {
    const { state } = applyClaudeEvents(newGame(0, 0), [usage(100)], b);
    expect(rollClaudeDay(state, "2026-12-01", b)).toBe(state);
  });
});

describe("boost affects production", () => {
  it("multiplies generator output", async () => {
    const { ratePerSecond } = await import("../src/core");
    const { rules } = await import("../src/content/rules");
    const base = { ...newGame(0, 0), generators: { miningDrone: 1 } };
    const boosted = applyClaudeEvents(base, [usage(20_000)], b).state;
    expect(ratePerSecond(boosted, rules, "ore").toNumber()).toBeGreaterThan(ratePerSecond(base, rules, "ore").toNumber());
  });
});
