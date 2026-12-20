import { meetsRequirement } from "./production";
import type { GameRules, GameState, TechNode, TechUnlock } from "./types";
import { probeTimeFactor } from "./prestige";

export function isTechUnlocked(state: GameState, id: string): boolean {
  return state.tech.unlocked.includes(id);
}

/** Node that grants this unlock, if the tree has one. */
export function nodeFor(rules: GameRules, match: (u: TechUnlock) => boolean): TechNode | undefined {
  return rules.tech.find((n) => match(n.unlocks));
}

/** True if nothing in the tree gates it, or its node is unlocked. */
export function techAllows(state: GameState, rules: GameRules, match: (u: TechUnlock) => boolean): boolean {
  const node = nodeFor(rules, match);
  return !node || isTechUnlocked(state, node.id);
}

export function probeSeconds(rules: GameRules, node: TechNode): number {
  const table = rules.probeSeconds;
  return table[Math.min(node.tier, table.length) - 1] ?? 10;
}

/** All prerequisites unlocked (the node may still be too expensive). */
export function techReachable(state: GameState, node: TechNode): boolean {
  return !isTechUnlocked(state, node.id) && node.prerequisites.every((p) => isTechUnlocked(state, p));
}

/** What the probe has to carry, after the difficulty factor. */
export function techCost(state: GameState, rules: GameRules, node: TechNode): number {
  return Math.ceil(node.cost.amount * (rules.difficulty[state.difficulty]?.techCost ?? 1));
}

/** Crystals the probe carries on top, after the difficulty factor. */
export function techCrystals(state: GameState, rules: GameRules, node: TechNode): number {
  return node.crystals ? Math.ceil(node.crystals * (rules.difficulty[state.difficulty]?.techCost ?? 1)) : 0;
}

export function canLaunchProbe(state: GameState, rules: GameRules, node: TechNode): boolean {
  const crystals = techCrystals(state, rules, node);
  const main = techCost(state, rules, node);
  // A node that costs crystals in both parts needs the sum.
  const needCrystals = crystals + (node.cost.resource === "crystals" ? main : 0);
  return (
    techReachable(state, node) &&
    !state.tech.probe &&
    meetsRequirement(state, node.requires) &&
    state.resources[node.cost.resource].gte(main) &&
    state.resources.crystals.gte(needCrystals)
  );
}

/** Sends the resources to the access point. The node unlocks when the probe is back. */
export function launchProbe(state: GameState, rules: GameRules, node: TechNode, nowMs: number): GameState {
  if (!canLaunchProbe(state, rules, node)) return state;
  const { resource } = node.cost;
  const amount = techCost(state, rules, node);
  const paid = { ...state.resources, [resource]: state.resources[resource].sub(amount) };
  const crystals = techCrystals(state, rules, node);
  if (crystals > 0) paid.crystals = paid.crystals.sub(crystals);
  return {
    ...state,
    resources: paid,
    tech: { ...state.tech, probe: { node: node.id, departAt: nowMs, returnAt: nowMs + Math.round(probeSeconds(rules, node) * 1000 * probeTimeFactor(state, rules) * (1 - state.inbox.probeDiscount)), boostMs: 0 } },
    // A salvaged probe (inbox event) shortens this one flight.
    inbox: state.inbox.probeDiscount > 0 ? { ...state.inbox, probeDiscount: 0 } : state.inbox,
  };
}

/**
 * Compute cores the running probe can still take: each cuts `msPerCore` off the trip, together at most
 * `maxShare` of the full trip, and never more than the time that is left.
 */
export function probeBoostRoom(state: GameState, rules: GameRules, nowMs: number): number {
  const p = state.tech.probe;
  if (!p) return 0;
  const full = p.returnAt + p.boostMs - p.departAt;
  const allowed = Math.max(0, Math.min(full * rules.probeBoost.maxShare - p.boostMs, p.returnAt - nowMs));
  return Math.ceil(allowed / rules.probeBoost.msPerCore);
}

