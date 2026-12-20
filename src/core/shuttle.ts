/**
 * Freight shuttles (R10): one per space station, built while docked there. Every few minutes a shuttle takes
 * goods from its station's containers into the ship's hold, as far as there is room; otherwise it waits.
 * Runs offline too. Flying there stays useful: building and upgrading still need the ship on site.
 */
import { canPay, cargoCap, dockedAt, holdRoom, pay, withStation, withdrawContainers } from "./stations";
import { stationById } from "./bays";
import type { GameRules, GameState, StorageItem } from "./types";

const GOODS: readonly StorageItem[] = ["ore", "crystals"];

export function canBuildShuttle(state: GameState, rules: GameRules, id: string): boolean {
  const st = stationById(state, id);
  const c = rules.shuttle.cost;
  return !!st && !st.shuttle && dockedAt(state, id) && canPay(state, "metal", c.metal) && canPay(state, "credits", c.credits);
}

export function buildShuttle(state: GameState, rules: GameRules, id: string, nowMs: number): GameState {
  if (!canBuildShuttle(state, rules, id)) return state;
  const c = rules.shuttle.cost;
  const paid = pay(pay(state, "metal", c.metal), "credits", c.credits);
  return withStation(paid, id, (st) => ({ ...st, shuttle: { nextAt: nowMs + rules.shuttle.minutes * 60_000 } }));
}

/** All trips due by `endMs`: each carries up to loadShare x cargo hold, split over the goods in stock. */
export function stepShuttles(state: GameState, rules: GameRules, endMs: number): GameState {
  let s = state;
  const step = rules.shuttle.minutes * 60_000;
  for (const st0 of state.stations) {
    if (!st0.shuttle || st0.shuttle.nextAt > endMs) continue;
    let nextAt = st0.shuttle.nextAt;
    let guard = 0;
    while (nextAt <= endMs && guard++ < 500) {
      let load = cargoCap(s, rules) * rules.shuttle.loadShare;
      for (const item of GOODS) {
        const st = stationById(s, st0.id)!;
        const amount = Math.min(load, holdRoom(s, rules, item));
        if (amount <= 0) continue;
        const w = withdrawContainers(st.containers, item, amount);
        if (w.taken <= 0) continue;
        load -= w.taken;
        s = withStation({ ...s, resources: { ...s.resources, [item]: s.resources[item].add(w.taken) } }, st0.id, (x) => ({ ...x, containers: w.list }));
      }
      nextAt += step;
    }
    s = withStation(s, st0.id, (x) => ({ ...x, shuttle: { nextAt } }));
  }
  return s;
}
