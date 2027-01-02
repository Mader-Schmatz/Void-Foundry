import { beforeAll, describe, expect, it } from "vitest";
import { Group, Mesh, Quaternion, Vector3 } from "three";

// The models paint small canvas textures; in node a do-nothing 2D context is enough.
beforeAll(() => {
  const ctx = new Proxy({}, { get: (_t, k) => (k === "createRadialGradient" || k === "createLinearGradient" ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
  (globalThis as { document?: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
});

describe("solar wings", () => {
  it("all panels of a ship stay parallel, facing the star, while the ship turns and moves", async () => {
    const { SolarArms, buildAurexShip } = await import("../src/ui/close/models");
    const ship = buildAurexShip();
    const arms = new SolarArms(ship.mounts, [0, 1, 2, 3, 4, 5].map((slot) => ({ slot, level: 4 })));
    ship.root.add(arms.group);
    const scene = new Group();
    scene.add(ship.root);
    const sunPos = new Vector3(-1200, 250, 800);
    for (const [ry, rx, x] of [[0, 0, 0], [2.1, 0.3, 40], [-1.2, -0.6, -90]] as const) {
      ship.root.rotation.set(rx, ry, 0);
      ship.root.position.set(x, 3, -x / 2);
      for (let i = 0; i < 60; i++) arms.update(0.1, sunPos, true);
      const centre = arms.group.getWorldPosition(new Vector3());
      const sun = sunPos.clone().sub(centre).normalize();
      const normals: Vector3[] = [];
      arms.group.traverse((o) => {
        const m = o as Mesh;
        const p = (m.geometry as { parameters?: { width?: number } } | undefined)?.parameters;
        if (m.isMesh && p?.width === 0.04) normals.push(new Vector3(1, 0, 0).applyQuaternion(m.getWorldQuaternion(new Quaternion())));
      });
      expect(normals.length).toBe(24);
      for (const n of normals) expect(Math.abs(n.dot(sun))).toBeCloseTo(1, 6);
      // One direction for the whole ship: the same as the arms report.
      expect(arms.sun.distanceTo(sun)).toBeLessThan(1e-9);
    }
    // The first import of the 3D models compiles three.js: give a cold start time.
  }, 30_000);
});
