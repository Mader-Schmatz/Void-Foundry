import type { EventDef, InboxBalance } from "../core/types";

/** Events of the inbox (M10, roadmap 0.6). Nothing punishes, offers wait 8 h. TODO(balance). */
export const events: readonly EventDef[] = [
  { id: "oreBuyer", titleKey: "event.oreBuyer.title", bodyKey: "event.oreBuyer.body", weight: 3, effect: { kind: "sellOre", premium: 0.3 } },
  { id: "crystalCollector", titleKey: "event.crystalCollector.title", bodyKey: "event.crystalCollector.body", weight: 2, needs: ["crystals"], effect: { kind: "crystalTrade", rarity: "rare", crystals: 150 } },
  { id: "meteorShower", titleKey: "event.meteorShower.title", bodyKey: "event.meteorShower.body", weight: 3, needs: ["deployed"], effect: { kind: "buff", buff: "field", factor: 3, minutes: 30 } },
  { id: "solarWind", titleKey: "event.solarWind.title", bodyKey: "event.solarWind.body", weight: 2, needs: ["solar"], effect: { kind: "buff", buff: "solar", factor: 1.5, minutes: 60 } },
  { id: "distress", titleKey: "event.distress.title", bodyKey: "event.distress.body", weight: 2, needs: ["trade", "metal"], effect: { kind: "donate", minutes: 10, min: 500, feeBonus: 0.05 } },
  { id: "strayProbe", titleKey: "event.strayProbe.title", bodyKey: "event.strayProbe.body", weight: 2, effect: { kind: "probeDiscount", share: 0.3 } },
  { id: "veterans", titleKey: "event.veterans.title", bodyKey: "event.veterans.body", weight: 1, needs: ["deployed"], effect: { kind: "slotBonus", value: 0.05 } },
  { id: "inspection", titleKey: "event.inspection.title", bodyKey: "event.inspection.body", weight: 2, effect: { kind: "cores", amount: 20 } },
  { id: "radioEcho", titleKey: "event.radioEcho.title", bodyKey: "event.radioEcho.body", weight: 1, effect: { kind: "story", entry: "radioEcho" } },
];

export const inbox: InboxBalance = { minMinutes: 30, maxMinutes: 60, maxOpen: 5, offerHours: 8 };
