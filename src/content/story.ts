import type { StoryEntry } from "../core/types";

/** The logbook. Texts are in i18n (story.<id>.title / .body). Entries never expire and never demand anything. */
export const story: readonly StoryEntry[] = [
  { id: "arrival", from: "aurex", titleKey: "story.arrival.title", bodyKey: "story.arrival.body", trigger: { kind: "start" } },
  { id: "aid", from: "aurex", titleKey: "story.aid.title", bodyKey: "story.aid.body", trigger: { kind: "aid" } },
  { id: "firstDrone", from: "ship", titleKey: "story.firstDrone.title", bodyKey: "story.firstDrone.body", trigger: { kind: "owned", generator: "miningDrone", count: 1 } },
  { id: "quota", from: "aurex", titleKey: "story.quota.title", bodyKey: "story.quota.body", trigger: { kind: "produced", resource: "ore", amount: 500 } },
  { id: "helion", from: "helion", titleKey: "story.helion.title", bodyKey: "story.helion.body", trigger: { kind: "owned", generator: "miningDrone", count: 8 } },
  { id: "firstMetal", from: "aurex", titleKey: "story.firstMetal.title", bodyKey: "story.firstMetal.body", trigger: { kind: "produced", resource: "metal", amount: 1 } },
  { id: "survey", from: "ship", titleKey: "story.survey.title", bodyKey: "story.survey.body", trigger: { kind: "scouted", count: 1 } },
  { id: "crystals", from: "ship", titleKey: "story.crystals.title", bodyKey: "story.crystals.body", trigger: { kind: "resource", resource: "crystals", amount: 1 } },
  { id: "stations", from: "aurex", titleKey: "story.stations.title", bodyKey: "story.stations.body", trigger: { kind: "produced", resource: "metal", amount: 100 } },
  { id: "nexus", from: "ship", titleKey: "story.nexus.title", bodyKey: "story.nexus.body", trigger: { kind: "stations", count: 1 } },
  { id: "firstTrade", from: "aurex", titleKey: "story.firstTrade.title", bodyKey: "story.firstTrade.body", trigger: { kind: "structure", structure: "tradeMetal", level: 1 } },
  { id: "planets", from: "aurex", titleKey: "story.planets.title", bodyKey: "story.planets.body", trigger: { kind: "stations", count: 2 } },
  { id: "firstOutpost", from: "ship", titleKey: "story.firstOutpost.title", bodyKey: "story.firstOutpost.body", trigger: { kind: "outposts", count: 1 } },
  { id: "helionScout", from: "helion", titleKey: "story.helionScout.title", bodyKey: "story.helionScout.body", trigger: { kind: "outposts", count: 3 } },
  { id: "helionPrices", from: "helion", titleKey: "story.helionPrices.title", bodyKey: "story.helionPrices.body", trigger: { kind: "resource", resource: "credits", amount: 2000 } },
  { id: "firstVisitor", from: "ship", titleKey: "story.firstVisitor.title", bodyKey: "story.firstVisitor.body", trigger: { kind: "visits", count: 1 } },
  { id: "helionDock", from: "helion", titleKey: "story.helionDock.title", bodyKey: "story.helionDock.body", trigger: { kind: "visits", count: 15 } },
  { id: "helionSpy", from: "ship", titleKey: "story.helionSpy.title", bodyKey: "story.helionSpy.body", trigger: { kind: "visits", count: 60 } },
  // "Das Echo" (C1): the signal from the belt is a building plan for the gate; TALLY is the ship's voice.
  { id: "gateBlueprint", from: "aurex", titleKey: "story.gateBlueprint.title", bodyKey: "story.gateBlueprint.body", trigger: { kind: "goal", id: "gateBlueprint" } },
  { id: "gateHalf", from: "ship", titleKey: "story.gateHalf.title", bodyKey: "story.gateHalf.body", trigger: { kind: "gate", segments: 3 } },
  { id: "firstJump", from: "ship", titleKey: "story.firstJump.title", bodyKey: "story.firstJump.body", trigger: { kind: "jumps", count: 1 } },
  { id: "fragment2", from: "ship", titleKey: "story.fragment2.title", bodyKey: "story.fragment2.body", trigger: { kind: "jumps", count: 2 } },
  { id: "fragment3", from: "ship", titleKey: "story.fragment3.title", bodyKey: "story.fragment3.body", trigger: { kind: "jumps", count: 3 } },
  { id: "fragment4", from: "ship", titleKey: "story.fragment4.title", bodyKey: "story.fragment4.body", trigger: { kind: "jumps", count: 4 } },
  { id: "fragment5", from: "ship", titleKey: "story.fragment5.title", bodyKey: "story.fragment5.body", trigger: { kind: "jumps", count: 5 } },
  { id: "radioEcho", from: "ship", titleKey: "story.radioEcho.title", bodyKey: "story.radioEcho.body", trigger: { kind: "manual" } },
  { id: "helionOffer", from: "helion", titleKey: "story.helionOffer.title", bodyKey: "story.helionOffer.body", trigger: { kind: "visits", count: 200 } },
];
