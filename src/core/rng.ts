/** Small seeded PRNG (mulberry32). Deterministic: the same seed always yields the same sequence. */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const range = (rng: () => number, min: number, max: number): number => min + rng() * (max - min);
export const pick = <T>(rng: () => number, items: readonly T[]): T => items[Math.floor(rng() * items.length) % items.length]!;

/** Derives a 32-bit seed from a number (e.g. a timestamp). */
export function hashSeed(value: number): number {
  let h = 2166136261 ^ Math.floor(value);
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Seed typed by the player: a whole number 0..4294967295 is used as is,
 * any other text is hashed, so words work as seeds too. Empty text gives null.
 */
export function parseSeedInput(text: string): number | null {
  const s = text.trim();
  if (s === "") return null;
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    if (Number.isSafeInteger(n) && n <= 0xffffffff) return n;
  }
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
