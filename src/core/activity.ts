/**
 * "Claude arbeitet / wartet auf dich" from transcript activity and hook events.
 * Pure and not saved: the status only describes the present.
 */

export type ActivityEvent =
  | { kind: "activity"; sessionId: string; timestamp: number; role: string; stopReason: string | null; project?: string | null }
  | { kind: "hook"; event: string; sessionId: string | null; notificationType: string | null; timestamp: number; project?: string | null };

export type ClaudeStatus = "idle" | "working" | "waiting";

interface SessionActivity {
  /** Folder name of the Claude Code project, if known. */
  project: string | null;
  lastActivityAt: number;
  /** Last assistant line ended the turn (stop_reason "end_turn"). */
  turnEnded: boolean;
  /** A Stop/Notification hook arrived after the last transcript line. */
  hookWaiting: boolean;
  /** Time of the last signal that Claude is waiting. */
  waitingSince: number;
}

export interface ActivityState {
  sessions: Record<string, SessionActivity>;
}

export interface ActivityBalance {
  /** Fallback without hooks: quiet time after an end_turn before we call it "waiting". */
  waitingQuietMs: number;
  /** Without any activity for this long, the status disappears. */
  idleAfterMs: number;
}

export const emptyActivity = (): ActivityState => ({ sessions: {} });

const fresh = (): SessionActivity => ({ project: null, lastActivityAt: 0, turnEnded: false, hookWaiting: false, waitingSince: 0 });

export function applyActivity(state: ActivityState, events: readonly ActivityEvent[]): ActivityState {
  const sessions = { ...state.sessions };
  for (const e of events) {
    if (e.kind === "activity") {
      const s = { ...(sessions[e.sessionId] ?? fresh()) };
      if (e.project) s.project = e.project;
      if (e.timestamp < s.lastActivityAt) continue;
      s.lastActivityAt = e.timestamp;
      if (e.role === "assistant") {
        s.turnEnded = e.stopReason === "end_turn";
        if (s.turnEnded) s.waitingSince = e.timestamp;
      } else {
        s.turnEnded = false;
      }
      if (s.hookWaiting && e.timestamp > s.waitingSince) s.hookWaiting = false;
      sessions[e.sessionId] = s;
    } else if (e.event === "Stop" || e.event === "Notification") {
      const id = e.sessionId ?? "unknown";
      const s = { ...(sessions[id] ?? fresh()) };
      if (e.project) s.project = e.project;
      s.hookWaiting = true;
      s.waitingSince = Math.max(s.waitingSince, e.timestamp);
      s.lastActivityAt = Math.max(s.lastActivityAt, e.timestamp);
      sessions[id] = s;
    }
  }
  return { sessions };
}

function sessionStatus(s: SessionActivity, now: number, b: ActivityBalance): ClaudeStatus {
  if (now - s.lastActivityAt > b.idleAfterMs) return "idle";
  if (s.hookWaiting) return "waiting";
  if (s.turnEnded && now - s.lastActivityAt >= b.waitingQuietMs) return "waiting";
  return "working";
}

const RANK: Record<ClaudeStatus, number> = { idle: 0, working: 1, waiting: 2 };

export interface ProjectStatus {
  project: string;
  status: ClaudeStatus;
  /** While waiting: since when the project has been waiting for the player. */
  waitingSince?: number;
}

/** Status per project (several sessions of one project are merged). Waiting first, then working. */
export function projectStatuses(state: ActivityState, now: number, b: ActivityBalance): ProjectStatus[] {
  const byProject = new Map<string, ProjectStatus>();
  for (const s of Object.values(state.sessions)) {
    const st = sessionStatus(s, now, b);
    if (st === "idle") continue;
    const name = s.project ?? "Claude Code";
    const prev = byProject.get(name);
    const since = st === "waiting" ? s.waitingSince || s.lastActivityAt : undefined;
    if (!prev || RANK[st] > RANK[prev.status]) byProject.set(name, since === undefined ? { project: name, status: st } : { project: name, status: st, waitingSince: since });
    else if (st === "waiting" && prev.status === "waiting" && since !== undefined) prev.waitingSince = Math.min(prev.waitingSince ?? since, since);
  }
  return [...byProject.values()].sort((a, b2) => RANK[b2.status] - RANK[a.status] || a.project.localeCompare(b2.project));
}

/** Waiting beats working: the useful news is that some session needs the player. */
export function claudeStatus(state: ActivityState, now: number, b: ActivityBalance): ClaudeStatus {
  let result: ClaudeStatus = "idle";
  for (const s of Object.values(state.sessions)) {
    const st = sessionStatus(s, now, b);
    if (st === "waiting") return "waiting";
    if (st === "working") result = "working";
  }
  return result;
}

/** Drops sessions that have been idle for a long time. */
export function pruneActivity(state: ActivityState, now: number, b: ActivityBalance): ActivityState {
  const sessions: ActivityState["sessions"] = {};
  for (const [id, s] of Object.entries(state.sessions)) if (now - s.lastActivityAt <= b.idleAfterMs * 2) sessions[id] = s;
  return { sessions };
}
