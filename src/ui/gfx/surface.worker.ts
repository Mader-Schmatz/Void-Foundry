/// <reference lib="webworker" />
import { renderDisc, renderSurfaceMaps, type SurfaceSpec } from "./surface";

export type SurfaceJob =
  | { id: number; type: "maps"; spec: SurfaceSpec; width: number }
  | { id: number; type: "disc"; spec: SurfaceSpec; size: number };

/** Builds planet textures off the main thread, so the map never stutters. */
self.onmessage = (e: MessageEvent<SurfaceJob>) => {
  const job = e.data;
  if (job.type === "maps") {
    const m = renderSurfaceMaps(job.spec, job.width);
    const buffers = [m.color.buffer, m.bump?.buffer, m.glow?.buffer].filter((b): b is ArrayBuffer => b instanceof ArrayBuffer);
    (self as unknown as Worker).postMessage({ id: job.id, maps: m }, buffers);
  } else {
    const px = renderDisc(job.spec, job.size);
    (self as unknown as Worker).postMessage({ id: job.id, disc: px }, [px.buffer as ArrayBuffer]);
  }
};
