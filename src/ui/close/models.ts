import {
  AdditiveBlending, BoxGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, SRGBColorSpace, Sprite, SpriteMaterial,
  TorusGeometry, Quaternion, Vector3, type BufferGeometry, type Material, type Object3D,
} from "three";
import { createRng, type PlanetKind } from "../../core";
import { fbm, makeNoise3 } from "../gfx/noise";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Aurex house colors: ivory hull, navy panels, gold trim. Corporate, not flashy. */
export const AUREX = { ivory: 0xece8df, navy: 0x15203a, gold: 0xc9a24a, light: 0xf0d58a, engine: 0x7fc4ff };

const std = (color: number, opts: Partial<{ metalness: number; roughness: number; emissive: number; emissiveIntensity: number }> = {}) =>
  new MeshStandardMaterial({ color, metalness: opts.metalness ?? 0.35, roughness: opts.roughness ?? 0.45, emissive: opts.emissive ?? 0, emissiveIntensity: opts.emissiveIntensity ?? 1 });

/** Soft additive glow sprite. */
export function glowSprite(color: number, size: number, opacity = 0.8): Sprite {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  const col = new Color(color);
  grad.addColorStop(0, `rgba(${col.r * 255},${col.g * 255},${col.b * 255},1)`);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  const s = new Sprite(new SpriteMaterial({ map: tex, blending: AdditiveBlending, depthWrite: false, transparent: true, opacity }));
  s.scale.set(size, size, 1);
  return s;
}

