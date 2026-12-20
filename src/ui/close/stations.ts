/**
 * Space station and trade station in the same working-spacecraft style as the miner: worn off-white
 * pressure modules, blue panels, safety orange for docking gear and anything that moves, gold foil,
 * white radiators and position lights. Every part has a job.
 *
 * Both are built from merged parts per material (few draw calls); only the container loads, the solar
 * arms and the turning dish are separate objects.
 *
 * Space station (ISS-like): a long truss across (z) carries up to 8 solar wings (4 per side) and the
 * radiators; the pressurised modules run along x below it, the ship docks at the +x end, the miners at
 * an open drone bay under the -x end; the storage containers hang in a cargo frame under the core.
 *
 * Trade station: a different silhouette, round instead of long: a tall drum with a wide docking ring,
 * six docking arms with lights, cargo racks on the ring and a beacon mast on top.
 */
import {
  Box3, BoxGeometry, BufferGeometry, CapsuleGeometry, CylinderGeometry, Euler, Group, Matrix4, Mesh, Quaternion, SphereGeometry,
  TorusGeometry, Vector3, type Material,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { minerMaterials, type MinerMaterials } from "./miner";
import { glowSprite, setCrateFill, type ContainerKind, type CrateView, type NexusModel } from "./models";

type Mat = keyof MinerMaterials;

const place = (g: BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): BufferGeometry =>
  g.applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(sx, sy, sz)));

/** Collects geometry per material and merges it into one mesh each. */
class Kit {
  private parts = new Map<Mat, BufferGeometry[]>();
  /** Bounding box of every part (local), for collision checks. */
  readonly boxes: Box3[] = [];
  constructor(readonly mats: MinerMaterials) {}
  add(mat: Mat, g: BufferGeometry): void {
    g.computeBoundingBox();
    if (g.boundingBox) this.boxes.push(g.boundingBox.clone());
    const list = this.parts.get(mat) ?? [];
    list.push(g.index ? g.toNonIndexed() : g);
    this.parts.set(mat, list);
  }
  /** A box between two points (truss members, braces, pipes). */
  beam(mat: Mat, a: Vector3, b: Vector3, t: number): void {
    const d = b.clone().sub(a);
    const g = new BoxGeometry(t, t, d.length());
    const m = new Matrix4().lookAt(new Vector3(), d, Math.abs(d.y) > 0.99 * d.length() ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0));
    g.applyMatrix4(m);
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    this.add(mat, g);
  }
  /** A cylinder along x. */
  tube(mat: Mat, x: number, y: number, z: number, r: number, len: number, seg = 20, r2 = r): void {
    this.add(mat, place(new CylinderGeometry(r2, r, len, seg), x, y, z, 0, 0, -Math.PI / 2));
  }
  build(into: Group): void {
    for (const [mat, list] of this.parts) into.add(new Mesh(mergeGeometries(list)!, this.mats[mat] as Material));
  }
}

