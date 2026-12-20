import type { GameState, StoryEntry, StoryTrigger } from "./types";

function triggered(state: GameState, t: StoryTrigger): boolean {
  switch (t.kind) {
    case "start":
      return true;
    case "owned":
      return (state.generators[t.generator] ?? 0) >= t.count;
    case "produced":
      return (t.resource === "ore" ? state.stats.producedOre : state.stats.producedMetal).gte(t.amount);
    case "resource":
      return state.resources[t.resource].gte(t.amount);
    case "scouted":
      return state.fields.scouted.length >= t.count;
    case "structure":
      return (state.structures[t.structure] ?? 0) >= t.level;
    case "outposts":
      return Object.values(state.planets).filter((c) => c.outpost > 0).length >= t.count;
    case "visits":
      return state.station.visits >= t.count;
    case "stations":
      return state.stations.length >= t.count;
    case "aid":
      return state.stats.aid > 0;
    case "goal":
      return state.goals.done.includes(t.id);
    case "gate":
      return state.gate.segment >= t.segments;
    case "jumps":
      return state.meta.jumps >= t.count;
    case "manual":
      return false;
  }
}

/** Unlocks log entries whose trigger is met. Returns the same object if nothing changed. */
export function checkStory(state: GameState, entries: readonly StoryEntry[], nowMs: number): GameState {
  const known = new Set(state.story.log.map((l) => l.id));
  const fresh = entries.filter((e) => !known.has(e.id) && triggered(state, e.trigger));
  if (fresh.length === 0) return state;
  return { ...state, story: { ...state.story, log: [...state.story.log, ...fresh.map((e) => ({ id: e.id, at: nowMs }))] } };
}

/** Adds a log entry now (events, expeditions); nothing if it is already there. */
export function addStory(state: GameState, id: string, nowMs: number): GameState {
  if (state.story.log.some((l) => l.id === id)) return state;
  return { ...state, story: { ...state.story, log: [...state.story.log, { id, at: nowMs }] } };
}

export function markStoryRead(state: GameState): GameState {
  if (state.story.read === state.story.log.length && state.story.introSeen) return state;
  return { ...state, story: { ...state.story, introSeen: true, read: state.story.log.length } };
}

export function unreadCount(state: GameState): number {
  return Math.max(0, state.story.log.length - state.story.read);
}

/** Marks the next unread entry as read (logbook popups show entries one by one). */
export function readNextStory(state: GameState): GameState {
  if (state.story.read >= state.story.log.length) return state.story.introSeen ? state : { ...state, story: { ...state.story, introSeen: true } };
  return { ...state, story: { ...state.story, introSeen: true, read: state.story.read + 1 } };
}