/** Spends up to `cores` compute cores on the running probe. Same object if nothing changes. */
export function boostProbe(state: GameState, rules: GameRules, cores: number, nowMs: number): GameState {
  const p = state.tech.probe;
  if (!p) return state;
  const use = Math.min(Math.floor(cores), probeBoostRoom(state, rules, nowMs), Math.floor(state.resources.computeCores.toNumber()));
  if (use <= 0) return state;
  const full = p.returnAt + p.boostMs - p.departAt;
  const cut = Math.min(use * rules.probeBoost.msPerCore, full * rules.probeBoost.maxShare - p.boostMs, p.returnAt - nowMs);
  return {
    ...state,
    resources: { ...state.resources, computeCores: state.resources.computeCores.sub(use) },
    tech: { ...state.tech, probe: { ...p, returnAt: p.returnAt - cut, boostMs: p.boostMs + cut } },
  };
}

/**
 * The probe brings back blueprints only: the node counts as researched and the item
 * can then be built under "Bauen" (or at the field, for storage stations).
 */
export function applyUnlock(state: GameState, node: TechNode): GameState {
  return { ...state, tech: { unlocked: state.tech.unlocked.includes(node.id) ? state.tech.unlocked : [...state.tech.unlocked, node.id], probe: null } };
}

/** Completes a returned probe. Called from the simulation step, so it also happens offline. */
export function finishProbe(state: GameState, rules: GameRules, atMs: number): GameState {
  const probe = state.tech.probe;
  if (!probe || atMs < probe.returnAt) return state;
  const node = rules.tech.find((n) => n.id === probe.node);
  if (!node) return { ...state, tech: { ...state.tech, probe: null } };
  return applyUnlock(state, node);
}

/** Probe position along its trip: 0 at the ship, 1 at the access point. */
export function probeProgress(state: GameState, nowMs: number): number | null {
  const p = state.tech.probe;
  if (!p) return null;
  const t = Math.min(1, Math.max(0, (nowMs - p.departAt) / (p.returnAt - p.departAt)));
  return t < 0.5 ? t * 2 : (1 - t) * 2;
}

function owns(state: GameState, u: TechUnlock): boolean {
  switch (u.kind) {
    case "generator":
      return (state.generators[u.id] ?? 0) > 0;
    case "structure":
      return (state.structures[u.id] ?? 0) > 0;
    case "upgrade":
      return state.upgrades.includes(u.id);
    case "colonies":
      return Object.values(state.planets).some((c) => c.outpost > 0);
    case "tradePosts":
      return Object.values(state.planets).some((c) => c.tradePost);
    case "storage":
      return Object.values(state.storages).some((f) => (f[u.id]?.level ?? 0) > 0) || state.stations.some((st) => st.containers.some((c) => c.kind === u.id && u.id === "complex"));
    case "planetMining":
      return Object.values(state.bays).some((b) => b.target?.startsWith("planet:"));
    case "stations":
      return state.stations.length > 0;
    case "droneRange":
      return false;
    case "gate":
      return state.gate.segment > 0 || state.gate.delivered.metal + state.gate.delivered.crystals + state.gate.delivered.credits > 0;
    case "expedition":
      return state.expedition.built;
    case "generation":
      return Object.values(state.slotMk).some((mk) => mk >= u.mk);
  }
}

/**
 * Marks nodes as unlocked whose content the player already owns (saves from before the tree),
 * together with all their prerequisites. Idempotent; returns the same object if nothing changes.
 */
export function reconcileTech(state: GameState, rules: GameRules): GameState {
  const unlocked = new Set(state.tech.unlocked);
  const add = (id: string) => {
    if (unlocked.has(id)) return;
    unlocked.add(id);
    rules.tech.find((n) => n.id === id)?.prerequisites.forEach(add);
  };
  for (const n of rules.tech) if (owns(state, n.unlocks)) add(n.id);
  if (unlocked.size === state.tech.unlocked.length) return state;
  return { ...state, tech: { ...state.tech, unlocked: rules.tech.filter((n) => unlocked.has(n.id)).map((n) => n.id) } };
}