/** Hull livery: the wordmark and the house stripes, drawn once on a canvas. */
function liveryTexture(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ece8df";
  g.fillRect(0, 0, 1024, 256);
  g.fillStyle = "#15203a";
  g.fillRect(0, 150, 1024, 70);
  g.fillStyle = "#c9a24a";
  g.fillRect(0, 140, 1024, 8);
  g.fillRect(0, 222, 1024, 4);
  // Emblem: a gold chevron "A" in a navy shield.
  g.save();
  g.translate(120, 75);
  g.fillStyle = "#15203a";
  g.beginPath();
  g.moveTo(-48, -52);
  g.lineTo(48, -52);
  g.lineTo(48, 18);
  g.lineTo(0, 56);
  g.lineTo(-48, 18);
  g.closePath();
  g.fill();
  g.strokeStyle = "#c9a24a";
  g.lineWidth = 5;
  g.stroke();
  g.fillStyle = "#c9a24a";
  g.beginPath();
  g.moveTo(0, -36);
  g.lineTo(30, 26);
  g.lineTo(16, 26);
  g.lineTo(0, -6);
  g.lineTo(-16, 26);
  g.lineTo(-30, 26);
  g.closePath();
  g.fill();
  g.fillRect(-12, 6, 24, 6);
  g.restore();
  g.fillStyle = "#15203a";
  g.font = "600 86px 'Segoe UI', system-ui, sans-serif";
  g.textBaseline = "middle";
  g.fillText("AUREX", 200, 70);
  g.font = "500 30px 'Segoe UI', system-ui, sans-serif";
  g.fillStyle = "#c9a24a";
  g.fillText("C O N S O R T I U M", 205, 124);
  g.fillStyle = "#f0d58a";
  g.font = "500 26px 'Segoe UI', system-ui, sans-serif";
  g.fillText("EXPANSION DIVISION  ·  ASSET NO. AX-0001  ·  PROPERTY OF AUREX CONSORTIUM", 30, 186);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Window rows: emissive dots on a dark strip. */
function windowTexture(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 32;
  const g = c.getContext("2d")!;
  g.fillStyle = "#0b1020";
  g.fillRect(0, 0, 512, 32);
  const rng = createRng(7);
  for (let x = 8; x < 504; x += 16) {
    g.fillStyle = rng() < 0.8 ? "#ffe6a8" : "#33405c";
    g.fillRect(x, 10, 9, 12);
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

export interface AurexShip {
  root: Group;
  /** Blinking navigation lights. */
  navLights: Mesh[];
  /** Communication dish on the habitat, turns slowly. */
  ring: Group;
  /** Hangar door under the habitat: drones leave and return here (local coordinates). */
  hangar: Vector3;
  /** Solar arms, one per panel slot; null until setSolar() was called. */
  solar: SolarArms | null;
  /** Mount points of the solar arms on the truss, in slot order (local). */
  mounts: { pos: Vector3; dir: Vector3 }[];
}

/** Grid of solar cells: navy cells, thin light lines, a gold frame. */
function solarTexture(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#c9a24a";
  g.fillRect(0, 0, 128, 256);
  g.fillStyle = "#142c56";
  g.fillRect(4, 4, 120, 248);
  g.strokeStyle = "rgba(160,190,240,0.35)";
  g.lineWidth = 1;
  for (let x = 4; x <= 124; x += 15) g.strokeRect(x, 4, 0.5, 248);
  for (let y = 4; y <= 252; y += 15) g.strokeRect(4, y, 120, 0.5);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** Radiator panel: light ceramic with coolant channels. */
function radiatorTexture(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#dcd8cf";
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = "#b9b4a8";
  for (let x = 6; x < 128; x += 12) g.fillRect(x, 0, 3, 128);
  g.fillStyle = "#8f8a7f";
  g.fillRect(0, 0, 128, 5);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** A long box from a to b (for truss members, braces, pipes). */
function strut(a: Vector3, b: Vector3, thick: number, mat: Material): Mesh {
  const len = a.distanceTo(b);
  const m = new Mesh(new BoxGeometry(thick, thick, len), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.lookAt(b);
  return m;
}

/**
 * The player's ship, hard sci-fi: every part has a job. Drive section with three engines and tanks at the back,
 * an open truss with radiators and the solar arm mounts in the middle, the habitat with command deck at the front,
 * and a drone hangar under it. Low poly with clean materials; the Aurex livery stays on the habitat.
 */
export function buildAurexShip(): AurexShip {
  const root = new Group();
  const livery = liveryTexture();
  const windows = windowTexture();
  const ivory = std(AUREX.ivory, { metalness: 0.2, roughness: 0.4 });
  const steel = std(0xa9adb6, { metalness: 0.7, roughness: 0.35 });
  const dark = std(0x2b2f38, { metalness: 0.6, roughness: 0.5 });
  const navy = std(AUREX.navy, { metalness: 0.5, roughness: 0.4 });
  const gold = std(AUREX.gold, { metalness: 0.9, roughness: 0.25, emissive: 0x3a2a08, emissiveIntensity: 0.5 });
  const foil = std(0xd8b04a, { metalness: 1, roughness: 0.35 });

  // --- Habitat and command module (front, +x) ---
  const hab = new Mesh(new CylinderGeometry(1.4, 1.4, 4.6, 8, 1), ivory);
  hab.rotation.z = Math.PI / 2;
  hab.position.x = 5.8;
  root.add(hab);
  const liveryMat = new MeshStandardMaterial({ map: livery, metalness: 0.2, roughness: 0.4 });
  for (const side of [-1, 1]) {
    const panel = new Mesh(new PlaneGeometry(4.2, 1.05), liveryMat);
    panel.position.set(5.8, -0.1, side * 1.3);
    if (side < 0) panel.rotation.y = Math.PI;
    root.add(panel);
    const win = new Mesh(new PlaneGeometry(4, 0.2), new MeshBasicMaterial({ map: windows }));
    win.position.set(5.8, 0.7, side * 1.27);
    if (side < 0) win.rotation.y = Math.PI;
    root.add(win);
  }
  const nose = new Mesh(new CylinderGeometry(0.75, 1.4, 1.6, 8, 1), ivory);
  nose.rotation.z = -Math.PI / 2;
  nose.position.x = 8.9;
  root.add(nose);
  // Command deck: a lit window ring around the nose.
  const bridge = new Mesh(new CylinderGeometry(1.06, 1.18, 0.3, 8, 1, true), new MeshStandardMaterial({ color: 0x0b1020, emissive: 0xffe6a8, emissiveIntensity: 0.9, side: DoubleSide }));
  bridge.rotation.z = -Math.PI / 2;
  bridge.position.x = 8.95;
  root.add(bridge);
  const port = new Mesh(new CylinderGeometry(0.4, 0.5, 0.6, 12), gold);
  port.rotation.z = Math.PI / 2;
  port.position.x = 10;
  root.add(port);
  for (const x of [3.5, 8.1]) {
    const band = new Mesh(new TorusGeometry(1.42, 0.07, 6, 16), gold);
    band.rotation.y = Math.PI / 2;
    band.position.x = x;
    root.add(band);
  }

  // Communication dish on top of the habitat.
  const ring = new Group();
  const mast = new Mesh(new CylinderGeometry(0.08, 0.08, 1.1, 6), steel);
  mast.position.y = 0.55;
  const dish = new Mesh(new SphereGeometry(0.75, 12, 6, 0, Math.PI * 2, 0, Math.PI / 3.2), std(0xece8df, { metalness: 0.3, roughness: 0.3 }));
  dish.material.side = DoubleSide;
  dish.rotation.x = Math.PI * 0.8;
  dish.position.y = 1.2;
  const feed = new Mesh(new CylinderGeometry(0.04, 0.04, 0.6, 5), gold);
  feed.position.set(0, 1.25, 0.25);
  feed.rotation.x = Math.PI / 2.5;
  ring.add(mast, dish, feed);
  ring.position.set(4.6, 1.35, 0);
  root.add(ring);
  // Aurex beacon on the habitat's back.
  const beacon = new Mesh(new BoxGeometry(0.45, 0.45, 0.45), new MeshStandardMaterial({ color: AUREX.gold, emissive: AUREX.light, emissiveIntensity: 0.9, metalness: 0.8, roughness: 0.2 }));
  beacon.position.set(7.1, 1.55, 0);
  beacon.rotation.y = Math.PI / 4;
  root.add(beacon);

  // --- Drone hangar under the front of the truss, door facing down ---
  const hangarBox = new Mesh(new BoxGeometry(2.4, 1.5, 2.2), navy);
  hangarBox.position.set(2.2, -1.35, 0);
  root.add(hangarBox);
  const door = new Mesh(new PlaneGeometry(1.6, 1.4), new MeshBasicMaterial({ color: AUREX.light }));
  door.rotation.x = Math.PI / 2;
  door.position.set(2.2, -2.11, 0);
  root.add(door);
  const hangarTrim = new Mesh(new BoxGeometry(2.45, 0.08, 2.25), gold);
  hangarTrim.position.set(2.2, -0.62, 0);
  root.add(hangarTrim);

  // --- Truss (open frame) from the drive to the habitat ---
  const x0 = -5.2;
  const x1 = 3.6;
  const h = 0.7;
  const corners = [new Vector3(0, h, h), new Vector3(0, h, -h), new Vector3(0, -h, -h), new Vector3(0, -h, h)];
  for (const c of corners) root.add(strut(new Vector3(x0, c.y, c.z), new Vector3(x1, c.y, c.z), 0.14, steel));
  const bays = 5;
  for (let i = 0; i <= bays; i++) {
    const x = x0 + ((x1 - x0) * i) / bays;
    for (let k = 0; k < 4; k++) {
      const a = corners[k]!;
      const b = corners[(k + 1) % 4]!;
      root.add(strut(new Vector3(x, a.y, a.z), new Vector3(x, b.y, b.z), 0.1, steel));
      if (i < bays) {
        // One diagonal brace per face and bay, alternating.
        const xn = x0 + ((x1 - x0) * (i + 1)) / bays;
        const flip = (i + k) % 2 === 0;
        root.add(strut(new Vector3(x, flip ? a.y : b.y, flip ? a.z : b.z), new Vector3(xn, flip ? b.y : a.y, flip ? b.z : a.z), 0.06, steel));
      }
    }
  }
  const spine = new Mesh(new CylinderGeometry(0.22, 0.22, x1 - x0, 8), navy);
  spine.rotation.z = Math.PI / 2;
  spine.position.x = (x0 + x1) / 2;
  root.add(spine);

  // Radiators above and below the aft truss: they dump the reactor's heat, edge-on to the star.
  const radMat = new MeshStandardMaterial({ map: radiatorTexture(), metalness: 0.2, roughness: 0.6, side: DoubleSide });
  for (const side of [-1, 1]) {
    // Separate light fins with gaps, so they never pass for solar panels.
    for (let f = 0; f < 4; f++) {
      const fin = new Mesh(new BoxGeometry(0.42, 1.6, 0.05), radMat);
      fin.position.set(-4.1 + f * 0.6, side * (h + 1.05), 0);
      root.add(fin);
    }
    root.add(strut(new Vector3(-3.2, side * h, 0), new Vector3(-3.2, side * (h + 0.2), 0), 0.12, steel));
  }

  // --- Drive section (back, -x): tanks, reactor, three engines ---
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const tank = new Mesh(new CylinderGeometry(0.62, 0.62, 2.4, 10), i === 0 ? foil : ivory);
    tank.rotation.z = Math.PI / 2;
    tank.position.set(-6.3, Math.cos(a) * 1.05, Math.sin(a) * 1.05);
    root.add(tank);
    for (const dx of [-0.9, 0.9]) {
      const band = new Mesh(new TorusGeometry(0.63, 0.05, 5, 12), gold);
      band.rotation.y = Math.PI / 2;
      band.position.set(-6.3 + dx, tank.position.y, tank.position.z);
      root.add(band);
    }
  }
  const reactor = new Mesh(new CylinderGeometry(0.9, 1.1, 1.2, 10), dark);
  reactor.rotation.z = Math.PI / 2;
  reactor.position.x = -8;
  root.add(reactor);
  const thrustPlate = new Mesh(new CylinderGeometry(1.5, 1.5, 0.25, 6), steel);
  thrustPlate.rotation.z = Math.PI / 2;
  thrustPlate.position.x = -8.7;
  root.add(thrustPlate);
  const bellMat = std(0x3a3e47, { metalness: 0.8, roughness: 0.4 });
  bellMat.side = DoubleSide;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const y = Math.cos(a) * 0.75;
    const z = Math.sin(a) * 0.75;
    const bell = new Mesh(new CylinderGeometry(0.22, 0.55, 1.2, 12, 1, true), bellMat);
    bell.rotation.z = Math.PI / 2;
    bell.position.set(-9.4, y, z);
    root.add(bell);
    const glow = glowSprite(AUREX.engine, 1.8, 0.85);
    glow.position.set(-10.1, y, z);
    root.add(glow);
  }

  // Navigation lights: red port, green starboard, white tail.
  const navLights: Mesh[] = [];
  for (const [color, pos] of [
    [0xff4040, [6.6, 0, -1.45]],
    [0x40ff70, [6.6, 0, 1.45]],
    [0xffffff, [-8.7, 1.6, 0]],
  ] as const) {
    const m = new Mesh(new SphereGeometry(0.09, 8, 8), new MeshBasicMaterial({ color }));
    m.position.set(pos[0], pos[1], pos[2]);
    navLights.push(m);
    root.add(m);
  }

  // Solar wings like on the ISS: a long cross truss at the middle of the ship, the wings in a line along it,
  // alternating left and right, further out with every slot.
  const mounts: AurexShip["mounts"] = [];
  for (let i = 0; i < 10; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    mounts.push({ pos: new Vector3(-0.8, 0, side * (7 + Math.floor(i / 2) * 4.6)), dir: new Vector3(0, 0, side) });
  }
  const joint = new Mesh(new BoxGeometry(1.2, 1.2, 1.9), steel);
  joint.position.set(-0.8, 0, 0);
  root.add(joint);
  return { root, navLights, ring, hangar: new Vector3(2.2, -2.3, 0), solar: null, mounts };
}

interface WingView {
  root: Group;
  blankets: Mesh[];
  mount: { pos: Vector3; dir: Vector3 };
  ext: number;
}

/**
 * Solar wings like on the ISS: a cross truss telescopes out of the ship's sides, the wings stand in a line
 * along it. Each wing is a mast with two long blankets up and two down; it turns about the truss so the
 * blankets face the star, also while the ship moves. The truss comes in while travelling (purely visual).
 */
export class SolarArms {
  readonly group = new Group();
  private wings: WingView[] = [];
  private beams: Mesh[] = [];
  private tex = solarTexture();
  private local = new Vector3();
  private centre = new Vector3();
  /** Unit direction to the star in world space, the same for every wing of this ship or station. */
  readonly sun = new Vector3();
  private inv = new Quaternion();

  constructor(
    private mounts: readonly { pos: Vector3; dir: Vector3 }[],
    panels: readonly { slot: number; level: number }[],
  ) {
    this.set(panels);
  }

  /** Rebuilds the wings; new ones start folded and deploy. */
  set(panels: readonly { slot: number; level: number }[]): void {
    const old = new Map(this.wings.map((w) => [w.mount, w.ext]));
    for (const c of [...this.group.children]) {
      this.group.remove(c);
      disposeTree(c);
    }
    this.wings = [];
    const steel = std(0xa9adb6, { metalness: 0.7, roughness: 0.35 });
    const cells = new MeshStandardMaterial({ map: this.tex, metalness: 0.5, roughness: 0.3, emissive: 0x0a1a38, emissiveIntensity: 0.6, side: DoubleSide });
    // One truss per side, as long as its outermost wing.
    this.beams = [1, -1].map((side) => {
      const beam = new Mesh(new BoxGeometry(0.5, 0.5, 1), steel);
      beam.userData.side = side;
      this.group.add(beam);
      return beam;
    });
    for (const p of panels) {
      const mount = this.mounts[p.slot];
      if (!mount) continue;
      // Long blankets of one fixed size. Each level adds one blanket in the order
      // 1 top outer, 2 top inner, 3 bottom outer, 4 bottom inner; from level 4 on the wing is complete.
      const len = 9;
      const outward = mount.dir.z >= 0 ? 1 : -1;
      const order = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
      const shown = Math.min(4, Math.max(1, p.level));
      const root = new Group();
      const mast = new Mesh(new BoxGeometry(0.12, len * 2 + 0.6, 0.12), steel);
      root.add(mast);
      const blankets: Mesh[] = [];
      for (const [up, side] of order.slice(0, shown)) {
        const off = side * outward * 0.85;
        const b = new Mesh(new BoxGeometry(0.04, len, 1.4), cells);
        b.userData.up = up;
        b.userData.len = len;
        b.position.set(0, up * (len / 2 + 0.3), off);
        root.add(b);
        blankets.push(b);
      }
      const box = new Mesh(new BoxGeometry(0.5, 0.6, 3.4), std(AUREX.ivory, { metalness: 0.3, roughness: 0.4 }));
      root.add(box);
      this.group.add(root);
      this.wings.push({ root, blankets, mount, ext: old.get(mount) ?? 0.02 });
    }
  }

  /**
   * dt in seconds; sunPos = where the star stands in world space; extended = target state of the wings.
   * The direction to the star is taken ONCE for the whole ship or station (from its centre, in world space)
   * and used for every wing, so all panels stay exactly parallel, also while the ship turns or moves.
   */
  update(dt: number, sunPos: Vector3, extended: boolean): void {
    this.group.updateWorldMatrix(true, false);
    this.group.getWorldPosition(this.centre);
    this.sun.copy(sunPos).sub(this.centre).normalize();
    // The star in ship coordinates: the wings turn about the truss (z) to face it.
    this.group.getWorldQuaternion(this.inv).invert();
    this.local.copy(this.sun).applyQuaternion(this.inv);
    // Two axes like the ISS: alpha about the truss, beta about the mast, so the cells face the star exactly.
    // The cells work on both faces, so the wing never turns past 90 degrees: blanket 1 stays on top.
    const flip = this.local.x < 0 ? -1 : 1;
    const alpha = Math.atan2(flip * this.local.y, flip * this.local.x);
    const beta = Math.atan2(-flip * this.local.z, Math.hypot(this.local.x, this.local.y));
    const goal = extended ? 1 : 0.04;
    const reach = [0, 0];
    for (const w of this.wings) {
      // About two seconds for a full stroke.
      w.ext += Math.sign(goal - w.ext) * Math.min(Math.abs(goal - w.ext), dt * 0.5);
      const { pos, dir } = w.mount;
      const out = Math.max(0, pos.z * dir.z - 1);
      const z = dir.z * (1 + out * Math.min(1, w.ext * 1.6));
      w.root.position.set(pos.x, pos.y, z);
      w.root.rotation.set(0, beta, alpha, "ZYX");
      // Blankets unfold after the truss is out.
      const unfold = Math.max(0.03, Math.min(1, (w.ext - 0.35) / 0.65));
      for (const b of w.blankets) {
        const len = b.userData.len as number;
        b.scale.y = unfold;
        b.position.y = (b.userData.up as number) * (len * unfold / 2 + 0.3);
      }
      const i = dir.z > 0 ? 0 : 1;
      reach[i] = Math.max(reach[i]!, Math.abs(z) + 1.8);
    }
    for (const beam of this.beams) {
      const side = beam.userData.side as number;
      const len = Math.max(0.01, reach[side > 0 ? 0 : 1]! - 0.6);
      beam.visible = len > 0.1;
      beam.scale.z = len;
      beam.position.set(-0.8, 0, side * (0.6 + len / 2));
    }
  }
}

/** Mining drone: compact body in house colors, four rotor arms and a work light. */
export function buildDrone(heavy = false): Group {
  const g = new Group();
  const s = heavy ? 1.6 : 1;
  const body = new Mesh(new BoxGeometry(0.6 * s, 0.25 * s, 0.4 * s), std(AUREX.ivory, { roughness: 0.4 }));
  g.add(body);
  const stripe = new Mesh(new BoxGeometry(0.62 * s, 0.06 * s, 0.42 * s), std(AUREX.gold, { metalness: 0.9, roughness: 0.3 }));
  g.add(stripe);
  const armMat = std(AUREX.navy);
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    const arm = new Mesh(new BoxGeometry(0.5 * s, 0.05 * s, 0.05 * s), armMat);
    arm.position.set(x * 0.3 * s, 0, z * 0.25 * s);
    arm.rotation.y = x * z * 0.8;
    g.add(arm);
  }
  const light = glowSprite(0xbfe6ff, 0.6 * s, 0.9);
  light.position.set(0.32 * s, 0, 0);
  g.add(light);
  // Ore pod shown on the way home.
  const pod = new Mesh(new IcosahedronGeometry(0.18 * s, 0), std(0xb08a5a, { roughness: 0.9, metalness: 0.1 }));
  pod.position.set(0, -0.22 * s, 0);
  pod.name = "pod";
  g.add(pod);
  return g;
}

/**
 * Asteroid: a closed icosphere (shared vertices, so nothing can tear open), shaped only by
 * functions of the position: a few big dents, fractal noise and craters. Colors follow the
 * same noise, so mineral bands and crater floors line up with the relief.
 */
export function asteroidGeometry(seed: number, radius: number, detail = 3): BufferGeometry {
  const geo = mergeVertices(new IcosahedronGeometry(1, detail).deleteAttribute("normal").deleteAttribute("uv"));
  const rng = createRng(seed);
  const n = makeNoise3(seed * 7919 + 13);
  const pos = geo.attributes.position!;
  const stretch = { x: 0.8 + rng() * 0.6, y: 0.55 + rng() * 0.35, z: 0.8 + rng() * 0.5 };
  const dents = Array.from({ length: 4 }, () => {
    const u = rng() * 2 - 1, a = rng() * Math.PI * 2, r = Math.sqrt(1 - u * u);
    return { x: r * Math.cos(a), y: u, z: r * Math.sin(a), k: 0.12 + rng() * 0.22 };
  });
  const craters = Array.from({ length: 6 + Math.floor(rng() * 8) }, () => {
    const u = rng() * 2 - 1, a = rng() * Math.PI * 2, r = Math.sqrt(1 - u * u);
    return { x: r * Math.cos(a), y: u, z: r * Math.sin(a), size: 0.12 + rng() * 0.3, depth: 0.04 + rng() * 0.07 };
  });
  const octaves = 3 + detail;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    let f = 1;
    for (const d of dents) f -= Math.max(0, x * d.x + y * d.y + z * d.z) ** 3 * d.k;
    const rough = fbm(n, x * 2.2, y * 2.2, z * 2.2, octaves);
    f += (rough - 0.5) * 0.35;
    let floor = 0;
    for (const c of craters) {
      const dist = Math.hypot(x - c.x, y - c.y, z - c.z) / c.size;
      if (dist < 1.4) {
        const bowl = dist < 1 ? 1 - dist * dist : 0;
        const rim = Math.exp(-((dist - 1) ** 2) / 0.03);
        f += rim * c.depth * 0.6 - bowl * c.depth;
        floor = Math.max(floor, bowl);
      }
    }
    pos.setXYZ(i, x * f * stretch.x * radius, y * f * stretch.y * radius, z * f * stretch.z * radius);
    // Gray-brown rock with lighter ridges, darker crater floors and a few rusty patches.
    const band = fbm(n, x * 5 + 9, y * 5, z * 5, 3);
    const k = 0.55 + (rough - 0.5) * 0.9 - floor * 0.18;
    const rust = Math.max(0, band - 0.58) * 2.2;
    colors[i * 3] = k * (1 + rust * 0.35);
    colors[i * 3 + 1] = k * (0.96 + rust * 0.05);
    colors[i * 3 + 2] = k * (0.9 - rust * 0.2);
  }
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Trade station: a gold ring around a navy hub with ivory cargo modules and docking arms. */
export function buildTradeStation(crystal: boolean): Group {
  const g = new Group();
  const accent = crystal ? 0x9fe3e0 : AUREX.gold;
  const hub = new Mesh(new CylinderGeometry(1.2, 1.2, 3, 12), std(AUREX.navy));
  g.add(hub);
  const ring = new Mesh(new TorusGeometry(4, 0.25, 8, 48), std(accent, { metalness: 0.85, roughness: 0.25, emissive: accent, emissiveIntensity: 0.15 }));
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const spoke = new Mesh(new BoxGeometry(4, 0.15, 0.15), std(AUREX.ivory));
    spoke.position.set(Math.cos(a) * 2, 0, Math.sin(a) * 2);
    spoke.rotation.y = -a;
    g.add(spoke);
    const module = new Mesh(new BoxGeometry(1.2, 0.8, 0.8), std(AUREX.ivory, { roughness: 0.35 }));
    module.position.set(Math.cos(a + Math.PI / 4) * 4, 0, Math.sin(a + Math.PI / 4) * 4);
    module.rotation.y = -(a + Math.PI / 4);
    g.add(module);
  }
  const top = glowSprite(accent, 3, 0.6);
  top.position.y = 2;
  g.add(top);
  // A short truss on top for its solar wings (SolarArms, aimed at the star like everywhere else).
  const mast = new Mesh(new CylinderGeometry(0.25, 0.25, 3, 8), std(AUREX.navy));
  mast.position.y = 3;
  g.add(mast);
  return g;
}

/** Solar mounts of the trade station: one wing on each side of the truss on top of the hub. */
export const TRADE_SOLAR = {
  anchor: new Vector3(0, 4.6, 0),
  mounts: [1, -1].map((side) => ({ pos: new Vector3(0.8, 0, side * 3), dir: new Vector3(0, 0, side) })),
};

export interface NexusModel {
  root: Group;
  /** Habitat rings, one per level: they turn slowly. */
  rings: Group[];
  /** End of the docking arm, in the station's own coordinates. */
  port: { x: number; y: number; z: number };
  /** Solar arm mounts along the cross truss at the top of the spine (station coordinates of the SolarArms group). */
  mounts: { pos: Vector3; dir: Vector3 }[];
  /** Where the SolarArms group sits on the station. */
  solarAnchor: Vector3;
  /** Container cages, in the order of the station's containers. */
  crates: CrateView[];
}

/** Container kinds hanging at a space station: one crate per simple container, a double crate per complex one. */
export type ContainerKind = "simple" | "complex";

/**
 * The Nexus: the Consortium's base in the system. A tall navy spine with a gold-trimmed hub,
 * one habitat ring per level, solar wings and a long docking arm. Much bigger than the ship.
 */
export function buildNexus(level: number, opts: { wings?: boolean; containers?: readonly ContainerKind[] } = {}): NexusModel {
  const root = new Group();
  const ivory = std(AUREX.ivory, { metalness: 0.25, roughness: 0.35 });
  const navy = std(AUREX.navy, { metalness: 0.5, roughness: 0.4 });
  const gold = std(AUREX.gold, { metalness: 0.9, roughness: 0.25, emissive: 0x3a2a08, emissiveIntensity: 0.6 });
  const panel = std(0x1b3a6b, { metalness: 0.6, roughness: 0.3, emissive: 0x0c2244, emissiveIntensity: 0.8 });
  const lit = new MeshBasicMaterial({ color: AUREX.light });

  // Spine and hub.
  const spine = new Mesh(new CylinderGeometry(1.6, 1.6, 34, 16), navy);
  root.add(spine);
  const hub = new Mesh(new SphereGeometry(4.2, 32, 16), ivory);
  hub.scale.y = 0.7;
  root.add(hub);
  const collar = new Mesh(new TorusGeometry(4.3, 0.35, 12, 48), gold);
  collar.rotation.x = Math.PI / 2;
  root.add(collar);
  for (const y of [-17, 17]) {
    const cap = new Mesh(new CylinderGeometry(2.6, 2.2, 3, 16), ivory);
    cap.position.y = y;
    root.add(cap);
    const beacon = glowSprite(AUREX.light, 4, 0.9);
    beacon.position.y = y + Math.sign(y) * 2;
    root.add(beacon);
  }
  // Window bands on the hub.
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const w = new Mesh(new BoxGeometry(0.5, 0.35, 0.1), lit);
    w.position.set(Math.cos(a) * 4.1, 1.2, Math.sin(a) * 4.1);
    w.rotation.y = -a + Math.PI / 2;
    root.add(w);
  }

  // Habitat rings: the more levels, the more rings, stacked along the spine.
  const rings: Group[] = [];
  const n = Math.max(1, level);
  for (let l = 0; l < n; l++) {
    const ring = new Group();
    const r = 12 + (l % 2) * 3;
    const torus = new Mesh(new TorusGeometry(r, 0.9, 16, 96), l % 2 ? ivory : navy);
    torus.rotation.x = Math.PI / 2;
    ring.add(torus);
    const trim = new Mesh(new TorusGeometry(r, 0.25, 8, 96), gold);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.95;
    ring.add(trim);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const spoke = new Mesh(new CylinderGeometry(0.25, 0.25, r, 8), ivory);
      spoke.rotation.z = Math.PI / 2;
      spoke.position.set(Math.cos(a) * r / 2, 0, Math.sin(a) * r / 2);
      spoke.rotation.y = -a;
      ring.add(spoke);
      const mod = new Mesh(new BoxGeometry(2.4, 1.6, 2.4), l % 2 ? navy : ivory);
      mod.position.set(Math.cos(a + Math.PI / 6) * r, 0, Math.sin(a + Math.PI / 6) * r);
      mod.rotation.y = -(a + Math.PI / 6);
      ring.add(mod);
      const light = new Mesh(new BoxGeometry(0.4, 0.3, 2.45), lit);
      light.position.copy(mod.position);
      light.rotation.copy(mod.rotation);
      ring.add(light);
    }
    ring.position.y = (l - (n - 1) / 2) * 6.5;
    root.add(ring);
    rings.push(ring);
  }

  // Solar wings on the upper spine (space stations get real solar arms instead).
  for (const side of opts.wings === false ? [] : [-1, 1]) {
    const boom = new Mesh(new BoxGeometry(0.4, 0.4, 14), ivory);
    boom.position.set(0, 13, side * 8);
    root.add(boom);
    for (let i = 0; i < 3; i++) {
      const wing = new Mesh(new BoxGeometry(6, 0.12, 3.6), panel);
      wing.position.set(0, 13, side * (4 + i * 4));
      root.add(wing);
    }
  }

  // Docking arm towards +x, with a gold docking collar at its end.
  const armLength = 22;
  const arm = new Mesh(new BoxGeometry(armLength, 1.2, 1.2), ivory);
  arm.position.x = armLength / 2 + 2;
  root.add(arm);
  const tube = new Mesh(new CylinderGeometry(0.4, 0.4, armLength, 8), navy);
  tube.rotation.z = Math.PI / 2;
  tube.position.set(armLength / 2 + 2, 0.9, 0);
  root.add(tube);
  const dock = new Mesh(new CylinderGeometry(1.6, 1.6, 1.4, 20), gold);
  dock.position.set(armLength + 2, -0.6, 0);
  root.add(dock);
  for (let i = 0; i < 6; i++) {
    const marker = glowSprite(i % 2 ? AUREX.engine : AUREX.light, 1.2, 0.9);
    marker.position.set(4 + i * 3.5, -0.9, 0);
    root.add(marker);
  }
  // Containers hang in a ring on the lower spine: more storage, more crates. Each is an open cage with its
  // load inside: empty cages show their dark frame, full ones are packed with ore up to the top.
  const crateMat = new MeshStandardMaterial({ color: AUREX.navy, metalness: 0.45, roughness: 0.5, transparent: true, opacity: 0.28, depthWrite: false });
  const frameMat = std(AUREX.gold, { metalness: 0.85, roughness: 0.3 });
  const loadMat = std(0x8a6a48, { metalness: 0.15, roughness: 0.85 });
  const crates: CrateView[] = [];
  (opts.containers ?? []).forEach((kind, i) => {
    const a = (i / Math.max(4, opts.containers!.length)) * Math.PI * 2 + 0.4;
    const big = kind === "complex";
    const w = big ? 4.4 : 2.6;
    const h = big ? 3.2 : 2.6;
    const g = new Group();
    const crate = new Mesh(new BoxGeometry(w, h, 2.6), crateMat);
    g.add(crate);
    // Cage edges: four posts and the top and bottom bands.
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const post = new Mesh(new BoxGeometry(0.16, h, 0.16), frameMat);
      post.position.set((x * (w - 0.16)) / 2, 0, (z * 2.44) / 2);
      g.add(post);
    }
    for (const y of [-1, 1]) {
      const band = new Mesh(new BoxGeometry(w + 0.1, 0.18, 2.7), frameMat);
      band.position.y = (y * h) / 2;
      g.add(band);
    }
    // The load: grows from the floor of the cage with the fill level.
    const load = new Mesh(new BoxGeometry(w - 0.4, h - 0.3, 2.2), loadMat);
    g.add(load);
    const lamp = glowSprite(0xffffff, 1.1, 0.9);
    lamp.position.set(0, h / 2 + 0.5, 0);
    g.add(lamp);
    const strut = new Mesh(new CylinderGeometry(0.15, 0.15, 5.4, 6), frameMat);
    strut.rotation.z = Math.PI / 2;
    strut.position.x = -(big ? 2.2 : 1.3) - 2.6;
    g.add(strut);
    g.position.set(Math.cos(a) * (big ? 7.6 : 6.6), -11 - (i % 2) * 3.4, Math.sin(a) * (big ? 7.6 : 6.6));
    g.rotation.y = -a;
    root.add(g);
    const view: CrateView = { load, lamp, height: h - 0.3 };
    setCrateFill(view, 0);
    crates.push(view);
  });
  const mounts: NexusModel["mounts"] = [];
  for (let i = 0; i < 10; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    mounts.push({ pos: new Vector3(-0.8, 0, side * (5 + Math.floor(i / 2) * 4.6)), dir: new Vector3(0, 0, side) });
  }
  if (opts.wings === false) {
    const joint = new Mesh(new BoxGeometry(1.2, 1.2, 2.4), ivory);
    joint.position.set(-0.8, 15, 0);
    root.add(joint);
  }
  return { root, rings, port: { x: armLength + 2, y: -1.4, z: 0 }, mounts, solarAnchor: new Vector3(0, 15, 0), crates };
}

