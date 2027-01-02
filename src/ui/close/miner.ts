/**
 * Mining drone ("Miner"), a small working spacecraft: a rounded pressure hull in worn off-white with blue and
 * safety-orange paint, gold-foil propellant tanks, a drill on a boom under the nose, a grabber arm, an ore
 * hopper, RCS quads, a main engine bell and position lights.
 *
 * Built as a handful of merged parts with shared materials, so any number of miners renders as one
 * InstancedMesh per part (a few draw calls in total). The nose points along +x, up is +y.
 * Size: about 1.6 long, 1.1 wide; drawn at scale ~0.6 next to the ship (about 17 long).
 */
import {
  BoxGeometry, BufferGeometry, CanvasTexture, CapsuleGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, DodecahedronGeometry, DynamicDrawUsage, Euler, Group,
  InstancedMesh, LatheGeometry, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Object3D, Quaternion, RepeatWrapping, SphereGeometry, SRGBColorSpace,
  TorusGeometry, Vector2, Vector3, type Material,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Worn paint: light grey with panel seams, scuffs and grime towards the edges. */
function grimeTexture(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#c3c1bb";
  g.fillRect(0, 0, 128, 128);
  // Panels in two slightly different tones, with dark seams and rivets.
  for (const [x, y, w, h, tone] of [[0, 0, 64, 64, "#bdbbb4"], [64, 0, 64, 40, "#c8c6c0"], [64, 40, 64, 24, "#b4b2ab"], [0, 64, 40, 64, "#c6c4be"], [40, 64, 88, 64, "#bab8b1"]] as const) {
    g.fillStyle = tone;
    g.fillRect(x, y, w, h);
    g.strokeStyle = "rgba(30,30,30,0.55)";
    g.lineWidth = 1.5;
    g.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
    g.fillStyle = "rgba(60,60,60,0.5)";
    for (const [rx, ry] of [[x + 4, y + 4], [x + w - 4, y + 4], [x + 4, y + h - 4], [x + w - 4, y + h - 4]] as const) g.fillRect(rx - 1, ry - 1, 2, 2);
  }
  // Wear: a few fine scratches and soot streaks (fixed pattern, so every build looks the same).
  g.strokeStyle = "rgba(240,238,230,0.35)";
  g.lineWidth = 0.8;
  for (let i = 0; i < 14; i++) {
    const x = (i * 41) % 128;
    const y = (i * 29 + 7) % 128;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 6 + (i % 4) * 3, y + (i % 3) - 1);
    g.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const grad = g.createLinearGradient(0, 0, 0, 30);
    grad.addColorStop(0, "rgba(40,34,28,0.28)");
    grad.addColorStop(1, "rgba(40,34,28,0)");
    g.fillStyle = grad;
    g.save();
    g.translate((i * 27 + 9) % 128, (i * 47) % 100);
    g.fillRect(0, 0, 5, 30);
    g.restore();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Yellow and black warning chevrons. */
function hazardTexture(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 16;
  const g = c.getContext("2d")!;
  g.fillStyle = "#d9a520";
  g.fillRect(0, 0, 64, 16);
  g.fillStyle = "#1c1c1c";
  for (let x = -16; x < 64; x += 16) {
    g.beginPath();
    g.moveTo(x, 16);
    g.lineTo(x + 8, 16);
    g.lineTo(x + 16, 0);
    g.lineTo(x + 8, 0);
    g.fill();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(2, 1);
  return t;
}

/** Crinkled gold foil (multi-layer insulation) on the tanks. */
function foilTexture(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#b8892e";
  g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 40; i++) {
    const x = (i * 23) % 64;
    const y = (i * 41 + (i % 5) * 7) % 64;
    g.fillStyle = i % 2 ? "rgba(255,226,140,0.35)" : "rgba(90,60,10,0.3)";
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 6 + (i % 4) * 2, y + 2);
    g.lineTo(x + 3, y + 7 + (i % 3) * 2);
    g.fill();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

/** The miner's shared materials (one set for all miners). */
export interface MinerMaterials {
  paint: MeshStandardMaterial;
  navy: MeshStandardMaterial;
  orange: MeshStandardMaterial;
  hopper: MeshStandardMaterial;
  foil: MeshStandardMaterial;
  frame: MeshStandardMaterial;
  steel: MeshStandardMaterial;
  hazard: MeshStandardMaterial;
  ore: MeshStandardMaterial;
  red: MeshBasicMaterial;
  green: MeshBasicMaterial;
  white: MeshBasicMaterial;
  engine: MeshBasicMaterial;
}

export function minerMaterials(): MinerMaterials {
  const grime = grimeTexture();
  return {
    // Off-white hull paint, worn; deep blue panels; safety orange for everything that moves or bites.
    paint: new MeshStandardMaterial({ map: grime, color: 0xf2eee4, metalness: 0.2, roughness: 0.7 }),
    navy: new MeshStandardMaterial({ map: grime, color: 0x4a6aa8, metalness: 0.3, roughness: 0.6 }),
    orange: new MeshStandardMaterial({ map: grime, color: 0xff8a3a, metalness: 0.2, roughness: 0.65 }),
    hopper: new MeshStandardMaterial({ color: 0xd8692a, metalness: 0.3, roughness: 0.6 }),
    foil: new MeshStandardMaterial({ map: foilTexture(), metalness: 0.85, roughness: 0.35, emissive: 0x2a1a00, emissiveIntensity: 0.4 }),
    frame: new MeshStandardMaterial({ color: 0x585d66, metalness: 0.4, roughness: 0.6 }),
    steel: new MeshStandardMaterial({ color: 0xa3a8b0, metalness: 0.7, roughness: 0.35 }),
    hazard: new MeshStandardMaterial({ map: hazardTexture(), metalness: 0.2, roughness: 0.7 }),
    ore: new MeshStandardMaterial({ color: 0x9a6a42, metalness: 0.1, roughness: 0.95 }),
    red: new MeshBasicMaterial({ color: 0xff3b30 }),
    green: new MeshBasicMaterial({ color: 0x3bff6a }),
    white: new MeshBasicMaterial({ color: 0xfff4d6 }),
    engine: new MeshBasicMaterial({ color: 0x8fd0ff }),
  };
}

type PartName = keyof MinerMaterials | "drill";

const at = (g: BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): BufferGeometry =>
  g.applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(sx, sy, sz)));

/** A cylinder lying along x. */
const tubeX = (r1: number, r2: number, len: number, seg = 16) => new CylinderGeometry(r2, r1, len, seg).rotateZ(-Math.PI / 2);

/** A turned part along x from a profile of [radius, x] points. */
const lathe = (profile: [number, number][], seg = 16) =>
  new LatheGeometry(profile.map(([r, x]) => new Vector2(r, x)), seg).rotateZ(-Math.PI / 2);

/** The geometry of one miner, merged per material. "drill" turns on its own; "ore" shows only on the way home. */
export function minerGeometry(): Map<PartName, BufferGeometry> {
  const parts = new Map<PartName, BufferGeometry[]>();
  const add = (name: PartName, g: BufferGeometry) => {
    const list = parts.get(name) ?? [];
    list.push(g.index ? g.toNonIndexed() : g);
    parts.set(name, list);
  };

  // Pressure hull: a rounded capsule along x (nose +x), off-white, with a blue saddle panel on top
  // and an orange band where the drill boom attaches.
  add("paint", tubeX(0.3, 0.3, 0.8, 20));
  add("paint", at(new SphereGeometry(0.3, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0.4, 0, 0, 0, 0, -Math.PI / 2, 1, 0.75, 1));
  add("paint", at(new SphereGeometry(0.3, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), -0.4, 0, 0, 0, 0, Math.PI / 2, 1, 0.5, 1));
  for (const c of [-Math.PI / 2, Math.PI / 2]) add("navy", at(new CylinderGeometry(0.306, 0.306, 0.56, 20, 1, true, c - Math.PI * 0.3, Math.PI * 0.6), -0.08, 0, 0, 0, 0, -Math.PI / 2));
  add("orange", at(tubeX(0.31, 0.31, 0.1, 20), 0.27, 0, 0));
  add("orange", at(tubeX(0.31, 0.31, 0.05, 20), -0.38, 0, 0));
  // Cockpit-less: a sensor window strip and a camera pod on the nose.
  add("frame", at(new SphereGeometry(0.07, 10, 8), 0.6, 0.1, 0));
  add("white", at(new SphereGeometry(0.035, 8, 6), 0.65, 0.12, 0));

  // Two spherical propellant tanks in gold foil on short struts, one per side.
  for (const z of [-1, 1]) {
    add("foil", at(new SphereGeometry(0.17, 16, 12), -0.18, -0.04, z * 0.44));
    add("frame", at(tubeX(0.025, 0.025, 0.2, 6), -0.18, -0.04, z * 0.32, Math.PI / 2, 0, 0).rotateY(0));
    add("steel", at(new TorusGeometry(0.17, 0.012, 6, 20), -0.18, -0.04, z * 0.44, 0, Math.PI / 2, 0));
  }

  // Main engine at the back: a small bell with a hot throat.
  add("frame", at(tubeX(0.12, 0.14, 0.08, 14), -0.6, 0, 0));
  add("steel", at(lathe([[0.05, 0], [0.07, -0.06], [0.12, -0.16], [0.15, -0.22]], 16), -0.62, 0, 0));
  add("engine", at(new CircleGeometry(0.05, 12).rotateY(-Math.PI / 2), -0.66, 0, 0));

  // RCS quads: four small thruster blocks with four nozzles each.
  for (const [x, z] of [[0.18, -1], [0.18, 1], [-0.42, -1], [-0.42, 1]] as const) {
    add("orange", at(new RoundedBoxGeometry(0.08, 0.08, 0.08, 2, 0.015), x, 0.2, z * 0.2));
    for (const [dx, dy, dz, rx, rz] of [[0.05, 0, 0, 0, -Math.PI / 2], [-0.05, 0, 0, 0, Math.PI / 2], [0, 0.05, 0, 0, 0], [0, 0, z * 0.05, z * Math.PI / 2, 0]] as const)
      add("frame", at(new ConeGeometry(0.018, 0.04, 6), x + dx, 0.2 + dy, z * 0.2 + dz, rx, 0, rz));
  }

  // Drill boom under the nose: a rounded housing with a hydraulic ram, the bit turns in front of it.
  add("orange", at(new CapsuleGeometry(0.1, 0.32, 6, 14).rotateZ(-Math.PI / 2), 0.38, -0.3, 0));
  add("hazard", at(tubeX(0.104, 0.104, 0.06, 14), 0.52, -0.3, 0));
  add("steel", at(tubeX(0.03, 0.03, 0.34, 8), 0.2, -0.2, 0.08, 0, 0, -0.3));
  add("frame", at(new SphereGeometry(0.045, 10, 8), 0.06, -0.15, 0.08));
  add("steel", at(tubeX(0.07, 0.09, 0.06, 14), 0.66, -0.3, 0));
  // The bit itself, built around its own axis (x) from the origin: turned body with cutting rings.
  add("drill", lathe([[0.001, 0.36], [0.03, 0.31], [0.06, 0.22], [0.085, 0.12], [0.095, 0.02], [0.06, 0]], 14));
  for (const x of [0.08, 0.16, 0.24]) add("drill", at(new TorusGeometry(0.095 - x * 0.22, 0.012, 5, 14), x, 0, 0, 0, Math.PI / 2, 0));

  // Grabber arm on the right: shoulder, upper arm, elbow, forearm, a three-finger claw (joints line up).
  {
    const z = 0.2;
    const seg = (a: Vector2, b: Vector2, r: number) => {
      const d = b.clone().sub(a);
      add("orange", at(new CapsuleGeometry(r, Math.max(0.01, d.length() - 2 * r), 4, 10), (a.x + b.x) / 2, (a.y + b.y) / 2, z, 0, 0, Math.atan2(d.y, d.x) - Math.PI / 2));
    };
    const shoulder = new Vector2(0.16, -0.27);
    const elbow = new Vector2(0.38, -0.5);
    const wrist = new Vector2(0.62, -0.46);
    add("frame", at(new SphereGeometry(0.05, 10, 8), shoulder.x, shoulder.y, z));
    seg(shoulder, elbow, 0.035);
    add("frame", at(new SphereGeometry(0.042, 10, 8), elbow.x, elbow.y, z));
    seg(elbow, wrist, 0.03);
    add("frame", at(new SphereGeometry(0.035, 10, 8), wrist.x, wrist.y, z));
    for (const a of [0, 2.1, 4.2]) add("steel", at(new BoxGeometry(0.09, 0.016, 0.016), wrist.x + 0.05, wrist.y + Math.sin(a) * 0.025, z + Math.cos(a) * 0.025, a, 0, 0.2));
  }

  // Ore bin slung under the hull: a rounded orange hopper with a steel rim, open at the top-back.
  add("hopper", at(new RoundedBoxGeometry(0.44, 0.22, 0.36, 3, 0.05), -0.22, -0.36, 0));
  add("steel", at(new BoxGeometry(0.46, 0.02, 0.38), -0.22, -0.25, 0));
  add("hazard", at(new BoxGeometry(0.01, 0.05, 0.3), -0.445, -0.36, 0));
  add("ore", at(new SphereGeometry(0.15, 8, 6), -0.24, -0.26, 0.02, 0, 0, 0, 1.3, 0.5, 1));
  add("ore", at(new DodecahedronGeometry(0.07, 0), -0.14, -0.2, -0.07, 0.4, 0.3, 0));
  add("ore", at(new DodecahedronGeometry(0.05, 0), -0.32, -0.21, 0.08, 0.1, 0.7, 0.2));

  // Antenna dish and a small radiator on the back.
  add("frame", at(tubeX(0.01, 0.01, 0.12, 6), -0.28, 0.34, -0.1, 0, 0, Math.PI / 2));
  add("paint", at(new SphereGeometry(0.08, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.35), -0.28, 0.42, -0.1, Math.PI, 0, 0));
  add("paint", at(new BoxGeometry(0.22, 0.012, 0.16), -0.46, 0.22, 0.1, 0, 0, 0.2));
  // Position lights: red port (-z), green starboard, white strobe on top.
  add("red", at(new SphereGeometry(0.022, 8, 6), 0.05, 0.12, -0.3));
  add("green", at(new SphereGeometry(0.022, 8, 6), 0.05, 0.12, 0.3));
  add("white", at(new SphereGeometry(0.02, 8, 6), -0.1, 0.31, 0));
  add("white", at(new SphereGeometry(0.03, 8, 6), 0.47, -0.36, 0));

  const out = new Map<PartName, BufferGeometry>();
  for (const [name, list] of parts) out.set(name, mergeGeometries(list)!);
  return out;
}

/** Where the drill sits on the miner (it turns about x there). */
const DRILL_AT = new Vector3(0.69, -0.3, 0);

/** One miner as a plain group (for previews and single use). */
export function buildMiner(mats: MinerMaterials = minerMaterials()): Group {
  const g = new Group();
  for (const [name, geo] of minerGeometry()) {
    const mesh = new InstancedMesh(geo, mats[name === "drill" ? "steel" : name] as Material, 1);
    mesh.setMatrixAt(0, name === "drill" ? new Matrix4().makeTranslation(DRILL_AT.x, DRILL_AT.y, DRILL_AT.z) : new Matrix4());
    mesh.name = name;
    g.add(mesh);
  }
  return g;
}

/**
 * Any number of miners in one go: one InstancedMesh per part. Call set() for every miner each frame
 * (position, heading, drill angle, ore shown), then commit().
 */
export class MinerSwarm {
  readonly group = new Group();
  private meshes = new Map<PartName, InstancedMesh>();
  private m = new Matrix4();
  private d = new Matrix4();
  private dummy = new Object3D();
  private zero = new Matrix4().makeScale(0, 0, 0);

  constructor(
    readonly count: number,
    mats: MinerMaterials = minerMaterials(),
  ) {
    for (const [name, geo] of minerGeometry()) {
      const mesh = new InstancedMesh(geo, mats[name === "drill" ? "steel" : name] as Material, Math.max(1, count));
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.count = count;
      mesh.frustumCulled = false;
      this.meshes.set(name, mesh);
      this.group.add(mesh);
    }
  }

  /** Puts miner i at `pos`, nose towards `look`, scaled; drill turned by `drill` radians; ore bin full or empty. */
  set(i: number, pos: Vector3, look: Vector3, scale: number, drill: number, ore: boolean, visible = true): void {
    this.dummy.position.copy(pos);
    this.dummy.scale.setScalar(scale);
    // lookAt points -z at the target for cameras only; for objects +z. Turn so +x (the nose) faces it.
    this.dummy.lookAt(look);
    this.dummy.rotateY(-Math.PI / 2);
    this.dummy.updateMatrix();
    this.m.copy(this.dummy.matrix);
    for (const [name, mesh] of this.meshes) {
      if (!visible || (name === "ore" && !ore)) {
        mesh.setMatrixAt(i, this.zero);
        continue;
      }
      if (name === "drill") {
        this.d.makeRotationX(drill).setPosition(DRILL_AT);
        mesh.setMatrixAt(i, this.d.premultiply(this.m));
      } else mesh.setMatrixAt(i, this.m);
    }
  }

  commit(): void {
    for (const mesh of this.meshes.values()) mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const mesh of this.meshes.values()) mesh.geometry.dispose();
  }
}
