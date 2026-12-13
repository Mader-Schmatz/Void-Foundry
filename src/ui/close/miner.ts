/**
 * Mining drone ("Miner"), industrial and low-poly: a chunky worn hull, a drill at the nose, two grabber arms,
 * an ore bin underneath, four thruster pods, hazard stripes and position lights.
 *
 * Built as a handful of merged parts with shared materials, so any number of miners renders as one
 * InstancedMesh per part (a few draw calls in total). The nose points along +x, up is +y.
 * Size: about 1.7 long, 1.1 wide; the ship is about 17 long.
 */
import {
  BoxGeometry, BufferGeometry, CanvasTexture, ConeGeometry, CylinderGeometry, DynamicDrawUsage, Euler, Group, InstancedMesh, Matrix4,
  MeshBasicMaterial, MeshStandardMaterial, Object3D, Quaternion, RepeatWrapping, SRGBColorSpace, Vector3, type Material,
} from "three";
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

/** The miner's shared materials (one set for all miners). */
export interface MinerMaterials {
  hull: MeshStandardMaterial;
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
  return {
    hull: new MeshStandardMaterial({ map: grimeTexture(), metalness: 0.25, roughness: 0.8 }),
    frame: new MeshStandardMaterial({ color: 0x5c6168, metalness: 0.3, roughness: 0.7 }),
    steel: new MeshStandardMaterial({ color: 0x8d9299, metalness: 0.6, roughness: 0.45 }),
    hazard: new MeshStandardMaterial({ map: hazardTexture(), metalness: 0.2, roughness: 0.7 }),
    ore: new MeshStandardMaterial({ color: 0x9a7048, metalness: 0.1, roughness: 0.95 }),
    red: new MeshBasicMaterial({ color: 0xff3b30 }),
    green: new MeshBasicMaterial({ color: 0x3bff6a }),
    white: new MeshBasicMaterial({ color: 0xfff4d6 }),
    engine: new MeshBasicMaterial({ color: 0x8fd0ff }),
  };
}

type PartName = keyof MinerMaterials | "drill";

const at = (g: BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): BufferGeometry =>
  g.applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(1, 1, 1)));

