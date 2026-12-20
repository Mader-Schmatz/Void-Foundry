import { createRng, pick, range } from "../rng";

export type PlanetKind = "lava" | "rocky" | "ocean" | "ice" | "gas";

export interface PlanetDef {
  id: string;
  name: string;
  kind: PlanetKind;
  /** Distance from the star in map units. */
  orbitRadius: number;
  radius: number;
  /** Orbit duration in real minutes; slow on purpose. */
  periodMin: number;
  /** Angle at t = 0 (radians). */
  phase: number;
  /** Base color 0xRRGGBB. */
  color: number;
  hasRings: boolean;
  moons: number;
}

export interface AsteroidDef {
  id: string;
  /** Polar position inside the belt; the belt rotates as a whole. */
  angle: number;
  distance: number;
  size: number;
  /** Rough shape: radius factors for the polygon corners. */
  shape: number[];
  shade: number;
}

export interface SystemDef {
  seed: number;
  name: string;
  star: { radius: number; color: number; glow: number };
  planets: PlanetDef[];
  belt: { inner: number; outer: number; periodMin: number; asteroids: AsteroidDef[] };
  /** Where the player's ship starts: between two planets, at the belt's inner edge. */
  start: { x: number; y: number };
  /** Free spots in space for stations (trade stations etc.), near the ship. */
  spaceSites: { x: number; y: number }[];
  /** Aurex access point at the edge of the system: probes bring resources there for new blueprints. */
  accessPoint: { x: number; y: number };
}

const SYLLABLES = ["ka", "ve", "lor", "tis", "mar", "on", "dra", "xi", "nu", "sel", "qua", "rin", "tho", "ae", "zen", "or", "ly", "pha"];
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

const STAR_TYPES = [
  { color: 0xfff1c9, glow: 0xffc964 }, // yellow
  { color: 0xffe0b8, glow: 0xff9a4d }, // orange
  { color: 0xe8f0ff, glow: 0x8fb3ff }, // white-blue
];

const PLANET_COLORS: Record<PlanetKind, number[]> = {
  lava: [0xb5532f, 0x9c3f2a, 0xc76a3a],
  rocky: [0x9a8a74, 0x7e7465, 0xa8977b, 0x8c6f5a],
  ocean: [0x3f7fb0, 0x2f6e8f, 0x4a8fa0],
  ice: [0xbcd6e6, 0xa6c4d9, 0xd2e2ea],
  gas: [0xc9a77a, 0xb08a64, 0x8fa6c2, 0xc7b48f],
};