/** A square lattice truss from a to b (along one axis), with diagonal braces. */
function truss(k: Kit, a: Vector3, b: Vector3, w: number): void {
  const d = b.clone().sub(a);
  const len = d.length();
  const ax = d.clone().normalize();
  const up = Math.abs(ax.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
  const s1 = new Vector3().crossVectors(ax, up).normalize().multiplyScalar(w / 2);
  const s2 = new Vector3().crossVectors(ax, s1).normalize().multiplyScalar(w / 2);
  const corners = [s1.clone().add(s2), s1.clone().sub(s2), s1.clone().negate().sub(s2), s1.clone().negate().add(s2)];
  for (const c of corners) k.beam("frame", a.clone().add(c), b.clone().add(c), 0.22);
  const n = Math.max(1, Math.round(len / (w * 1.2)));
  for (let i = 0; i <= n; i++) {
    const p = a.clone().add(ax.clone().multiplyScalar((len * i) / n));
    for (let j = 0; j < 4; j++) k.beam("steel", p.clone().add(corners[j]!), p.clone().add(corners[(j + 1) % 4]!), 0.12);
    if (i < n) {
      const q = a.clone().add(ax.clone().multiplyScalar((len * (i + 1)) / n));
      k.beam("steel", p.clone().add(corners[0]!), q.clone().add(corners[1]!), 0.08);
      k.beam("steel", p.clone().add(corners[2]!), q.clone().add(corners[3]!), 0.08);
    }
  }
}

/** A pressurised module along x: hull, end caps, orange bands, blue panels and a few foil patches. */
function module(k: Kit, x: number, y: number, z: number, r: number, len: number, panels = true): void {
  k.tube("paint", x, y, z, r, len, 24);
  for (const sx of [-1, 1]) k.add("paint", place(new SphereGeometry(r, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), x + (sx * len) / 2, y, z, 0, 0, -sx * Math.PI / 2, 1, 0.35, 1));
  for (const sx of [-0.5, 0.5]) k.tube("orange", x + sx * (len - 0.4), y, z, r + 0.06, 0.3, 24);
  if (panels) {
    for (const c of [-Math.PI / 2, Math.PI / 2])
      k.add("navy", place(new CylinderGeometry(r + 0.03, r + 0.03, len * 0.6, 24, 1, true, c - 0.5, 1.0), x, y, z, 0, 0, -Math.PI / 2));
    k.add("foil", place(new CylinderGeometry(r + 0.04, r + 0.04, len * 0.22, 24, 1, true, Math.PI - 0.6, 1.2), x + len * 0.18, y, z, 0, 0, -Math.PI / 2));
  }
}

/** A docking port pointing along +x: adapter, orange collar with hazard ring and lights. */
function dockPort(k: Kit, x: number, y: number, z: number, r: number): Vector3 {
  k.tube("frame", x, y, z, r * 0.8, 1.2, 16, r * 0.7);
  k.tube("orange", x + 0.8, y, z, r * 0.85, 0.4, 20);
  k.tube("hazard", x + 1.1, y, z, r * 0.86, 0.2, 20);
  k.add("steel", place(new TorusGeometry(r * 0.7, 0.08, 6, 20), x + 1.25, y, z, 0, Math.PI / 2, 0));
  k.add("green", place(new SphereGeometry(0.12, 8, 6), x + 1.2, y + r * 0.95, z));
  k.add("red", place(new SphereGeometry(0.12, 8, 6), x + 1.2, y - r * 0.95, z));
  return new Vector3(x + 1.4, y, z);
}

/** Radiator: a row of white panels on a hinge beam, edge-on to the star. */
function radiator(k: Kit, x: number, y: number, z: number, panels: number, down = true): void {
  const s = down ? -1 : 1;
  k.beam("frame", new Vector3(x, y, z), new Vector3(x, y + s * (panels * 1.6 + 0.4), z), 0.2);
  for (let i = 0; i < panels; i++) {
    k.add("paint", place(new BoxGeometry(3.2, 1.4, 0.06), x + 1.8, y + s * (1 + i * 1.6), z));
    k.add("steel", place(new BoxGeometry(3.3, 0.08, 0.1), x + 1.8, y + s * (0.27 + i * 1.6), z));
  }
}

/** Container cage with its load and a status lamp; the load shows the fill level (setCrateFill). */
function crate(mats: MinerMaterials, kind: ContainerKind): { group: Group; view: CrateView } {
  const big = kind === "complex";
  const w = big ? 4.6 : 2.6;
  const h = 2.4;
  const d = 2.4;
  const g = new Group();
  const k = new Kit(mats);
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) k.add("orange", place(new BoxGeometry(0.18, h, 0.18), (x * (w - 0.18)) / 2, 0, (z * (d - 0.18)) / 2));
  for (const y of [-1, 1]) {
    for (const z of [-1, 1]) k.add("orange", place(new BoxGeometry(w, 0.16, 0.16), 0, (y * (h - 0.16)) / 2, (z * (d - 0.16)) / 2));
    for (const x of [-1, 1]) k.add("orange", place(new BoxGeometry(0.16, 0.16, d), (x * (w - 0.16)) / 2, (y * (h - 0.16)) / 2, 0));
  }
  k.add("frame", place(new BoxGeometry(w - 0.2, 0.08, d - 0.2), 0, -h / 2 + 0.06, 0));
  for (let x = -w / 2 + 0.6; x < w / 2 - 0.3; x += 0.6) k.add("steel", place(new BoxGeometry(0.04, h - 0.3, 0.04), x, 0, d / 2 - 0.09));
  k.add("hazard", place(new BoxGeometry(w * 0.6, 0.18, 0.02), 0, h / 2 - 0.3, -d / 2 + 0.05));
  k.build(g);
  const load = new Mesh(new BoxGeometry(w - 0.45, h - 0.35, d - 0.45), mats.ore);
  g.add(load);
  const lamp = glowSprite(0xffffff, 1.2, 0.9);
  lamp.position.set(0, h / 2 + 0.45, 0);
  g.add(lamp);
  const view: CrateView = { load, lamp, height: h - 0.35 };
  setCrateFill(view, 0);
  return { group: g, view };
}

