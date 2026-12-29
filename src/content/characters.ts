import type { CharacterDef } from "../core/types";

/**
 * People of M12 (Julian, 2026-12-29: all six, drawn portraits, shown in the inbox). They come with offers through
 * the inbox; every offer taken is a deal, and trust (0-5) never falls. TODO(balance): thresholds and perks.
 */
const TRUST = [1, 3, 6, 10, 15] as const;

export const characters: readonly CharacterDef[] = [
  {
    id: "mara", nameKey: "char.mara", roleKey: "char.mara.role", bioKey: "char.mara.bio", faction: "free", trustAt: TRUST,
    story: [{ trust: 1, entry: "mara1" }, { trust: 3, entry: "mara2" }, { trust: 5, entry: "mara3" }],
    perks: [{ trust: 3, kind: "rareModules", value: 0.5 }, { trust: 5, kind: "rareModules", value: 0.5 }, { trust: 5, kind: "moduleDiscount", value: 0.1 }],
    portrait: { skin: "#c68d6b", hair: "#2b1d16", hairStyle: "long", suit: "#3c5a4f", accent: "#e3c46b", extra: "earring" },
  },
  {
    id: "ilias", nameKey: "char.ilias", roleKey: "char.ilias.role", bioKey: "char.ilias.bio", faction: "free", trustAt: TRUST,
    story: [{ trust: 1, entry: "ilias1" }, { trust: 3, entry: "ilias2" }, { trust: 5, entry: "ilias3" }],
    perks: [{ trust: 3, kind: "premium", value: 0.1 }, { trust: 5, kind: "premium", value: 0.1 }],
    portrait: { skin: "#e8c4a6", hair: "#8a8f99", hairStyle: "short", suit: "#2f3b5c", accent: "#b9a2f0", extra: "glasses" },
  },
  {
    id: "henrik", nameKey: "char.henrik", roleKey: "char.henrik.role", bioKey: "char.henrik.bio", faction: "free", trustAt: TRUST,
    story: [{ trust: 1, entry: "henrik1" }, { trust: 3, entry: "henrik2" }, { trust: 5, entry: "henrik3" }],
    perks: [],
    portrait: { skin: "#d9a582", hair: "#6b3a22", hairStyle: "bald", suit: "#5b4636", accent: "#e0a27e", extra: "beard" },
  },
  {
    id: "juna", nameKey: "char.juna", roleKey: "char.juna.role", bioKey: "char.juna.bio", faction: "free", trustAt: TRUST,
    story: [{ trust: 1, entry: "juna1" }, { trust: 3, entry: "juna2" }, { trust: 5, entry: "juna3" }],
    perks: [],
    portrait: { skin: "#8d5a3f", hair: "#151515", hairStyle: "curly", suit: "#7a4f6b", accent: "#7fd0e6" },
  },
  {
    id: "okoro", nameKey: "char.okoro", roleKey: "char.okoro.role", bioKey: "char.okoro.bio", faction: "aurex", trustAt: TRUST,
    story: [{ trust: 1, entry: "okoro1" }, { trust: 3, entry: "okoro2" }, { trust: 5, entry: "okoro3" }],
    perks: [],
    portrait: { skin: "#5c3a28", hair: "#d7d7d7", hairStyle: "short", suit: "#e9e4d6", accent: "#1f2f5a", extra: "glasses" },
  },
  {
    id: "vera", nameKey: "char.vera", roleKey: "char.vera.role", bioKey: "char.vera.bio", faction: "helion", trustAt: TRUST,
    story: [{ trust: 1, entry: "vera1" }, { trust: 3, entry: "vera2" }, { trust: 5, entry: "vera3" }],
    perks: [],
    portrait: { skin: "#f0d2bd", hair: "#a3262a", hairStyle: "bun", suit: "#2a2a2e", accent: "#d94a3a", extra: "visor" },
  },
];
