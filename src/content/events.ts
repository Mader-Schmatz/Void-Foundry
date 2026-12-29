import type { EventDef, InboxBalance } from "../core/types";

/** Events of the inbox (M10, roadmap 0.6). Nothing punishes, offers wait 8 h. TODO(balance). */
export const events: readonly EventDef[] = [
  { id: "oreBuyer", character: "ilias", titleKey: "event.oreBuyer.title", bodyKey: "event.oreBuyer.body", weight: 3, effect: { kind: "sellOre", premium: 0.3 } },
  { id: "crystalCollector", character: "mara", titleKey: "event.crystalCollector.title", bodyKey: "event.crystalCollector.body", weight: 2, needs: ["crystals"], effect: { kind: "crystalTrade", rarity: "rare", crystals: 150 } },
  { id: "meteorShower", titleKey: "event.meteorShower.title", bodyKey: "event.meteorShower.body", weight: 3, needs: ["deployed"], effect: { kind: "buff", buff: "field", factor: 3, minutes: 30 } },
  { id: "solarWind", titleKey: "event.solarWind.title", bodyKey: "event.solarWind.body", weight: 2, needs: ["solar"], effect: { kind: "buff", buff: "solar", factor: 1.5, minutes: 60 } },
  { id: "distress", character: "juna", titleKey: "event.distress.title", bodyKey: "event.distress.body", weight: 2, needs: ["trade", "metal"], effect: { kind: "donate", minutes: 10, min: 500, feeBonus: 0.05 } },
  { id: "strayProbe", character: "okoro", titleKey: "event.strayProbe.title", bodyKey: "event.strayProbe.body", weight: 2, effect: { kind: "probeDiscount", share: 0.3 } },
  { id: "veterans", character: "henrik", titleKey: "event.veterans.title", bodyKey: "event.veterans.body", weight: 3, needs: ["deployed"], effect: { kind: "slotBonus", value: 0.05 } },
  { id: "inspection", character: "okoro", titleKey: "event.inspection.title", bodyKey: "event.inspection.body", weight: 2, effect: { kind: "cores", amount: 20 } },
  { id: "radioEcho", character: "vera", titleKey: "event.radioEcho.title", bodyKey: "event.radioEcho.body", weight: 1, effect: { kind: "story", entry: "radioEcho" } },
  // People of M12 (Julian, 2026-12-29). TODO(balance).
  { id: "metalBuyer", character: "ilias", minTrust: 2, titleKey: "event.metalBuyer.title", bodyKey: "event.metalBuyer.body", weight: 2, needs: ["metal"], effect: { kind: "sellOre", premium: 0.25, resource: "metal", price: 5 } },
  { id: "alloySale", character: "henrik", minTrust: 1, needsGenerator: "foundry", titleKey: "event.alloySale.title", bodyKey: "event.alloySale.body", weight: 3, effect: { kind: "buy", resource: "alloy", amount: 1_000, price: 300 } },
  { id: "passage", character: "juna", titleKey: "event.passage.title", bodyKey: "event.passage.body", weight: 2, needs: ["metal"], effect: { kind: "exchange", minutes: 5, min: 300, cores: 30 } },
  { id: "helionBarter", character: "vera", titleKey: "event.helionBarter.title", bodyKey: "event.helionBarter.body", weight: 1, needs: ["metal"], effect: { kind: "exchange", minutes: 8, min: 500, crystals: 120 } },
];

// M14: 20-45 min (was 30-60) so people come by often enough to build trust. TODO(balance).
export const inbox: InboxBalance = { minMinutes: 20, maxMinutes: 45, maxOpen: 5, offerHours: 8 };
