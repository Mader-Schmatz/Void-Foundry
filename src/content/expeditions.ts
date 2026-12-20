import type { ExpeditionBalance, MissionDef, ShuttleBalance } from "../core/types";

/** Freight shuttle per station (R10): every 20 min up to a quarter of the hold into the ship. TODO(balance). */
export const shuttle: ShuttleBalance = { cost: { metal: 8_000, credits: 20_000 }, minutes: 20, loadShare: 0.25 };

/** Expedition ship (M10, roadmap 0.6). TODO(balance). */
export const expedition: ExpeditionBalance = { cost: { metal: 20_000, credits: 50_000 }, hullBase: 500, defenseBase: 10, moduleSlots: 3, wellEquipped: 1.5, bonus: 1.25 };

/** Missions: always a success, the need only decides whether one may start. Rewards follow the current output. */
export const missions: readonly MissionDef[] = [
  { id: "patrol", nameKey: "mission.patrol", descKey: "mission.patrol.desc", minutes: 5, needs: {}, rewards: [{ kind: "output", resource: "ore", minutes: 10, min: 200 }, { kind: "output", resource: "crystals", minutes: 10, min: 10, chance: 0.2 }] },
  { id: "comet", nameKey: "mission.comet", descKey: "mission.comet.desc", minutes: 20, needs: { hull: 600 }, rewards: [{ kind: "output", resource: "crystals", minutes: 60, min: 40 }] },
  { id: "wreck", nameKey: "mission.wreck", descKey: "mission.wreck.desc", minutes: 45, needs: { defense: 15 }, rewards: [{ kind: "output", resource: "metal", minutes: 60, min: 1_000 }, { kind: "module", rarity: "common" }, { kind: "story", entry: "wreck" }] },
  { id: "moonSurvey", nameKey: "mission.moonSurvey", descKey: "mission.moonSurvey.desc", minutes: 60, needs: {}, rewards: [{ kind: "output", resource: "credits", minutes: 60, min: 5_000 }, { kind: "probeDiscount", share: 0.1 }] },
  { id: "gasDive", nameKey: "mission.gasDive", descKey: "mission.gasDive.desc", minutes: 120, needs: { hull: 800 }, rewards: [{ kind: "buff", buff: "solar", factor: 1.25, minutes: 240 }, { kind: "output", resource: "crystals", minutes: 120, min: 80 }] },
  { id: "relay", nameKey: "mission.relay", descKey: "mission.relay.desc", minutes: 120, needs: { defense: 25 }, rewards: [{ kind: "cores", amount: 60 }, { kind: "story", entry: "relay" }] },
  { id: "helionBorder", nameKey: "mission.helionBorder", descKey: "mission.helionBorder.desc", minutes: 180, needs: { defense: 35, hull: 900 }, rewards: [{ kind: "module", rarity: "rare" }, { kind: "output", resource: "credits", minutes: 180, min: 20_000 }] },
  { id: "signal", nameKey: "mission.signal", descKey: "mission.signal.desc", minutes: 360, needs: { defense: 40 }, rewards: [{ kind: "story", entry: "signal" }, { kind: "stardust", min: 3, max: 5 }] },
  { id: "jumpTest", nameKey: "mission.jumpTest", descKey: "mission.jumpTest.desc", minutes: 480, needs: { gate: 0.5 }, rewards: [{ kind: "output", resource: "metal", minutes: 240, min: 20_000 }, { kind: "output", resource: "crystals", minutes: 480, min: 300 }, { kind: "module", rarity: "epic", chance: 0.25 }] },
];
