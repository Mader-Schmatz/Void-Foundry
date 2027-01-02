/**
 * A greedy test player for flow and balancing tests. It uses only core actions (the same ones the UI calls)
 * and acts every `actEvery` seconds: probe, build, deploy, trade, expand to new fields. Deterministic.
 */
import * as C from "../../src/core";
import type { Difficulty, GameRules, GameState } from "../../src/core";

export interface BotOptions {
  seed: number;
  difficulty?: Difficulty;
  /** First field to scout and fly to. */
  first?: string;
  /** Seconds between two player actions. */
  actEvery?: number;
  /** Simulated minutes. */
  minutes: number;
  /** Called after every action round. */
  onRound?: (s: GameState, minute: number) => void;
  /** Jump through a finished gate, up to this many times (default 0: stay). */
  jumps?: number;
  /** System modifier of the start system, and the one to prefer when jumping. */
  modifier?: string;
  /** Upgrade full slots to Mk II/III (default true). */
  generations?: boolean;
  /** Late credit sinks of M14 (concessions, crystals at the market); default on. */
  lateSinks?: boolean;
  /** Use the inbox, the expedition ship and shuttles (default true). */
  inbox?: boolean;
}

export interface BotResult {
  state: GameState;
  /** Minute of the first time an event happened ("tech:<id>", "gen:<id>", "station:<n>", "trade"). */
  events: Record<string, number>;
  /** Longest stretch in minutes without any action, and when it ended. */
  longestIdle: { minutes: number; endedAt: number };
  /** Ship parked with fuel short and no drones: the start went wrong. */
  stuck: boolean;
  nowMs: number;
  /** Minutes when a gate was finished and when the bot jumped, per system. */
  gatesAt: number[];
  jumpsAt: number[];
}

export const BOT_EPOCH = 1_800_000_000_000;