function name(rng: () => number): string {
  const n = 2 + Math.floor(rng() * 2);
  let s = "";
  for (let i = 0; i < n; i++) s += pick(rng, SYLLABLES);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function kindFor(index: number, beltIndex: number, rng: () => number): PlanetKind {
  if (index === 0) return rng() < 0.6 ? "lava" : "rocky";
  if (index < beltIndex) return pick(rng, ["rocky", "ocean", "rocky"] as const);
  return rng() < 0.65 ? "gas" : "ice";
}

/** Builds the whole system from a seed. Pure and deterministic. */
export function generateSystem(seed: number): SystemDef {
  const rng = createRng(seed);
  const systemName = name(rng);
  const starType = pick(rng, STAR_TYPES);
  const star = { radius: range(rng, 55, 75), ...starType };

  const planetCount = 5 + Math.floor(rng() * 3); // 5..7
  // Inner planets, then the belt, then outer planets.
  const beltIndex = 2 + Math.floor(rng() * 2); // belt after planet 2 or 3
  const planets: PlanetDef[] = [];
  let orbit = star.radius + range(rng, 110, 150);
  let belt = { inner: 0, outer: 0 };

  for (let i = 0; i < planetCount; i++) {
    if (i === beltIndex) {
      const width = range(rng, 140, 200);
      belt = { inner: orbit, outer: orbit + width };
      orbit += width + range(rng, 120, 170);
    }
    const kind = kindFor(i, beltIndex, rng);
    const radius = kind === "gas" ? range(rng, 34, 52) : range(rng, 12, 24);
    planets.push({
      id: `p${i + 1}`,
      name: `${systemName} ${ROMAN[i]}`,
      kind,
      orbitRadius: orbit,
      radius,
      // Set below, once all radii are known.
      periodMin: 0,
      phase: rng() * Math.PI * 2,
      color: pick(rng, PLANET_COLORS[kind]),
      hasRings: kind === "gas" && rng() < 0.5,
      moons: kind === "gas" ? 1 + Math.floor(rng() * 3) : rng() < 0.3 ? 1 : 0,
    });
    orbit += range(rng, 130, 190) + (kind === "gas" ? 60 : 0);
  }

  const asteroids: AsteroidDef[] = [];
  const count = 700;
  for (let i = 0; i < count; i++) {
    // Denser in the middle of the belt.
    const t = (rng() + rng() + rng()) / 3;
    const corners = 6 + Math.floor(rng() * 4);
    asteroids.push({
      id: `a${i}`,
      angle: rng() * Math.PI * 2,
      distance: belt.inner + t * (belt.outer - belt.inner),
      size: rng() < 0.05 ? range(rng, 5, 10) : range(rng, 1.5, 4.5),
      shape: Array.from({ length: corners }, () => range(rng, 0.65, 1.15)),
      shade: range(rng, 0.55, 1),
    });
  }

  const startAngle = rng() * Math.PI * 2;
  const startDist = belt.inner - range(rng, 40, 70);
  // Drawn last so existing systems keep everything above unchanged.
  const spaceSites = Array.from({ length: 4 }, (_, i) => {
    const a = startAngle + (i % 2 === 0 ? 1 : -1) * (0.22 + Math.floor(i / 2) * 0.2) + range(rng, -0.04, 0.04);
    const d = startDist - range(rng, 30, 70);
    return { x: Math.cos(a) * d, y: Math.sin(a) * d };
  });
  // Derived without the rng, so existing systems stay the same.
  const edge = Math.max(belt.outer, ...planets.map((p) => p.orbitRadius)) + 160;
  const apAngle = startAngle + 0.3;
  // Calm, Kepler-like orbits: the innermost planet takes about 2 hours, the outermost orbit about 8 (Julian, 2026-12-13: a bit faster than 6/24 h, so the motion is visible).
  const period = orbitPeriods(planets[0]?.orbitRadius ?? belt.inner, Math.max(belt.outer, ...planets.map((p) => p.orbitRadius)));
  for (const p of planets) p.periodMin = period(p.orbitRadius);
  return {
    accessPoint: { x: Math.cos(apAngle) * edge, y: Math.sin(apAngle) * edge },
    spaceSites,
    seed,
    name: systemName,
    star,
    planets,
    belt: { ...belt, periodMin: period((belt.inner + belt.outer) / 2), asteroids },
    start: { x: Math.cos(startAngle) * startDist, y: Math.sin(startAngle) * startDist },
  };
}

/** Orbit time in minutes for a radius: INNER_PERIOD_MIN at the innermost orbit, OUTER_PERIOD_MIN at the outermost. */
export const INNER_PERIOD_MIN = 2 * 60;
export const OUTER_PERIOD_MIN = 8 * 60;
function orbitPeriods(innerR: number, outerR: number): (r: number) => number {
  const k = outerR > innerR ? Math.log(OUTER_PERIOD_MIN / INNER_PERIOD_MIN) / Math.log(outerR / innerR) : 1.5;
  return (r) => INNER_PERIOD_MIN * Math.pow(Math.max(r, 1) / innerR, k);
}

/** Planet position at a real time (ms since epoch). Orbits continue while the game is closed. */
export function planetPosition(p: PlanetDef, nowMs: number): { x: number; y: number } {
  const angle = p.phase + ((nowMs / 60_000) / p.periodMin) * Math.PI * 2;
  return { x: Math.cos(angle) * p.orbitRadius, y: Math.sin(angle) * p.orbitRadius };
}

export function beltRotation(system: SystemDef, nowMs: number): number {
  return ((nowMs / 60_000) / system.belt.periodMin) * Math.PI * 2;
}

/**
 * Everything that belongs to the belt (fields, the Nexus, the stations near it, field storages) turns with it.
 * The angle comes from the clock, never from summing steps, so after offline time it is right at once.
 */
export function onBelt(system: SystemDef, p: { x: number; y: number }, nowMs: number): { x: number; y: number } {
  const a = beltRotation(system, nowMs);
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

/** Distance from the star of a place; constant over time, since everything moves on circles. */
export function sunDistance(p: { x: number; y: number }): number {
  return Math.hypot(p.x, p.y);
}