/** One container cage at a station: its load and its status lamp. */
export interface CrateView {
  load: Mesh;
  lamp: Sprite;
  height: number;
}

/** Shows a container's fill (0..1): the load rises from the floor; the lamp turns amber from 90 % and red when full. */
export function setCrateFill(view: CrateView, ratio: number): void {
  const r = Math.max(0, Math.min(1, ratio));
  view.load.visible = r > 0.005;
  view.load.scale.y = Math.max(0.02, r);
  view.load.position.y = -view.height / 2 + (view.height * view.load.scale.y) / 2 - 0.05;
  const color = r >= 0.999 ? 0xe08a6a : r >= 0.9 ? 0xc9a24a : 0x6f9fd8;
  (view.lamp.material as SpriteMaterial).color.setHex(color);
  view.lamp.material.opacity = r > 0.005 ? 0.9 : 0.35;
}

/** One orbiting solar array: a small truss with two blue wings that grow with the level. */
export function buildSolarWing(level: number): Group {
  // Built flat, then turned so that the cells face +z: lookAt() then points them at the star.
  const g = new Group();
  const inner = new Group();
  inner.rotation.x = -Math.PI / 2;
  g.add(inner);
  const size = 0.8 + Math.log10(level + 1) * 1.1;
  const panel = std(0x1b3a6b, { metalness: 0.6, roughness: 0.3, emissive: 0x0c2244, emissiveIntensity: 0.9 });
  const truss = new Mesh(new BoxGeometry(0.15, 0.15, size * 2.6), std(AUREX.ivory, { metalness: 0.3, roughness: 0.4 }));
  inner.add(truss);
  for (const side of [-1, 1]) {
    const wing = new Mesh(new BoxGeometry(size * 0.9, 0.05, size), panel);
    wing.position.z = side * size * 0.8;
    inner.add(wing);
    const frame = new Mesh(new BoxGeometry(size * 0.92, 0.07, 0.05), std(AUREX.gold, { metalness: 0.9, roughness: 0.25 }));
    frame.position.z = side * (size * 1.3);
    inner.add(frame);
  }
  const hub = new Mesh(new SphereGeometry(0.22, 10, 6), std(AUREX.navy));
  inner.add(hub);
  return g;
}

