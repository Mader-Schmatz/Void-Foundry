import { D } from "./decimal";
import type { GameState } from "./types";

/**
 * Claude Code activity as delivered by the transcript watcher.
 * The watcher already deduplicates by message id / tool_use id.
 */
export type ClaudeEvent =
  | {
      kind: "usage";
      sessionId: string;
      messageId: string;
      timestamp: number;
      /** Local calendar day (YYYY-MM-DD), filled in by the bridge so the core stays timezone-free. */
      day: string;
      inputTokens: number;
      outputTokens: number;
      cacheReadTokens: number;
      cacheCreationTokens: number;
      stopReason: string | null;
    }
  | { kind: "toolUse"; sessionId: string; toolUseId: string; name: string; timestamp: number; day: string };

export interface ClaudeBalance {
  weights: { output: number; input: number; cacheCreation: number; cacheRead: number };
  /** cores per session = coresPerLog * log10(1 + weightedTokens). */
  coresPerLog: number;
  /** Above this many cores per day, gains shrink logarithmically. */
  dailySoftcap: number;
  toolBonusPerCall: number;
  toolBonusDailyCap: number;
  /** Production boost from cores earned today: maxBoost * c / (c + boostHalfPoint). */
  maxBoost: number;
  boostHalfPoint: number;
  /** Sessions not seen for this many days are dropped from the per-session table. */
  sessionRetentionDays: number;
}

export interface TokenTotals {
  input: number;
  output: number;
  cacheRead: number;
  cacheCreation: number;
}

export interface ClaudeState {
  day: string;
  /** Cores earned today before the softcap (session log values + tool bonus). */
  dayRawCores: number;
  dayToolCalls: number;
  /** Cores credited today after the softcap. Drives the production boost. */
  dayCores: number;
  sessions: Record<string, { weighted: number; lastDay: string }>;
  totals: { tokens: TokenTotals; toolCalls: number; sessions: number; cores: number; workingMs: number; waitingMs: number };
  /** Daily values for the statistics (M11): the last `HISTORY_DAYS` days, oldest first. */
  history: CodingDay[];
  /** Days with any Claude activity, ever (not limited by the history). */
  activeDays: number;
}

/** One calendar day of coding: shown only, never rewarded by amount (CLAUDE.md rule 4). */
export interface CodingDay {
  day: string;
  tokens: TokenTotals;
  toolCalls: number;
  /** Sessions active that day. */
  sessions: number;
  /** Time the status bar said "Claude arbeitet" (the player's waiting time) and "wartet auf dich". */
  workingMs: number;
  waitingMs: number;
}

/** About three months: enough for monthly views, small enough for the JSON save. */
export const HISTORY_DAYS = 90;

export const emptyCodingDay = (day: string): CodingDay => ({ day, tokens: { input: 0, output: 0, cacheRead: 0, cacheCreation: 0 }, toolCalls: 0, sessions: 0, workingMs: 0, waitingMs: 0 });

/** Changes one day's bucket (created if new; history trimmed to the newest HISTORY_DAYS days). */
export function withDay(c: ClaudeState, day: string, fn: (d: CodingDay) => CodingDay): ClaudeState {
  const i = c.history.findIndex((d) => d.day === day);
  if (i >= 0) {
    const history = [...c.history];
    history[i] = fn(history[i]!);
    return { ...c, history };
  }
  // A day older than everything kept is not stored any more (only the totals count it).
  if (c.history.length >= HISTORY_DAYS && day < c.history[0]!.day) return c;
  const history = [...c.history, fn(emptyCodingDay(day))].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0)).slice(-HISTORY_DAYS);
  return { ...c, history, activeDays: c.activeDays + 1 };
}