/** The player's space station. Returns the same shape as the old Nexus model, so the scene code stays the same. */
export function buildSpaceStation(opts: { containers?: readonly ContainerKind[] } = {}): NexusModel {
  const mats = minerMaterials();
  const root = new Group();
  const k = new Kit(mats);

  // Main truss across the station, carrying the solar arms at both ends and the radiators.
  const ty = 4.2;
  truss(k, new Vector3(0, ty, -12), new Vector3(0, ty, 12), 1.6);
  // Pressurised core below it, along x: node, lab, habitat; a docking adapter at +x for the ship.
  module(k, -9, 0, 0, 2.1, 6);
  k.tube("paint", -4.6, 0, 0, 2.4, 2.6, 24);
  module(k, 1.2, 0, 0, 2.2, 7);
  module(k, 8.4, 0, 0, 1.8, 4.6, false);
  const port = dockPort(k, 10.8, 0, 0, 1.4);
  // Node to truss: a short tower with a hatch ring.
  k.tube("frame", -4.6, 2.6, 0, 0.6, 0.8, 12);
  k.add("frame", place(new CylinderGeometry(0.5, 0.6, ty - 2.2, 12), -4.6, (ty + 2.2) / 2, 0));
  k.add("frame", place(new CylinderGeometry(0.5, 0.6, ty - 2.2, 12), 1.2, (ty + 2.2) / 2, 0));
  // A side module with a cupola (window ring) for the crew.
  k.add("paint", place(new CylinderGeometry(1.2, 1.2, 3, 20), -4.6, 0, 3.2, Math.PI / 2, 0, 0));
  k.add("paint", place(new SphereGeometry(1.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), -4.6, 0, 4.7, Math.PI / 2, 0, 0, 1, 0.5, 1));
  k.add("white", place(new TorusGeometry(0.7, 0.06, 6, 16), -4.6, 0, 5.25));
  // Open drone bay under the -x end: an orange frame with a landing deck and floodlights.
  const bay = new Vector3(-9, -3.4, 0);
  k.add("frame", place(new BoxGeometry(5.6, 0.25, 4.4), bay.x, bay.y - 1.2, 0));
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) k.add("orange", place(new BoxGeometry(0.25, 2.4, 0.25), bay.x + x * 2.7, bay.y, z * 2.1));
  for (const z of [-1, 1]) k.add("orange", place(new BoxGeometry(5.6, 0.25, 0.25), bay.x, bay.y + 1.2, z * 2.1));
  k.add("hazard", place(new BoxGeometry(5.4, 0.04, 0.5), bay.x, bay.y - 1.05, 1.8));
  k.add("hazard", place(new BoxGeometry(5.4, 0.04, 0.5), bay.x, bay.y - 1.05, -1.8));
  for (const x of [-2, 0, 2]) k.add("white", place(new SphereGeometry(0.14, 8, 6), bay.x + x, bay.y + 1.0, 0));
  // Radiators on the truss, hanging down on both sides.
  for (const z of [-7.5, 7.5]) radiator(k, 0.6, ty - 0.8, z, 3, true);
  // Position lights at the truss tips, strobe on the habitat.
  k.add("red", place(new SphereGeometry(0.18, 8, 6), 0, ty + 1, -12.2));
  k.add("green", place(new SphereGeometry(0.18, 8, 6), 0, ty + 1, 12.2));
  k.add("white", place(new SphereGeometry(0.16, 8, 6), 1.2, 2.35, 0));

  // Cargo frame under the core for the storage containers: a keel beam with hangers.
  const keelY = -4.2;
  k.beam("frame", new Vector3(-3, keelY + 1.6, 0), new Vector3(9, keelY + 1.6, 0), 0.35);
  for (const x of [-1, 3, 7]) k.beam("frame", new Vector3(x, keelY + 1.6, 0), new Vector3(x, -1.9, 0), 0.25);
  k.build(root);

  const crates: CrateView[] = [];
  const solids: Box3[] = [...k.boxes];
  (opts.containers ?? []).forEach((kind, i) => {
    const c = crate(mats, kind);
    // Two rows, one on each side of the keel; complex containers are longer.
    const x = -1.6 + Math.floor(i / 2) * 5.4;
    c.group.position.set(x + (kind === "complex" ? 1 : 0), keelY, i % 2 ? -1.5 : 1.5);
    root.add(c.group);
    crates.push(c.view);
    c.group.updateMatrix();
    solids.push(new Box3().setFromObject(c.group));
  });

  // A dish antenna that slowly turns (the scene spins "rings").
  const dish = new Group();
  const dk = new Kit(mats);
  dk.add("frame", place(new CylinderGeometry(0.12, 0.12, 1.6, 8), 0, 0.8, 0));
  dk.add("paint", place(new SphereGeometry(1.1, 16, 6, 0, Math.PI * 2, 0, Math.PI * 0.32), 0, 2.2, 0.4, Math.PI * 0.75, 0, 0));
  dk.build(dish);
  dish.position.set(8.4, 1.8, 0);
  root.add(dish);

  // Solar wings: 8 mounts at the truss ends, alternating sides (slot 0 right, 1 left, ...).
  const mounts: NexusModel["mounts"] = [];
  for (let i = 0; i < 8; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    mounts.push({ pos: new Vector3(0, 0, side * (14 + Math.floor(i / 2) * 4.6)), dir: new Vector3(0, 0, side) });
  }
  return { root, rings: [dish], port: { x: port.x, y: port.y, z: port.z }, mounts, solarAnchor: new Vector3(0.8, ty, 0), crates, solids };
}