/** Planet surface painted on a canvas: bands for gas giants, noise patches otherwise. */
export function planetTexture(kind: PlanetKind, color: number, seed: number): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d")!;
  const base = new Color(color);
  const css = (k: number, a = 1) => `rgba(${Math.min(255, base.r * 255 * k)},${Math.min(255, base.g * 255 * k)},${Math.min(255, base.b * 255 * k)},${a})`;
  g.fillStyle = css(1);
  g.fillRect(0, 0, 512, 256);
  const rng = createRng(seed);
  if (kind === "gas") {
    for (let y = 0; y < 256; y += 4 + rng() * 10) {
      g.fillStyle = css(0.7 + rng() * 0.6, 0.6);
      g.fillRect(0, y, 512, 3 + rng() * 12);
    }
  } else {
    for (let i = 0; i < 900; i++) {
      const r = 3 + rng() * (kind === "ocean" ? 26 : 14);
      g.fillStyle =
        kind === "ocean" ? (rng() < 0.3 ? "rgba(120,150,90,0.55)" : css(0.8 + rng() * 0.4, 0.4))
        : kind === "lava" ? (rng() < 0.12 ? "rgba(255,140,40,0.8)" : css(0.5 + rng() * 0.5, 0.5))
        : kind === "ice" ? css(1 + rng() * 0.3, 0.5)
        : css(0.6 + rng() * 0.6, 0.45);
      g.beginPath();
      g.arc(rng() * 512, rng() * 256, r, 0, Math.PI * 2);
      g.fill();
    }
    if (kind === "ice" || kind === "ocean") {
      g.fillStyle = "rgba(240,248,255,0.85)";
      g.fillRect(0, 0, 512, 14);
      g.fillRect(0, 242, 512, 14);
    }
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** City lights on the night side, more with each outpost level. */
export function cityLights(radius: number, level: number, seed: number): Group {
  const g = new Group();
  const rng = createRng(seed);
  const mat = new MeshBasicMaterial({ color: 0xffd27a });
  const dot = new SphereGeometry(radius * 0.005, 4, 4);
  for (let i = 0; i < level * 70; i++) {
    const u = rng() * 2 - 1;
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    const m = new Mesh(dot, mat);
    m.position.set(r * Math.cos(a) * radius * 1.002, u * radius * 1.002, r * Math.sin(a) * radius * 1.002);
    g.add(m);
  }
  return g;
}

/** Aurex access point: a branded square gate with a shimmering field. */
export function buildAccessGate(): { root: Group; field: Mesh } {
  const root = new Group();
  const gold = std(AUREX.gold, { metalness: 0.9, roughness: 0.2, emissive: 0x3a2a08 });
  const navy = std(AUREX.navy);
  const size = 8;
  for (const [x, y, w, h] of [[0, size / 2, size + 1, 0.8], [0, -size / 2, size + 1, 0.8], [size / 2, 0, 0.8, size], [-size / 2, 0, 0.8, size]] as const) {
    const bar = new Mesh(new BoxGeometry(w, h, 0.8), gold);
    bar.position.set(x, y, 0);
    root.add(bar);
  }
  for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    const corner = new Mesh(new BoxGeometry(1.4, 1.4, 1.4), navy);
    corner.position.set((x * size) / 2, (y * size) / 2, 0);
    root.add(corner);
    const lamp = glowSprite(AUREX.light, 2, 0.7);
    lamp.position.set((x * size) / 2, (y * size) / 2, 0.9);
    root.add(lamp);
  }
  const field = new Mesh(
    new PlaneGeometry(size - 0.6, size - 0.6),
    new MeshBasicMaterial({ color: 0x7fb0ff, transparent: true, opacity: 0.18, side: DoubleSide, blending: AdditiveBlending, depthWrite: false }),
  );
  root.add(field);
  return { root, field };
}

/** Frees GPU memory of everything below the object. */
export function disposeTree(obj: Object3D): void {
  obj.traverse((o) => {
    const m = o as Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = (m as { material?: Material | Material[] }).material;
    const mats = Array.isArray(mat) ? mat : mat ? [mat] : [];
    for (const x of mats) {
      for (const v of Object.values(x)) if (v && typeof v === "object" && "isTexture" in v) (v as { dispose: () => void }).dispose();
      x.dispose();
    }
  });
}
