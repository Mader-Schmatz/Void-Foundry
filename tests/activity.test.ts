import { describe, expect, it } from "vitest";
import { applyActivity, claudeStatus, emptyActivity, pruneActivity, type ActivityEvent } from "../src/core";
import { activityBalance as b } from "../src/content/balance";

const line = (timestamp: number, role: string, stopReason: string | null = null, sessionId = "s"): ActivityEvent => ({
  kind: "activity", sessionId, timestamp, role, stopReason,
});
const hook = (timestamp: number, event = "Stop", sessionId: string | null = "s"): ActivityEvent => ({
  kind: "hook", event, sessionId, notificationType: null, timestamp,
});

describe("Claude status", () => {
  it("is idle without any activity", () => {
    expect(claudeStatus(emptyActivity(), 1000, b)).toBe("idle");
  });

  it("is working while tools run", () => {
    const a = applyActivity(emptyActivity(), [line(1000, "user"), line(2000, "assistant", "tool_use")]);
    expect(claudeStatus(a, 60_000, b)).toBe("working");
  });

  it("falls back to the end_turn heuristic without hooks", () => {
    const a = applyActivity(emptyActivity(), [line(1000, "assistant", "end_turn")]);
    expect(claudeStatus(a, 1000 + b.waitingQuietMs - 1, b)).toBe("working");
    expect(claudeStatus(a, 1000 + b.waitingQuietMs, b)).toBe("waiting");
  });

  it("switches to waiting immediately on a Stop hook", () => {
    const a = applyActivity(emptyActivity(), [line(1000, "assistant", "end_turn"), hook(1100)]);
    expect(claudeStatus(a, 1200, b)).toBe("waiting");
  });

  it("a permission prompt notification means waiting, the answer means working again", () => {
    let a = applyActivity(emptyActivity(), [line(1000, "assistant", "tool_use"), hook(1500, "Notification")]);
    expect(claudeStatus(a, 1600, b)).toBe("waiting");
    a = applyActivity(a, [line(2000, "user")]);
    expect(claudeStatus(a, 2100, b)).toBe("working");
  });

  it("waiting in any session wins over working in another", () => {
    const a = applyActivity(emptyActivity(), [line(1000, "assistant", "tool_use", "a"), hook(1000, "Stop", "b")]);
    expect(claudeStatus(a, 1500, b)).toBe("waiting");
  });

  it("goes idle after a long break and forgets old sessions", () => {
    const a = applyActivity(emptyActivity(), [line(1000, "assistant", "end_turn")]);
    expect(claudeStatus(a, 1000 + b.idleAfterMs + 1, b)).toBe("idle");
    expect(pruneActivity(a, 1000 + b.idleAfterMs * 3, b).sessions).toEqual({});
  });

  it("ignores out-of-order transcript lines", () => {
    const a = applyActivity(emptyActivity(), [line(5000, "assistant", "tool_use"), line(1000, "assistant", "end_turn")]);
    expect(claudeStatus(a, 5000 + b.waitingQuietMs, b)).toBe("working");
  });
});

describe("status per project", () => {
  it("lists working and waiting projects separately, waiting first", async () => {
    const { projectStatuses } = await import("../src/core");
    const a = applyActivity(emptyActivity(), [
      { kind: "activity", sessionId: "s1", timestamp: 1000, role: "assistant", stopReason: "tool_use", project: "Void-Foundry" },
      { kind: "activity", sessionId: "s2", timestamp: 1000, role: "assistant", stopReason: "end_turn", project: "Fire-TV-Cube" },
      { kind: "hook", event: "Stop", sessionId: "s2", notificationType: null, timestamp: 1100, project: "Fire-TV-Cube" },
    ]);
    expect(projectStatuses(a, 1200, b)).toEqual([
      { project: "Fire-TV-Cube", status: "waiting", waitingSince: 1100 },
      { project: "Void-Foundry", status: "working" },
    ]);
  });
});