/** Where the trade station's solar truss sits, and its two wings. */
export const TRADE_HUB_SOLAR = {
  anchor: new Vector3(0.8, 13, 0),
  mounts: [1, -1].map((side) => ({ pos: new Vector3(0, 0, side * 4), dir: new Vector3(0, 0, side) })),
};

/** The trade station: drum, docking ring with six arms, cargo racks, beacon mast. Ports are in userData.ports. */
export function buildTradeHub(): Group {
  const mats = minerMaterials();
  const g = new Group();
  const k = new Kit(mats);
  // The drum: three tiers, blue bands, an orange collar; a foil-wrapped equipment deck below.
  k.add("paint", place(new CylinderGeometry(5, 5, 7, 32), 0, 0, 0));
  k.add("navy", place(new CylinderGeometry(5.05, 5.05, 1.6, 32, 1, true), 0, 1.6, 0));
  k.add("orange", place(new CylinderGeometry(5.1, 5.1, 0.4, 32), 0, -1.2, 0));
  k.add("paint", place(new CylinderGeometry(3.2, 5, 2, 32), 0, 4.5, 0));
  k.add("paint", place(new CylinderGeometry(2.6, 2.6, 3, 24), 0, 7, 0));
  k.add("orange", place(new CylinderGeometry(2.7, 2.7, 0.3, 24), 0, 8.3, 0));
  k.add("foil", place(new CylinderGeometry(4, 3, 3, 24), 0, -5, 0));
  k.add("frame", place(new CylinderGeometry(1.5, 2.5, 2, 16), 0, -7.4, 0));
  // Window rows on the drum.
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    k.add("white", place(new BoxGeometry(0.5, 0.25, 0.05), Math.cos(a) * 5.04, 0.4, Math.sin(a) * 5.04, 0, -a + Math.PI / 2, 0));
  }
  // Wide docking ring on six spokes.
  const R = 13;
  k.add("frame", place(new TorusGeometry(R, 0.9, 10, 64), 0, -1, 0, Math.PI / 2, 0, 0));
  k.add("navy", place(new TorusGeometry(R, 0.95, 4, 64, Math.PI * 2), 0, -1, 0, Math.PI / 2, 0, 0, 1, 1, 0.5));
  const ports: Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    k.beam("steel", new Vector3(c * 5, -1, s * 5), new Vector3(c * (R - 0.8), -1, s * (R - 0.8)), 0.5);
    // Docking arm: a tube outwards with an orange collar and lights.
    const base = new Vector3(c * (R + 0.6), -1, s * (R + 0.6));
    const tip = new Vector3(c * (R + 4.5), -1, s * (R + 4.5));
    k.add("paint", place(new CapsuleGeometry(0.7, 3.4, 4, 12), (base.x + tip.x) / 2, -1, (base.z + tip.z) / 2, 0, -a, Math.PI / 2));
    k.add("orange", place(new CylinderGeometry(0.9, 0.9, 0.5, 16), tip.x, -1, tip.z, 0, -a, Math.PI / 2));
    k.add("hazard", place(new CylinderGeometry(0.92, 0.92, 0.2, 16), tip.x - c * 0.35, -1, tip.z - s * 0.35, 0, -a, Math.PI / 2));
    k.add(i % 2 ? "red" : "green", place(new SphereGeometry(0.18, 8, 6), tip.x, 0, tip.z));
    ports.push(tip.clone().add(new Vector3(c * 2, 0, s * 2)));
    // Cargo racks between the arms: stacked containers in mixed colours on a frame.
    const b = a + Math.PI / 6;
    const rc = new Vector3(Math.cos(b) * R, -1, Math.sin(b) * R);
    k.add("frame", place(new BoxGeometry(0.3, 3.6, 3.6), rc.x, -1, rc.z, 0, -b, 0));
    const colors: Mat[] = ["orange", "navy", "paint", "foil"];
    for (let j = 0; j < 4; j++) {
      const out = new Vector3(Math.cos(b), 0, Math.sin(b)).multiplyScalar(j < 2 ? 1.1 : 2.8);
      k.add(colors[(i + j) % 4]!, place(new BoxGeometry(1.6, 1.5, 1.6), rc.x + out.x, -1 + (j % 2 ? 0.8 : -0.8), rc.z + out.z, 0, -b, 0));
    }
  }
  // Beacon mast on top with a lattice and a bright light; antennas below.
  truss(k, new Vector3(0, 8.4, 0), new Vector3(0, 16, 0), 0.8);
  k.add("frame", place(new CylinderGeometry(0.06, 0.06, 4, 6), 1.2, -9, 0.6));
  k.add("frame", place(new CylinderGeometry(0.06, 0.06, 3, 6), -1, -8.8, -0.8));
  k.build(g);
  const beacon = glowSprite(0xffb050, 4, 0.95);
  beacon.position.set(0, 16.6, 0);
  g.add(beacon);
  for (const p of ports) {
    const l = glowSprite(0x7fc4ff, 1.6, 0.8);
    l.position.copy(p);
    g.add(l);
  }
  g.userData.ports = ports;
  return g;
}

