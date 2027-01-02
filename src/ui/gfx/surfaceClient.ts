import type { TextureQuality } from "../../core";
import type { SurfaceMaps, SurfaceSpec } from "./surface";
import type { SurfaceJob } from "./surface.worker";

/** Texture sizes and detail per quality level. "low" keeps the simple look from before. */
export const QUALITY = {
  low: { globe: 0, disc: 0, octaves: 4, sphereSegments: 48, asteroidDetail: 3, stars: 1500, pixelRatio: 1, livery: 1024 },
  medium: { globe: 1024, disc: 128, octaves: 6, sphereSegments: 64, asteroidDetail: 4, stars: 3000, pixelRatio: 1.5, livery: 1024 },
  high: { globe: 2048, disc: 256, octaves: 7, sphereSegments: 128, asteroidDetail: 5, stars: 6000, pixelRatio: 2, livery: 2048 },
} as const satisfies Record<TextureQuality, unknown>;

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, (data: { maps?: SurfaceMaps; disc?: Uint8ClampedArray }) => void>();

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL("./surface.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<{ id: number; maps?: SurfaceMaps; disc?: Uint8ClampedArray }>) => {
      pending.get(e.data.id)?.(e.data);
      pending.delete(e.data.id);
      // Release the worker (and its memory) when nothing is queued.
      if (pending.size === 0) {
        worker?.terminate();
        worker = null;
      }
    };
  }
  return worker;
}

type JobBody = SurfaceJob extends infer J ? (J extends SurfaceJob ? Omit<J, "id"> : never) : never;

function run<T>(job: JobBody, pick: (d: { maps?: SurfaceMaps; disc?: Uint8ClampedArray }) => T): Promise<T> {
  const id = nextId++;
  return new Promise((resolve) => {
    pending.set(id, (d) => resolve(pick(d)));
    getWorker().postMessage({ ...job, id } as SurfaceJob);
  });
}

export const surfaceMaps = (spec: SurfaceSpec, width: number): Promise<SurfaceMaps> => run({ type: "maps", spec, width }, (d) => d.maps!);

export const surfaceDisc = (spec: SurfaceSpec, size: number): Promise<Uint8ClampedArray> => run({ type: "disc", spec, size }, (d) => d.disc!);

/** The same world in 2D and 3D: one seed per planet. */
export function planetSpec(systemSeed: number, planet: { id: string; kind: SurfaceSpec["kind"]; color: number }, octaves: number): SurfaceSpec {
  let h = systemSeed ^ 2166136261;
  for (let i = 0; i < planet.id.length; i++) h = Math.imul(h ^ planet.id.charCodeAt(i), 16777619);
  return { kind: planet.kind, color: planet.color, seed: h >>> 0, octaves };
}

/** RGBA pixels to a canvas, for textures. */
export function pixelsToCanvas(px: Uint8ClampedArray, width: number, height: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(px), width, height), 0, 0);
  return c;
}
