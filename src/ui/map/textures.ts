import { Texture } from "pixi.js";

/** Radial gradient drawn once on a canvas; used for the star glow and planet shading. */
export function radialTexture(size: number, stops: [number, string][], cx = 0.5, cy = 0.5): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(size * cx, size * cy, 0, size * cx, size * cy, size / 2);
  for (const [at, color] of stops) g.addColorStop(at, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return Texture.from(canvas);
}

export function hex(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}

/** Mixes a color towards black (f < 1) or white (f > 1). */
export function shade(color: number, f: number): number {
  const ch = (shift: number) => {
    const c = (color >> shift) & 0xff;
    const v = f <= 1 ? c * f : c + (255 - c) * (f - 1);
    return Math.max(0, Math.min(255, Math.round(v)));
  };
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}