/** The geometry of one miner, merged per material. "drill" turns on its own; "ore" shows only on the way home. */
export function minerGeometry(): Map<PartName, BufferGeometry> {
  const parts = new Map<PartName, BufferGeometry[]>();
  const add = (name: PartName, g: BufferGeometry) => {
    // Unindexed, without uv-less mismatches: every part keeps position, normal and uv.
    const list = parts.get(name) ?? [];
    list.push(g.index ? g.toNonIndexed() : g);
    parts.set(name, list);
  };

  // Hull: a chunky body with a sloped nose plate and a raised spine.
  add("hull", at(new BoxGeometry(1.0, 0.42, 0.74), -0.05, 0, 0));
  add("hull", at(new BoxGeometry(0.34, 0.3, 0.66), 0.5, -0.03, 0, 0, 0, -0.45));
  add("hull", at(new BoxGeometry(0.56, 0.14, 0.34), -0.12, 0.27, 0));
  // Dark frame underneath and side rails (the bin and arms hang on it).
  add("frame", at(new BoxGeometry(1.12, 0.1, 0.82), -0.02, -0.26, 0));
  for (const z of [-0.42, 0.42]) add("frame", at(new BoxGeometry(0.9, 0.16, 0.06), -0.08, -0.08, z));
  // Hazard stripes on the nose edge and along both flanks.
  add("hazard", at(new BoxGeometry(0.2, 0.012, 0.6), 0.5, 0.125, 0, 0, 0, -0.45));
  for (const z of [-0.375, 0.375]) add("hazard", at(new BoxGeometry(0.5, 0.07, 0.01), 0.12, 0.12, z));

  // Ore bin under the back: an open steel tub with ribs.
  // It sticks out behind the hull, so the load is visible from above.
  const bx = -0.6;
  add("frame", at(new BoxGeometry(0.6, 0.05, 0.56), bx, -0.62, 0));
  for (const z of [-0.27, 0.27]) add("frame", at(new BoxGeometry(0.6, 0.34, 0.04), bx, -0.44, z));
  for (const x of [bx - 0.29, bx + 0.29]) add("frame", at(new BoxGeometry(0.04, 0.34, 0.56), x, -0.44, 0));
  for (const x of [bx - 0.15, bx, bx + 0.15]) add("steel", at(new BoxGeometry(0.03, 0.36, 0.6), x, -0.44, 0));
  add("hazard", at(new BoxGeometry(0.012, 0.06, 0.5), bx - 0.315, -0.32, 0));
  add("ore", at(new BoxGeometry(0.5, 0.26, 0.46), bx, -0.45, 0));
  add("ore", at(new BoxGeometry(0.22, 0.14, 0.2), bx - 0.1, -0.29, 0.07, 0.3, 0.4, 0.2));
  add("ore", at(new BoxGeometry(0.16, 0.1, 0.16), bx + 0.12, -0.3, -0.1, 0.5, 0.2, 0.4));

  // Drill: collar, a heavy cone and two cutting rings; it spins about its own axis (x).
  add("steel", at(new CylinderGeometry(0.17, 0.2, 0.14, 8), 0.68, -0.1, 0, 0, 0, Math.PI / 2));
  add("drill", at(new ConeGeometry(0.15, 0.48, 8), 0.24, 0, 0, 0, 0, -Math.PI / 2));
  for (const x of [0.08, 0.2]) add("drill", at(new CylinderGeometry(0.16 - x * 0.35, 0.16 - x * 0.35, 0.04, 8), x, 0, 0, 0, 0, Math.PI / 2));

  // Two grabber arms below the nose: shoulder, forearm, a three-finger claw.
  for (const z of [-0.3, 0.3]) {
    add("steel", at(new CylinderGeometry(0.06, 0.06, 0.1, 6), 0.32, -0.3, z, Math.PI / 2));
    add("frame", at(new BoxGeometry(0.34, 0.07, 0.07), 0.46, -0.38, z, 0, 0, -0.5));
    add("frame", at(new BoxGeometry(0.3, 0.06, 0.06), 0.7, -0.45, z, 0, 0, 0.25));
    for (const dz of [-0.04, 0.04]) add("steel", at(new BoxGeometry(0.12, 0.03, 0.025), 0.88, -0.43, z + dz, 0, 0, 0.5));
    add("steel", at(new BoxGeometry(0.12, 0.03, 0.025), 0.88, -0.49, z, 0, 0, -0.5));
  }

  // Four thruster pods at the corners, nozzles to the back.
  for (const [x, z] of [[-0.4, -0.56], [-0.4, 0.56], [0.25, -0.56], [0.25, 0.56]] as const) {
    add("frame", at(new BoxGeometry(0.06, 0.05, 0.18), x, 0.02, z * 0.82));
    add("steel", at(new CylinderGeometry(0.065, 0.065, 0.18, 8), x, 0.02, z, 0, 0, Math.PI / 2));
    add("frame", at(new CylinderGeometry(0.05, 0.065, 0.06, 8), x - 0.12, 0.02, z, 0, 0, Math.PI / 2));
    add("engine", at(new CylinderGeometry(0.04, 0.04, 0.01, 8), x - 0.155, 0.02, z, 0, 0, Math.PI / 2));
  }
  // Radiator fin and antenna on the back of the spine.
  add("hull", at(new BoxGeometry(0.28, 0.2, 0.02), -0.42, 0.34, 0));
  add("steel", at(new CylinderGeometry(0.008, 0.008, 0.3, 4), -0.22, 0.48, 0.12));
  // Position lights: red port (left, -z), green starboard, white on top; a work lamp under the nose.
  add("red", at(new BoxGeometry(0.05, 0.05, 0.05), 0.1, 0.16, -0.38));
  add("green", at(new BoxGeometry(0.05, 0.05, 0.05), 0.1, 0.16, 0.38));
  add("white", at(new BoxGeometry(0.04, 0.04, 0.04), -0.22, 0.64, 0.12));
  add("white", at(new BoxGeometry(0.03, 0.06, 0.16), 0.6, -0.24, 0));

  const out = new Map<PartName, BufferGeometry>();
  for (const [name, list] of parts) out.set(name, mergeGeometries(list)!);
  return out;
}

/** Where the drill sits on the miner (it turns about x there). */
const DRILL_AT = new Vector3(0.78, -0.1, 0);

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
