import type { ShopItem, StardustPerk } from "../core/types";

/** Automatic perks by all stardust ever earned (Julian approved the M8 plan, 2026-12-20). TODO(balance). */
export const perks: readonly StardustPerk[] = [
  { at: 50, kind: "startDrones", value: 2 },
  { at: 100, kind: "probeTime", value: 0.25 },
  { at: 200, kind: "startTier", value: 3 },
  { at: 400, kind: "stationDrones", value: 10 },
];

/** The stardust shop: buying takes from the unspent stardust only. TODO(balance). */
export const shop: readonly ShopItem[] = [
  { id: "startOre", nameKey: "shop.startOre", descKey: "shop.startOre.desc", cost: 10, max: 5, effect: "startOre", value: 100 },
  { id: "cargo", nameKey: "shop.cargo", descKey: "shop.cargo.desc", cost: 15, max: 5, effect: "cargo", value: 0.1 },
  { id: "survey", nameKey: "shop.survey", descKey: "shop.survey.desc", cost: 10, max: 2, effect: "surveyTime", value: 0.25 },
  { id: "stationCost", nameKey: "shop.stationCost", descKey: "shop.stationCost.desc", cost: 25, max: 3, effect: "stationCost", value: 0.1 },
  { id: "probe", nameKey: "shop.probe", descKey: "shop.probe.desc", cost: 20, max: 3, effect: "probeTime", value: 0.1 },
  { id: "shipSlot", nameKey: "shop.shipSlot", descKey: "shop.shipSlot.desc", cost: 100, max: 1, effect: "shipSlots", value: 1 },
  { id: "stationSlot", nameKey: "shop.stationSlot", descKey: "shop.stationSlot.desc", cost: 150, max: 1, effect: "stationSlots", value: 1 },
];