export function emptyClaudeState(): ClaudeState {
  return {
    day: "",
    dayRawCores: 0,
    dayToolCalls: 0,
    dayCores: 0,
    sessions: {},
    totals: { tokens: { input: 0, output: 0, cacheRead: 0, cacheCreation: 0 }, toolCalls: 0, sessions: 0, cores: 0, workingMs: 0, waitingMs: 0 },
    history: [],
    activeDays: 0,
  };
}

export function weightedTokens(e: Pick<Extract<ClaudeEvent, { kind: "usage" }>, "inputTokens" | "outputTokens" | "cacheReadTokens" | "cacheCreationTokens">, b: ClaudeBalance): number {
  const w = b.weights;
  return (
    safe(e.outputTokens) * w.output +
    safe(e.inputTokens) * w.input +
    safe(e.cacheCreationTokens) * w.cacheCreation +
    safe(e.cacheReadTokens) * w.cacheRead
  );
}

function safe(n: number): number {
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function sessionCores(weighted: number, b: ClaudeBalance): number {
  return b.coresPerLog * Math.log10(1 + Math.max(0, weighted));
}

/** Linear up to the softcap, then logarithmic: doubling activity never doubles the reward. */
export function softcapped(raw: number, cap: number): number {
  if (raw <= cap) return raw;
  return cap * (1 + Math.log(raw / cap));
}

export function claudeBoost(c: ClaudeState, b: ClaudeBalance): number {
  const cores = Math.max(0, c.dayCores);
  return (b.maxBoost * cores) / (cores + b.boostHalfPoint);
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
}

function rollDay(c: ClaudeState, day: string, b: ClaudeBalance): ClaudeState {
  if (day <= c.day) return c;
  const sessions: ClaudeState["sessions"] = {};
  for (const [id, s] of Object.entries(c.sessions)) {
    if (daysBetween(s.lastDay, day) <= b.sessionRetentionDays) sessions[id] = s;
  }
  return { ...c, day, dayRawCores: 0, dayToolCalls: 0, dayCores: 0, sessions };
}

/**
 * Applies watcher events. Returns the new state and the cores credited.
 * Events of an earlier day than the current one still count for stats, but are credited at today's softcap.
 */
export function applyClaudeEvents(state: GameState, events: readonly ClaudeEvent[], b: ClaudeBalance): { state: GameState; credited: number } {
  let c = state.claude;
  let credited = 0;

  for (const e of events) {
    c = rollDay(c, e.day, b);
    let rawGain: number;
    const tokens = { ...c.totals.tokens };
    let { toolCalls, sessions: sessionCount } = c.totals;
    let dayToolCalls = c.dayToolCalls;
    let sessions = c.sessions;

    if (e.kind === "usage") {
      const prev = sessions[e.sessionId];
      // A session counts once per day it is active.
      const newToday = !prev || prev.lastDay < e.day;
      c = withDay(c, e.day, (d) => ({
        ...d,
        sessions: d.sessions + (newToday ? 1 : 0),
        tokens: { input: d.tokens.input + safe(e.inputTokens), output: d.tokens.output + safe(e.outputTokens), cacheRead: d.tokens.cacheRead + safe(e.cacheReadTokens), cacheCreation: d.tokens.cacheCreation + safe(e.cacheCreationTokens) },
      }));
      if (!prev) sessionCount += 1;
      const before = prev?.weighted ?? 0;
      const after = before + weightedTokens(e, b);
      rawGain = sessionCores(after, b) - sessionCores(before, b);
      sessions = { ...sessions, [e.sessionId]: { weighted: after, lastDay: e.day > (prev?.lastDay ?? "") ? e.day : (prev?.lastDay ?? e.day) } };
      tokens.input += safe(e.inputTokens);
      tokens.output += safe(e.outputTokens);
      tokens.cacheRead += safe(e.cacheReadTokens);
      tokens.cacheCreation += safe(e.cacheCreationTokens);
    } else {
      c = withDay(c, e.day, (d) => ({ ...d, toolCalls: d.toolCalls + 1 }));
      toolCalls += 1;
      const bonusBefore = Math.min(dayToolCalls * b.toolBonusPerCall, b.toolBonusDailyCap);
      dayToolCalls += 1;
      const bonusAfter = Math.min(dayToolCalls * b.toolBonusPerCall, b.toolBonusDailyCap);
      rawGain = bonusAfter - bonusBefore;
    }

    const dayRawCores = c.dayRawCores + rawGain;
    const gain = softcapped(dayRawCores, b.dailySoftcap) - softcapped(c.dayRawCores, b.dailySoftcap);
    credited += gain;
    c = {
      ...c,
      dayRawCores,
      dayToolCalls,
      dayCores: c.dayCores + gain,
      sessions,
      totals: { ...c.totals, tokens, toolCalls, sessions: sessionCount, cores: c.totals.cores + gain },
    };
  }

  if (credited === 0 && c === state.claude) return { state, credited };
  return {
    state: {
      ...state,
      claude: c,
      resources: { ...state.resources, computeCores: state.resources.computeCores.add(D(credited)) },
    },
    credited,
  };
}

/** Starts a new day without activity (resets today's boost). */
export function rollClaudeDay(state: GameState, day: string, b: ClaudeBalance): GameState {
  const c = rollDay(state.claude, day, b);
  return c === state.claude ? state : { ...state, claude: c };
}

/**
 * Counts time by the status bar's state (only while the game runs; the watcher cannot tell it afterwards).
 * Long gaps (sleep, clock jumps) are not counted.
 */
export function recordClaudeTime(state: GameState, status: "idle" | "working" | "waiting", dtMs: number, day: string): GameState {
  if (status === "idle" || !(dtMs > 0) || dtMs > 60_000) return state;
  const c = withDay(state.claude, day, (d) => (status === "working" ? { ...d, workingMs: d.workingMs + dtMs } : { ...d, waitingMs: d.waitingMs + dtMs }));
  const t = c.totals;
  const totals = status === "working" ? { ...t, workingMs: t.workingMs + dtMs } : { ...t, waitingMs: t.waitingMs + dtMs };
  return { ...state, claude: { ...c, totals } };
}

export type CodingRange = "day" | "week" | "month" | "total";

/** Sums for the statistics window: today, the last 7 days, this calendar month, or everything. */
export function codingSummary(c: ClaudeState, today: string, range: CodingRange): Omit<CodingDay, "day"> {
  if (range === "total") {
    const t = c.totals;
    return { tokens: { ...t.tokens }, toolCalls: t.toolCalls, sessions: t.sessions, workingMs: t.workingMs, waitingMs: t.waitingMs };
  }
  const weekStart = new Date(Date.parse(today) - 6 * 86_400_000).toISOString().slice(0, 10);
  const inRange = (d: string) => (range === "day" ? d === today : range === "week" ? d >= weekStart && d <= today : d.slice(0, 7) === today.slice(0, 7) && d <= today);
  const sum = emptyCodingDay(today);
  for (const d of c.history) {
    if (!inRange(d.day)) continue;
    sum.tokens.input += d.tokens.input;
    sum.tokens.output += d.tokens.output;
    sum.tokens.cacheRead += d.tokens.cacheRead;
    sum.tokens.cacheCreation += d.tokens.cacheCreation;
    sum.toolCalls += d.toolCalls;
    sum.sessions += d.sessions;
    sum.workingMs += d.workingMs;
    sum.waitingMs += d.waitingMs;
  }
  const { day: _day, ...rest } = sum;
  void _day;
  return rest;
}

/** The days of a calendar month ("YYYY-MM") with their values (empty days included), for the month chart. */
export function monthDays(c: ClaudeState, month: string): CodingDay[] {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => {
    const day = `${month}-${String(i + 1).padStart(2, "0")}`;
    return c.history.find((d) => d.day === day) ?? emptyCodingDay(day);
  });
}
