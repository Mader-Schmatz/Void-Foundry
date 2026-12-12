import { fbm, makeNoise3 } from "./noise";

/** Planet kinds as in the core; repeated here so the worker does not pull in the core. */
export type SurfaceKind = "lava" | "rocky" | "ocean" | "ice" | "gas";

export interface SurfaceSpec {
  kind: SurfaceKind;
  /** Base color 0xRRGGBB. */
  color: number;
  seed: number;
  octaves: number;
}

type RGB = [number, number, number];

const rgb = (c: number): RGB => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const mix = (a: RGB, b: RGB, t: number): RGB => {
  const k = Math.min(1, Math.max(0, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
};
const scale = (a: RGB, f: number): RGB => [a[0] * f, a[1] * f, a[2] * f];
const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

export interface Sample {
  rgb: RGB;
  /** 0..1, for bump maps. */
  height: number;
  /** 0..1, glowing parts (lava). */
  glow: number;
}

/**
 * Builds the color function of one planet. Input is a point on the unit sphere,
 * so maps have no seams and the 2D discs and 3D globes show the same world.
 */
export function makeSurface(spec: SurfaceSpec): (x: number, y: number, z: number) => Sample {
  const n = makeNoise3(spec.seed);
  const n2 = makeNoise3(spec.seed ^ 0x9e3779b9);
  const base = rgb(spec.color);
  const oct = spec.octaves;
  // Craters for rocky worlds: fixed points on the sphere.
  let s = spec.seed >>> 0 || 7;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const craters = Array.from({ length: spec.kind === "rocky" ? 40 : spec.kind === "ice" ? 12 : 0 }, () => {
    const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - u * u);
    return { x: r * Math.cos(a), y: u, z: r * Math.sin(a), size: 0.03 + rnd() * rnd() * 0.16 };
  });

  switch (spec.kind) {
    case "ocean": {
      const deep: RGB = [14, 38, 92], shallow: RGB = [40, 104, 160], sand: RGB = [196, 184, 140];
      const grass: RGB = [72, 120, 60], forest: RGB = [38, 78, 40], rock: RGB = [116, 100, 84], snow: RGB = [240, 244, 248];
      return (x, y, z) => {
        const h = fbm(n, x * 1.8 + 5, y * 1.8, z * 1.8, oct);
        const lat = Math.abs(y);
        let c: RGB;
        if (h < 0.5) c = mix(deep, shallow, smooth(0.36, 0.5, h));
        else if (h < 0.515) c = sand;
        else {
          const moist = fbm(n2, x * 3, y * 3, z * 3, Math.max(2, oct - 2));
          c = mix(mix(grass, forest, moist * 1.4 - 0.3), rock, smooth(0.6, 0.72, h));
          c = mix(c, snow, smooth(0.74, 0.8, h));
        }
        // Polar ice, frayed by noise.
        c = mix(c, snow, smooth(0.78, 0.86, lat + (h - 0.5) * 0.3));
        // Clouds.
        const cl = fbm(n2, x * 2.6 + 11, y * 5, z * 2.6, Math.max(2, oct - 1));
        c = mix(c, [250, 252, 255], smooth(0.52, 0.68, cl) * 0.85);
        return { rgb: c, height: Math.max(0.5, h), glow: 0 };
      };
    }
    case "lava": {
      const crust = scale(base, 0.28), crust2 = scale(base, 0.5);
      return (x, y, z) => {
        const h = fbm(n, x * 2.2, y * 2.2, z * 2.2, oct);
        const r = Math.abs(fbm(n2, x * 3.5, y * 3.5, z * 3.5, Math.max(2, oct - 1)) - 0.5);
        const crack = 1 - smooth(0.0, 0.035, r);
        const pool = smooth(0.36, 0.3, h);
        const glow = Math.max(crack, pool);
        let c = mix(crust, crust2, h * 1.5 - 0.4);
        c = mix(c, mix([255, 90, 20], [255, 210, 90], glow * glow), glow);
        return { rgb: c, height: h * (1 - glow * 0.6), glow };
      };
    }
    case "ice": {
      const ice: RGB = [222, 236, 248], blue: RGB = [120, 170, 214];
      return (x, y, z) => {
        const h = fbm(n, x * 2, y * 2, z * 2, oct);
        const r = Math.abs(fbm(n2, x * 4, y * 4, z * 4, Math.max(2, oct - 1)) - 0.5);
        const crevasse = 1 - smooth(0.0, 0.025, r);
        let c = mix(mix(blue, ice, smooth(0.35, 0.6, h)), base, 0.15);
        c = mix(c, [70, 110, 160], crevasse * 0.8);
        for (const k of craters) {
          const d = Math.hypot(x - k.x, y - k.y, z - k.z) / k.size;
          if (d < 1.2) c = mix(c, [250, 252, 255], (1 - smooth(0.7, 1.2, d)) * 0.5);
        }
        return { rgb: c, height: h - crevasse * 0.2, glow: 0 };
      };
    }
    case "gas": {
      const light = mix(base, [255, 245, 230], 0.35), dark = scale(base, 0.7), accent = mix(base, [190, 110, 70], 0.4);
      return (x, y, z) => {
        const turb = fbm(n, x * 2, y * 6, z * 2, oct) - 0.5;
        const v = y * 7 + turb * 2.2;
        const band = Math.sin(v * Math.PI) * 0.5 + 0.5;
        const fine = fbm(n2, x * 3, y * 24, z * 3, Math.max(2, oct - 2));
        let c = mix(dark, light, band);
        c = mix(c, accent, smooth(0.55, 0.75, fine) * 0.45);
        // A big storm.
        const d = Math.hypot((x - 0.75) * 1.0, (y + 0.3) * 1.8, (z - 0.55) * 1.0);
        c = mix(c, [200, 110, 80], (1 - smooth(0.12, 0.2, d + turb * 0.05)) * 0.7);
        return { rgb: c, height: 0.5, glow: 0 };
      };
    }
    default: {
      const lightC = mix(base, [255, 255, 255], 0.25), darkC = scale(base, 0.55);
      return (x, y, z) => {
        const h = fbm(n, x * 2.4, y * 2.4, z * 2.4, oct);
        const ridge = 1 - Math.abs(fbm(n2, x * 3, y * 3, z * 3, Math.max(2, oct - 1)) * 2 - 1);
        let height = h * 0.7 + ridge * 0.3;
        let c = mix(darkC, lightC, smooth(0.3, 0.75, height));
        for (const k of craters) {
          const d = Math.hypot(x - k.x, y - k.y, z - k.z) / k.size;
          if (d < 1.25) {
            const bowl = 1 - smooth(0.0, 0.9, d);
            const rim = Math.exp(-((d - 1) ** 2) / 0.02);
            height += rim * 0.15 - bowl * 0.2;
            c = mix(c, darkC, bowl * 0.45);
            c = mix(c, lightC, rim * 0.5);
          }
        }
        return { rgb: c, height: Math.min(1, Math.max(0, height)), glow: 0 };
      };
    }
  }
}

export interface SurfaceMaps {
  width: number;
  height: number;
  color: Uint8ClampedArray;
  /** Gray height map (RGBA), null for gas giants. */
  bump: Uint8ClampedArray | null;
  /** Emission map (RGBA) where something glows, else null. */
  glow: Uint8ClampedArray | null;
}

/** Equirectangular maps for a 3D globe. */
export function renderSurfaceMaps(spec: SurfaceSpec, width: number): SurfaceMaps {
  const height = width / 2;
  const f = makeSurface(spec);
  const color = new Uint8ClampedArray(width * height * 4);
  const wantBump = spec.kind !== "gas";
  const bump = wantBump ? new Uint8ClampedArray(width * height * 4) : null;
  const glow = spec.kind === "lava" ? new Uint8ClampedArray(width * height * 4) : null;
  for (let j = 0; j < height; j++) {
    const lat = (j / height) * Math.PI;
    const sy = Math.cos(lat), r = Math.sin(lat);
    for (let i = 0; i < width; i++) {
      const lon = (i / width) * Math.PI * 2;
      const s = f(r * Math.cos(lon), sy, r * Math.sin(lon));
      const o = (j * width + i) * 4;
      color[o] = s.rgb[0];
      color[o + 1] = s.rgb[1];
      color[o + 2] = s.rgb[2];
      color[o + 3] = 255;
      if (bump) {
        const g = s.height * 255;
        bump[o] = bump[o + 1] = bump[o + 2] = g;
        bump[o + 3] = 255;
      }
      if (glow) {
        glow[o] = 255 * s.glow;
        glow[o + 1] = 140 * s.glow * s.glow;
        glow[o + 2] = 30 * s.glow;
        glow[o + 3] = 255;
      }
    }
  }
  return { width, height, color, bump, glow };
}

/** A lit-from-nowhere disc for the 2D map (the map adds its own shading on top). */
export function renderDisc(spec: SurfaceSpec, size: number, tilt = 0.35): Uint8ClampedArray {
  const f = makeSurface(spec);
  const out = new Uint8ClampedArray(size * size * 4);
  const c = (size - 1) / 2;
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const x = (px - c) / c, y = (py - c) / c;
      const d2 = x * x + y * y;
      if (d2 > 1.02) continue;
      const z = Math.sqrt(Math.max(0, 1 - d2));
      // Tilt the globe a little so the poles are not in the middle.
      const ry = -y * ct + z * st, rz = y * st + z * ct;
      const s = f(x, ry, rz);
      const o = (py * size + px) * 4;
      const edge = Math.min(1, Math.max(0, (1.02 - d2) / 0.04));
      out[o] = s.rgb[0];
      out[o + 1] = s.rgb[1];
      out[o + 2] = s.rgb[2];
      out[o + 3] = 255 * edge;
    }
  }
  return out;
}
