/** Seeded 3D value noise and fractal sums for procedural surfaces. Pure math, no DOM. */
export function makeNoise3(seed: number): (x: number, y: number, z: number) => number {
  const perm = new Uint8Array(512);
  let s = seed >>> 0 || 1;
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [p[i], p[j]] = [p[j]!, p[i]!];
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]!;
  const vals = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    vals[i] = s / 4294967296;
  }
  const h = (x: number, y: number, z: number) => vals[perm[perm[perm[x & 255]! + (y & 255)]! + (z & 255)]!]!;
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y, z) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = fade(x - xi), yf = fade(y - yi), zf = fade(z - zi);
    const l = (a: number, b: number, t: number) => a + (b - a) * t;
    const x0 = l(h(xi, yi, zi), h(xi + 1, yi, zi), xf);
    const x1 = l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), xf);
    const x2 = l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), xf);
    const x3 = l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), xf);
    return l(l(x0, x1, yf), l(x2, x3, yf), zf);
  };
}

/** Fractal sum in 0..1. */
export function fbm(noise: (x: number, y: number, z: number) => number, x: number, y: number, z: number, octaves: number): number {
  let sum = 0, amp = 0.5, freq = 1, norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += noise(x * freq, y * freq, z * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}
