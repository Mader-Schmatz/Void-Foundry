import type { AchievementDef } from "../core/types";

/**
 * The 24 achievements of M11 (roadmap 0.7, approved by Julian 2026-12-27). Coding achievements reward habits
 * (days, sessions, used waiting time), never token amounts (rule 4). All boni together are about +35 %. TODO(balance).
 */
const a = (id: string, group: AchievementDef["group"], check: AchievementDef["check"], kind: AchievementDef["bonus"]["kind"], value: number): AchievementDef => ({
  id, group, check, bonus: { kind, value }, nameKey: `ach.${id}`, descKey: `ach.${id}.desc`,
});

export const achievements: readonly AchievementDef[] = [
  a("firstRock", "mining", { kind: "drones", count: 1 }, "ore", 0.01),
  a("swarm", "mining", { kind: "drones", count: 50 }, "ore", 0.01),
  a("fullHangars", "mining", { kind: "shipHangarsFull", min: 2 }, "ore", 0.02),
  a("millionTons", "mining", { kind: "lifetime", resource: "ore", amount: 1e6 }, "ore", 0.01),
  a("firstMelt", "processing", { kind: "lifetime", resource: "metal", amount: 1 }, "metal", 0.01),
  a("mk3", "processing", { kind: "generation", mk: 3 }, "metal", 0.01),
  a("cleanBalance", "processing", { kind: "energyStreak", ms: 3_600_000 }, "solar", 0.01),
  a("network", "expansion", { kind: "stations", count: 3 }, "production", 0.02),
  a("wholeBelt", "expansion", { kind: "allSurveyed" }, "ore", 0.01),
  a("touchdown", "expansion", { kind: "outpost" }, "credits", 0.01),
  a("dangerZone", "expansion", { kind: "deployedAt", field: "epsilon" }, "crystals", 0.01),
  a("firstCredits", "trade", { kind: "lifetime", resource: "credits", amount: 1000 }, "credits", 0.01),
  a("host", "trade", { kind: "count", counter: "visitors", amount: 100 }, "fees", 0.01),
  a("reliable", "trade", { kind: "count", counter: "contracts", amount: 25 }, "credits", 0.02),
  a("outing", "expeditions", { kind: "count", counter: "expeditions", amount: 1 }, "crystals", 0.01),
  a("farTravelled", "expeditions", { kind: "count", counter: "expeditions", amount: 25 }, "production", 0.02),
  a("signalTrail", "expeditions", { kind: "story", ids: ["wreck", "relay", "signal"] }, "crystals", 0.02),
  a("gateBuilder", "prestige", { kind: "gate", withModifier: false }, "production", 0.02),
  a("traveller", "prestige", { kind: "jumps", count: 3 }, "stardust", 0.02),
  a("strangeLight", "prestige", { kind: "gate", withModifier: true }, "stardust", 0.02),
  a("shiftStart", "coding", { kind: "claudeSessions", count: 1 }, "ore", 0.01),
  a("regular", "coding", { kind: "claudeDays", days: 7 }, "production", 0.01),
  a("longHaul", "coding", { kind: "claudeDays", days: 30 }, "production", 0.02),
  a("goodBreak", "coding", { kind: "count", counter: "actions", amount: 50 }, "ore", 0.01),
];