export function runBot(rules: GameRules, o: BotOptions): BotResult {
  const difficulty = o.difficulty ?? "normal";
  const first = o.first ?? "alpha";
  const act = (o.actEvery ?? 60) * 1000;
  let now = BOT_EPOCH;
  let s = C.newGame(now, rules.difficulty[difficulty].startingOre, o.seed, null, difficulty);
  if (o.modifier) s = { ...s, modifier: o.modifier };
  const gatesAt: number[] = [];
  const jumpsAt: number[] = [];
  const events: Record<string, number> = {};
  const minute = () => (now - BOT_EPOCH) / 60_000;
  const mark = (k: string) => (events[k] ??= minute());
  let lastAction = now;
  let longestIdle = { minutes: 0, endedAt: 0 };
  const acted = () => {
    const gap = (now - lastAction) / 60_000;
    if (gap > longestIdle.minutes) longestIdle = { minutes: gap, endedAt: minute() };
    lastAction = now;
  };
  /** Takes the new state if the action did something; returns true then. */
  const apply = (n: GameState): boolean => {
    if (n === s) return false;
    s = n;
    acted();
    return true;
  };
  const gen = (id: string) => rules.generators.find((g) => g.id === id)!;
  const start = `field:${first}`;
  let home = start;
  const targets = rules.fields.map((f) => `field:${f.id}`).filter((x) => x !== start);
  // The nearest outer field: crystals for the higher research (as the goal bar tells the player).
  const outer = rules.fields.filter((f) => (f.radial ?? 0) > 0 && !f.danger).sort((a, b) => (a.radial ?? 0) - (b.radial ?? 0))[0]!;
  const end = now + o.minutes * 60_000;
  const gatePath = new Set<string>();
  const addPath = (id: string) => {
    if (gatePath.has(id)) return;
    gatePath.add(id);
    rules.tech.find((n) => n.id === id)?.prerequisites.forEach(addPath);
  };
  rules.tech.filter((n) => n.unlocks.kind === "gate").forEach((n) => addPath(n.id));
  let stuck = false;

  while (now < end) {
    s = C.step(s, act, rules);
    now += act;
    for (const id of s.tech.unlocked) mark(`tech:${id}`);
    if (C.gateComplete(s, rules) && gatesAt.length === jumpsAt.length) gatesAt.push(minute());
    if (C.gateComplete(s, rules) && jumpsAt.length < (o.jumps ?? 0)) {
      const targets = C.jumpTargets(s, rules);
      const target = targets.find((x) => x.modifier === o.modifier) ?? targets[0]!;
      apply(C.jump(s, rules, target, difficulty, now));
      jumpsAt.push(minute());
      home = start;
      continue;
    }
    o.onRound?.(s, minute());
    if (s.ship.travel) continue;
    const at = s.ship.at!;

    // Start: scout the first field, fly there.
    if (!s.fields.scouted.includes(first)) {
      const f = rules.fields.find((x) => x.id === first)!;
      apply(C.startSurvey(s, f, now, rules));
      continue;
    }
    if (at === C.ACCESS_LOCATION) {
      // Jump gate: deliver what the hold has, then back to work.
      if (C.canDeliverGate(s, rules) && apply(C.deliverGate(s, rules))) {
        for (let i = 1; i <= rules.gate.length; i++) if (s.gate.segment >= i) mark(`gate:${i}`);
      }
      apply(C.travel(s, rules, home, now));
      continue;
    }
    const gateOpen = C.gateUnlocked(s, rules) && !C.gateComplete(s, rules);
    if (gateOpen) {
      const missing = C.gateMissing(s, rules);
      // Partial loads are fine: go once there is a useful amount of anything the segment still needs.
      const r = s.resources;
      const ready =
        (missing.metal > 0 && r.metal.toNumber() >= Math.min(missing.metal, 20_000, 0.9 * C.cargoCap(s, rules))) ||
        (missing.metal === 0 && ((missing.credits > 0 && r.credits.toNumber() >= Math.min(missing.credits, 50_000)) || (missing.crystals > 0 && r.crystals.toNumber() >= missing.crystals)));
      if (ready && apply(C.travel(s, rules, C.ACCESS_LOCATION, now))) continue;
    }
    // Research blocked by crystals only: take the ship's drones to the outer field.
    const crystalBlocked = !s.tech.probe && rules.tech.some((n) => C.techReachable(s, n) && (n.crystals ?? 0) > 0 && !C.canLaunchProbe(s, rules, n) && C.canLaunchProbe({ ...s, resources: { ...s.resources, crystals: s.resources.crystals.add(1e9) } }, rules, n));
    if (crystalBlocked && home !== `field:${outer.id}`) {
      if (!s.fields.scouted.includes(outer.id)) {
        if (!s.fields.scouting) apply(C.startSurvey(s, outer, now, rules));
      } else home = `field:${outer.id}`;
    }
    // Deploy idle drone slots where the ship is.
    for (const [k, b] of Object.entries(s.bays)) {
      if (!C.isHangar(rules, k, b) || b.target) continue;
      apply(C.deploy(s, rules, k, at));
    }
    // Inbox: take what helps, collect expedition results, let the rest go by.
    if (o.inbox !== false) {
      for (const item of [...s.inbox.items]) {
        if (item.loot) {
          if (apply(C.takeEvent(s, rules, item.id, {}, now))) mark("loot");
          continue;
        }
        const def = C.eventDef(rules, item);
        if (!def) continue;
        const choice: C.EventChoice =
          def.effect.kind === "sellOre" ? { share: 0.25 } : def.effect.kind === "buff" && def.effect.buff === "field" ? { target: Object.values(s.bays).find((b) => b.target)?.target ?? undefined } : def.effect.kind === "slotBonus" ? { target: C.slotBonusTargets(s, rules)[0] } : {};
        if ((def.effect.kind === "donate" || def.effect.kind === "crystalTrade") && gateOpen) continue;
        if (apply(C.takeEvent(s, rules, item.id, choice, now))) mark(`event:${def.id}`);
      }
      // Expedition ship once the gate is not waiting for credits; the longest mission it may fly.
      if (!gateOpen && C.canBuildExpedition(s, rules) && s.resources.credits.toNumber() > 150_000 && apply(C.buildExpedition(s, rules))) mark("expedition");
      for (const m of s.vessel.cargo) if (s.expedition.built && !s.expedition.mission) apply(C.installExpeditionModule(s, rules, m.id));
      if (s.expedition.built && !s.expedition.mission) {
        const ok = rules.missions.filter((m) => C.canLaunchMission(s, rules, m.id) && m.minutes <= 180).sort((a, b) => b.minutes - a.minutes)[0];
        if (ok && apply(C.launchMission(s, rules, ok.id, now))) mark(`mission:${ok.id}`);
      }
      const docked = C.dockedStation(s);
      if (docked && !gateOpen && s.resources.credits.toNumber() > 100_000 && C.canBuildShuttle(s, rules, docked.id)) apply(C.buildShuttle(s, rules, docked.id, now));
    }
    // Contracts and market.
    for (const c of s.station.contracts) if (C.canFulfil(s, c.id) && c.reward.resource === "credits") apply(C.fulfilContract(s, c.id));
    if (C.dockedAtTrade(s) && !gateOpen) {
      if (s.resources.metal.toNumber() > 0.5 * C.cargoCap(s, rules)) apply(C.sellAtMarket(s, rules, "metal", 0.5, now));
    }
    // Probe: cheapest reachable node.
    if (!s.tech.probe) {
      // Like the goal bar: the way to the jump gate first, then the cheapest.
      const cand = rules.tech.filter((n) => C.canLaunchProbe(s, rules, n)).sort((a, b) => Number(!gatePath.has(a.id)) - Number(!gatePath.has(b.id)) || a.tier - b.tier);
      if (cand[0]) apply(C.launchProbe(s, rules, cand[0], now));
    }
    if (C.canBuildStation(s, rules) && apply(C.buildStation(s, rules))) mark(`station:${s.stations.length}`);
    for (const id of ["tradeMetal", "tradeCrystals", "solarRing", "segment"]) {
      const d = rules.structures.find((x) => x.id === id)!;
      if (C.canBuildStructure(s, d, rules) && apply(C.buildStructure(s, d, rules))) mark(`structure:${id}`);
    }
    for (const u of rules.upgrades) if (C.canBuyUpgrade(s, u, rules)) apply(C.buyUpgrade(s, u, rules));
    const expansion = rules.structures.find((x) => x.id === "stationExpansion");
    if (expansion && !gateOpen && C.canBuildStructure(s, expansion, rules)) apply(C.buildStructure(s, expansion, rules));
    // Mk generations: drone slots first, then refineries and panels; while the gate is open only from surplus.
    if (o.generations !== false) {
      const order = Object.keys(s.bays).sort((a, b) => Number(!C.isHangar(rules, a, s.bays[a])) - Number(!C.isHangar(rules, b, s.bays[b])));
      for (const k of order) {
        if (!C.canUpgradeGeneration(s, rules, k)) continue;
        const c = C.generationCost(s, rules, k)!;
        // While the gate is open, keep what its current segment still needs.
        const need = gateOpen ? C.gateMissing(s, rules) : { metal: 0, crystals: 0, credits: 0 };
        if (s.resources.credits.toNumber() < c.credits + need.credits || s.resources.metal.toNumber() < c.metal + need.metal || s.resources.crystals.toNumber() < c.crystals + need.crystals) continue;
        if (apply(C.upgradeGeneration(s, rules, k))) mark(`mk${C.slotMk(s, k)}`);
      }
    }
    // Late credit sinks (M14): crystals at the market when they run short, then concessions from what is left.
    if (!gateOpen && o.lateSinks !== false) {
      if (C.dockedAtTrade(s) && s.resources.crystals.toNumber() < 2000 && s.resources.credits.toNumber() > 3_000_000) apply(C.buyCrystals(s, rules, 10, now));
      for (let i = 0; i < 5 && s.resources.credits.gte(C.concessionCost(s, rules).add(500_000)); i++) apply(C.buyConcession(s, rules));
    }
    const cap = C.cargoCap(s, rules);
    const hold = rules.structures.find((x) => x.id === "cargoHold")!;
    if ((s.resources.ore.toNumber() > 0.8 * cap || s.resources.metal.toNumber() > 0.8 * cap) && C.canBuildStructure(s, hold, rules)) apply(C.buildStructure(s, hold, rules));
    // Generators, greedy.
    for (let i = 0; i < 20; i++) {
      const r = C.rates(s, rules);
      let pick: string | null = null;
      if (r.energy.efficiency < 1 && C.canBuy(s, gen("solarArray"), rules)) pick = "solarArray";
      else if (C.generatorAvailable(s, rules, gen("refinery")) && r.ore > r.oreUse + 3 && C.canBuy(s, gen("refinery"), rules, "ship")) pick = "refinery";
      else if (C.generatorAvailable(s, rules, gen("heavyDrone")) && C.canBuy(s, gen("heavyDrone"), rules)) pick = "heavyDrone";
      else if (C.canBuy(s, gen("miningDrone"), rules)) pick = "miningDrone";
      if (!pick) break;
      if (!apply(C.buyGenerator(s, gen(pick), rules, undefined, pick === "refinery" ? "ship" : undefined))) break;
      mark(`gen:${pick}`);
    }
    // Expansion: another station at a new field, then back home.
    const cost = C.stationCost(s, rules);
    if (s.stations.length > 0 && s.stations.length < C.stationLimit(s, rules) && s.resources.metal.gte(cost.metal) && s.resources.credits.gte(cost.credits)) {
      const tgt = targets.find((x) => !s.stations.some((st) => st.at === x));
      if (tgt) {
        const fid = tgt.slice(6);
        if (!s.fields.scouted.includes(fid)) {
          apply(C.startSurvey(s, rules.fields.find((x) => x.id === fid)!, now, rules));
        } else if (at !== tgt) {
          apply(C.travel(s, rules, tgt, now));
        }
      }
    } else if (at !== home && s.stations.some((st) => st.at === at)) {
      apply(C.travel(s, rules, home, now));
    }
    const drones = (s.generators.miningDrone ?? 0) + (s.generators.heavyDrone ?? 0);
    if (drones === 0 && !s.tech.probe && minute() - (jumpsAt[jumpsAt.length - 1] ?? 0) > 10) stuck = true;
  }
  return { state: s, events, longestIdle, stuck, nowMs: now, gatesAt, jumpsAt };
}
