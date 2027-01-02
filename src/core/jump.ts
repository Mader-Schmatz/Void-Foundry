import { achievementBonus } from "./achievements";
import { gateComplete } from "./gate";
import { hasPerk, lifetimeTotals, runValue, shopEffect, stardustFor } from "./prestige";
import { createRng, hashSeed } from "./rng";
import { newGame } from "./step";
import type { Difficulty, GameRules, GameState } from "./types";

export interface JumpTarget {
  seed: number;
  modifier: string;
}

/** How many systems the gate offers. */
export const JUMP_CHOICES = 3;

/**
 * The systems the gate can reach: reproducible from the old seed and the number of jumps, each with a different
 * modifier (the first jump always offers the calm system too, so nobody is forced into a modifier).
 */
export function jumpTargets(state: GameState, rules: GameRules): JumpTarget[] {
  const rng = createRng(hashSeed(state.systemSeed ^ Math.imul(state.meta.jumps + 1, 0x9e3779b1)));
  const pool = [...rules.systems];
  const picks: JumpTarget[] = [];
  if (state.meta.jumps === 0 && pool[0]) picks.push({ seed: hashSeed(rng() * 0xffffffff), modifier: pool.shift()!.id });
  while (picks.length < JUMP_CHOICES && pool.length > 0) {
    const m = pool.splice(Math.floor(rng() * pool.length), 1)[0]!;
    picks.push({ seed: hashSeed(rng() * 0xffffffff), modifier: m.id });
  }
  return picks;
}

/** Stardust the jump would bring now (the value keeps growing while the player waits). */
export const jumpStardust = (state: GameState, rules: GameRules): number =>
  Math.floor(stardustFor(runValue(state, rules), rules) * (1 + achievementBonus(state, rules, "stardust") + leftoverBonus(state, rules)));

/**
 * Credits left at the jump add a little to the stardust (M14, Julian 2026-12-29), on a log scale, so saving is
 * never wrong and spending is never wrong either (the run value counts earned credits, not the balance).
 */
export function leftoverBonus(state: GameState, rules: GameRules): number {
  const l = rules.prestige.leftover;
  const credits = Math.max(0, state.resources.credits.toNumber());
  return Math.min(l.max, l.perLog * Math.log10(1 + credits / l.unit));
}

/**
 * Jumps through the finished gate into the chosen system with the chosen difficulty. Kept (C5): stardust and
 * history, lifetime counters, Claude data, settings, installed ship modules and the log. Everything else starts
 * anew; what is under way (probe, survey, flight) stays behind. Same object if the gate is not finished.
 */
export function jump(state: GameState, rules: GameRules, target: JumpTarget, difficulty: Difficulty, nowMs: number): GameState {
  if (!gateComplete(state, rules) || !rules.systems.some((m) => m.id === target.modifier)) return state;
  const value = runValue(state, rules);
  // Stardust from uncollected expedition results comes along; the rest of a result belongs to this system.
  const pending = state.inbox.items.reduce((a, i) => a + (i.loot?.stardust ?? 0), 0);
  const stardust = jumpStardust(state, rules) + pending;
  const fresh = newGame(nowMs, rules.difficulty[difficulty].startingOre + shopEffect(state, rules, "startOre"), target.seed, null, difficulty);
  const meta = {
    ...state.meta,
    stardust: state.meta.stardust + stardust,
    stardustTotal: state.meta.stardustTotal + stardust,
    jumps: state.meta.jumps + 1,
    systems: [...state.meta.systems, { seed: state.systemSeed, value, stardust, at: nowMs, playMs: state.stats.playMs, modifier: state.modifier, difficulty: state.difficulty }],
    lifetime: lifetimeTotals(state),
  };
  return withStartPerks({
    ...fresh,
    modifier: target.modifier,
    claude: state.claude,
    settings: state.settings,
    story: state.story,
    vessel: { ...fresh.vessel, modules: state.vessel.modules },
    // The expedition ship is rebuilt in the new system; its modules wait for it. A running mission ends here.
    expedition: { ...fresh.expedition, modules: state.expedition.modules },
    meta,
  }, rules);
}

/** Start perks of a new system by all stardust earned: blueprints of the first tiers, the first drones. */
export function withStartPerks(state: GameState, rules: GameRules): GameState {
  let s = state;
  const tier = hasPerk(s, rules, "startTier")?.value ?? 0;
  const drones = hasPerk(s, rules, "startDrones")?.value ?? 0;
  const unlocked = new Set(s.tech.unlocked);
  for (const n of rules.tech) if (n.tier <= tier) unlocked.add(n.id);
  const droneNode = rules.tech.find((n) => n.unlocks.kind === "generator" && n.unlocks.id === "miningDrone");
  if (drones > 0 && droneNode) unlocked.add(droneNode.id);
  if (unlocked.size !== s.tech.unlocked.length) s = { ...s, tech: { ...s.tech, unlocked: rules.tech.filter((n) => unlocked.has(n.id)).map((n) => n.id) } };
  if (drones > 0) s = { ...s, generators: { ...s.generators, miningDrone: (s.generators.miningDrone ?? 0) + drones } };
  return s;
}
