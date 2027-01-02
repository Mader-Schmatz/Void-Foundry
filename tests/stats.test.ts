import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { D, HISTORY_DAYS, applyClaudeEvents, countAction, deserialize, fulfilContract, jump, jumpTargets, newGame, recordClaudeTime, serialize, step, totalCounts, type ClaudeEvent, type GameState } from "../src/core";
import { rules } from "../src/content/rules";

let n = 0;
const usage = (day: string, session = "s1", output = 100): ClaudeEvent => ({
  kind: "usage", sessionId: session, messageId: `m${++n}`, timestamp: 0, day, inputTokens: 10, outputTokens: output, cacheReadTokens: 1000, cacheCreationTokens: 50, stopReason: null,
});
const tool = (day: string): ClaudeEvent => ({ kind: "toolUse", sessionId: "s1", toolUseId: `t${++n}`, name: "Bash", timestamp: 0, day });

describe("coding history (M11 step 1)", () => {
  it("counts tokens by type, tool calls and sessions per day; a session counts once per day", () => {
    const s = applyClaudeEvents(newGame(0, 0), [usage("2026-12-20"), usage("2026-12-20"), usage("2026-12-20", "s2"), tool("2026-12-20"), usage("2026-12-21")], rules.claude).state;
    const h = s.claude.history;
    expect(h.map((d) => d.day)).toEqual(["2026-12-20", "2026-12-21"]);
    expect(h[0]!.tokens).toEqual({ input: 30, output: 300, cacheRead: 3000, cacheCreation: 150 });
    expect(h[0]!.sessions).toBe(2);
    expect(h[0]!.toolCalls).toBe(1);
    expect(h[1]!.sessions).toBe(1);
    expect(s.claude.activeDays).toBe(2);
  });

  it("keeps the newest 90 days; the days ever active keep counting", () => {
    let s = newGame(0, 0);
    const days = Array.from({ length: 100 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10));
    s = applyClaudeEvents(s, days.map((d) => usage(d)), rules.claude).state;
    expect(s.claude.history).toHaveLength(HISTORY_DAYS);
    expect(s.claude.history[0]!.day).toBe(days[10]);
    expect(s.claude.activeDays).toBe(100);
  });

  it("time by status: working and waiting, no idle time and no long gaps", () => {
    let s = newGame(0, 0);
    s = recordClaudeTime(s, "working", 30_000, "2026-12-27");
    s = recordClaudeTime(s, "waiting", 10_000, "2026-12-27");
    s = recordClaudeTime(s, "idle", 10_000, "2026-12-27");
    s = recordClaudeTime(s, "working", 3_600_000, "2026-12-27");
    expect(s.claude.history[0]).toMatchObject({ workingMs: 30_000, waitingMs: 10_000 });
  });

  it("survives save and load; v31 saves start with an empty history", () => {
    const s = applyClaudeEvents(newGame(0, 0), [usage("2026-12-20")], rules.claude).state;
    expect(deserialize(serialize(s, 0)).claude.history).toEqual(s.claude.history);
    const old = deserialize(readFileSync(new URL("./fixtures/saves/v31.json", import.meta.url), "utf8"));
    expect(old.claude.history).toEqual([]);
    expect(old.counters.expeditions).toBe(0);
    expect(old.meta.lifetime.counts.actions).toBe(0);
  });
});

describe("game counters (M11 step 1)", () => {
  it("contracts, actions and energy time count in this system; a jump adds them to the totals", () => {
    let s: GameState = newGame(0, 0, 5, "alpha");
    const c = { id: 7, from: "aurex" as const, resource: "ore" as const, amount: 10, reward: { resource: "credits" as const, amount: 100 }, expiresAt: 1e12 };
    s = { ...s, resources: { ...s.resources, ore: D(100) }, station: { ...s.station, accepted: [c], visits: 12.7 } };
    s = fulfilContract(s, 7);
    s = countAction(countAction(s));
    expect(s.counters.contracts).toBe(1);
    expect(s.counters.actions).toBe(2);
    expect(totalCounts(s)).toMatchObject({ contracts: 1, actions: 2, visitors: 12 });
    const done = { ...s, gate: { segment: rules.gate.length, delivered: { metal: 0, crystals: 0, credits: 0 } } };
    const j = jump(done, rules, jumpTargets(done, rules)[0]!, "normal", 0);
    expect(j.counters.contracts).toBe(0);
    expect(totalCounts(j)).toMatchObject({ contracts: 1, actions: 2, visitors: 12 });
  });

  it("energy streak: grows while there is enough energy for something that needs it", () => {
    const s0 = newGame(0, 0, 5, "alpha");
    const s: GameState = {
      ...s0,
      generators: { refinery: 1, solarArray: 5 },
      bays: { "ship:slot:0": { kind: "refinery", level: 1, target: null }, "ship:solar:0": { kind: "solarArray", level: 5, target: null } },
    };
    const later = step(s, 30 * 60_000, rules);
    expect(later.counters.energyOkMs).toBe(30 * 60_000);
    expect(later.counters.bestEnergyOkMs).toBe(30 * 60_000);
  });
});

describe("coding views (M11 step 2)", () => {
  it("sums today, 7 days, this month and total; the month chart has every day", async () => {
    const { codingSummary, monthDays } = await import("../src/core");
    const s = applyClaudeEvents(newGame(0, 0), [usage("2026-11-29"), usage("2026-12-21"), usage("2026-12-26"), usage("2026-12-27"), usage("2026-12-27")], rules.claude).state;
    const out = (r: "day" | "week" | "month" | "total") => codingSummary(s.claude, "2026-12-27", r).tokens.output;
    expect([out("day"), out("week"), out("month"), out("total")]).toEqual([200, 400, 400, 500]);
    expect(codingSummary(recordClaudeTime(s, "waiting", 5000, "2026-12-27").claude, "2026-12-27", "total").waitingMs).toBe(5000);
    const nov = monthDays(s.claude, "2026-11");
    expect(nov).toHaveLength(30);
    expect(nov[28]!.tokens.output).toBe(100);
    expect(monthDays(s.claude, "2027-02")).toHaveLength(28);
  });
});
