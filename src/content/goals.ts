import type { GoalDef } from "../core/types";

/**
 * The goal bar (R4): always exactly one next sensible step, in this order. Conditions check the state, so a goal
 * can also be reached while the game is closed. Rewards are small thank-yous. TODO(balance).
 */
export const goals: readonly GoalDef[] = [
  { id: "scout", textKey: "goal.scout", done: { kind: "scouted", count: 1 } },
  { id: "flyToField", textKey: "goal.flyToField", done: { kind: "atField" } },
  { id: "droneBlueprint", textKey: "goal.droneBlueprint", done: { kind: "tech", id: "miningDrone" } },
  { id: "firstDrone", textKey: "goal.firstDrone", done: { kind: "owned", generator: "miningDrone", count: 1 }, reward: { resource: "ore", amount: 20 } },
  { id: "deploy", textKey: "goal.deploy", done: { kind: "deployed", count: 1 }, reward: { resource: "ore", amount: 20 } },
  { id: "fiveDrones", textKey: "goal.fiveDrones", done: { kind: "owned", generator: "miningDrone", count: 5 }, reward: { resource: "ore", amount: 50 } },
  { id: "solar", textKey: "goal.solar", done: { kind: "owned", generator: "solarArray", count: 1 } },
  { id: "refinery", textKey: "goal.refinery", done: { kind: "owned", generator: "refinery", count: 1 }, reward: { resource: "ore", amount: 100 } },
  { id: "metal500", textKey: "goal.metal500", done: { kind: "produced", resource: "metal", amount: 500 }, reward: { resource: "metal", amount: 50 } },
  { id: "station", textKey: "goal.station", done: { kind: "stations", count: 1 }, reward: { resource: "metal", amount: 100 } },
  { id: "heavyDrone", textKey: "goal.heavyDrone", done: { kind: "owned", generator: "heavyDrone", count: 1 } },
  { id: "tradeStation", textKey: "goal.tradeStation", done: { kind: "tradeStation" }, reward: { resource: "credits", amount: 300 } },
  { id: "secondField", textKey: "goal.secondField", done: { kind: "scouted", count: 2 } },
  { id: "crystals", textKey: "goal.crystals", done: { kind: "resource", resource: "crystals", amount: 25 } },
  { id: "secondStation", textKey: "goal.secondStation", done: { kind: "stations", count: 2 }, reward: { resource: "credits", amount: 1000 } },
  { id: "crystalTrade", textKey: "goal.crystalTrade", done: { kind: "tech", id: "tradeCrystals" } },
  { id: "planetLanding", textKey: "goal.planetLanding", done: { kind: "tech", id: "planetLanding" }, reward: { resource: "credits", amount: 3000 } },
  { id: "gateBlueprint", textKey: "goal.gateBlueprint", done: { kind: "tech", id: "jumpGate" } },
  { id: "gateFoundation", textKey: "goal.gateFoundation", done: { kind: "gate", segments: 1 } },
  { id: "gateComplete", textKey: "goal.gateComplete", done: { kind: "gate", segments: 5 } },
];
