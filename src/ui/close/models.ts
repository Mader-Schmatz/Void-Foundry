import {
  AdditiveBlending, BoxGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, SRGBColorSpace, Sprite, SpriteMaterial,
  TorusGeometry, type BufferGeometry, type Material, type Object3D,
} from "three";
import { createRng, type PlanetKind } from "../../core";
import { makeNoise3 } from "../gfx/noise";

const noise = makeNoise3(1234);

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
  ring: Group;
}

/**
 * The player's ship: a long, clean executive hull in ivory and navy with gold trim,
 * the Aurex emblem on both flanks, a branded ring and an illuminated pylon.
 */
export function buildAurexShip(): AurexShip {
  const root = new Group();
  const livery = liveryTexture();
  const windows = windowTexture();
  const ivory = std(AUREX.ivory, { metalness: 0.2, roughness: 0.35 });
  const navy = std(AUREX.navy, { metalness: 0.5, roughness: 0.4 });
  const gold = std(AUREX.gold, { metalness: 0.9, roughness: 0.25, emissive: 0x3a2a08, emissiveIntensity: 0.6 });

  // Main hull: long octagonal body, tapered nose.
  const hull = new Mesh(new CylinderGeometry(1.1, 1.3, 9, 8, 1), ivory);
  hull.rotation.z = Math.PI / 2;
  root.add(hull);
  const nose = new Mesh(new CylinderGeometry(0.05, 1.1, 3, 8, 1), ivory);
  nose.rotation.z = -Math.PI / 2;
  nose.position.x = 6;
  root.add(nose);
  const noseTrim = new Mesh(new TorusGeometry(1.12, 0.06, 6, 24), gold);
  noseTrim.rotation.y = Math.PI / 2;
  noseTrim.position.x = 4.5;
  root.add(noseTrim);

  // Livery panels on both flanks.
  const liveryMat = new MeshStandardMaterial({ map: livery, metalness: 0.2, roughness: 0.4 });
  for (const side of [-1, 1]) {
    const panel = new Mesh(new PlaneGeometry(7.2, 1.8), liveryMat);
    panel.position.set(0.2, 0, side * 1.25);
    if (side < 0) panel.rotation.y = Math.PI;
    root.add(panel);
    const win = new Mesh(new PlaneGeometry(6.4, 0.22), new MeshBasicMaterial({ map: windows }));
    win.position.set(0.3, 0.75, side * 1.2);
    if (side < 0) win.rotation.y = Math.PI;
    root.add(win);
  }

  // Command deck: navy block with a gold edge and a lit window band.
  const deck = new Mesh(new BoxGeometry(3, 0.7, 1.4), navy);
  deck.position.set(2, 1.35, 0);
  root.add(deck);
  const deckGlass = new Mesh(new BoxGeometry(1.2, 0.25, 1.42), new MeshBasicMaterial({ color: 0xffe6a8 }));
  deckGlass.position.set(3.1, 1.45, 0);
  root.add(deckGlass);
  const deckTrim = new Mesh(new BoxGeometry(3.05, 0.06, 1.45), gold);
  deckTrim.position.set(2, 1.0, 0);
  root.add(deckTrim);

  // Corporate pylon with an illuminated emblem cube on top.
  const pylon = new Mesh(new BoxGeometry(0.25, 1.6, 0.25), navy);
  pylon.position.set(-0.5, 2.0, 0);
  root.add(pylon);
  const beacon = new Mesh(new BoxGeometry(0.7, 0.7, 0.7), new MeshStandardMaterial({ color: AUREX.gold, emissive: AUREX.light, emissiveIntensity: 0.9, metalness: 0.8, roughness: 0.2 }));
  beacon.position.set(-0.5, 3.1, 0);
  beacon.rotation.y = Math.PI / 4;
  root.add(beacon, glowSprite(AUREX.light, 2.6, 0.5));
  root.children[root.children.length - 1]!.position.set(-0.5, 3.1, 0);

  // Wings / fins in navy with gold leading edges.
  for (const side of [-1, 1]) {
    const fin = new Mesh(new BoxGeometry(3.2, 0.12, 2.2), navy);
    fin.position.set(-2.4, -0.2, side * 2.1);
    fin.rotation.y = side * 0.25;
    root.add(fin);
    const edge = new Mesh(new BoxGeometry(3.3, 0.14, 0.12), gold);
    edge.position.set(-2.3, -0.2, side * 3.15);
    edge.rotation.y = side * 0.25;
    root.add(edge);
  }

  // Branded ring around the midship, slowly turning.
  const ring = new Group();
  const torus = new Mesh(new TorusGeometry(2.3, 0.12, 8, 48), gold);
  ring.add(torus);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const pod = new Mesh(new BoxGeometry(0.45, 0.45, 0.45), i % 2 === 0 ? ivory : navy);
    pod.position.set(0, Math.cos(a) * 2.3, Math.sin(a) * 2.3);
    ring.add(pod);
  }
  ring.rotation.y = Math.PI / 2;
  ring.position.x = -1.2;
  const ringHolder = new Group();
  ringHolder.add(ring);
  root.add(ringHolder);

  // Engines with blue glow.
  for (const z of [-0.6, 0.6]) {
    const nacelle = new Mesh(new CylinderGeometry(0.45, 0.55, 1.6, 12), navy);
    nacelle.rotation.z = Math.PI / 2;
    nacelle.position.set(-5.2, 0, z);
    root.add(nacelle);
    const glow = glowSprite(AUREX.engine, 2.4, 0.9);
    glow.position.set(-6.1, 0, z);
    root.add(glow);
  }

  // Navigation lights: red port, green starboard, white tail.
  const navLights: Mesh[] = [];
  for (const [color, pos] of [
    [0xff4040, [-2.5, -0.2, -3.2]],
    [0x40ff70, [-2.5, -0.2, 3.2]],
    [0xffffff, [-5.8, 0.9, 0]],
  ] as const) {
    const m = new Mesh(new SphereGeometry(0.09, 8, 8), new MeshBasicMaterial({ color }));
    m.position.set(pos[0], pos[1], pos[2]);
    navLights.push(m);
    root.add(m);
  }
  return { root, navLights, ring };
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

/** Rough asteroid: displaced icosahedron, flat shaded. */
export function asteroidGeometry(seed: number, radius: number, detail = 2): BufferGeometry {
  const geo = new IcosahedronGeometry(radius, detail);
  const rng = createRng(seed);
  const pos = geo.attributes.position!;
  const bumps = Array.from({ length: 5 }, () => ({ x: rng() * 2 - 1, y: rng() * 2 - 1, z: rng() * 2 - 1, k: 0.15 + rng() * 0.25 }));
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    let f = 1;
    for (const b of bumps) f -= Math.max(0, (x * b.x + y * b.y + z * b.z) / len) ** 3 * b.k;
    // Fine roughness grows with the detail level.
    f *= 1 - (0.15 / detail) + rng() * (0.2 / detail) + (detail > 2 ? (noise(x * 3 / radius, y * 3 / radius, z * 3 / radius) - 0.5) * 0.25 : 0);
    pos.setXYZ(i, x * f, y * f * 0.8, z * f);
  }
  if (detail > 1) {
    // Light and dark mineral patches.
    const colors: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const v = noise(pos.getX(i) * 1.5 / radius + seed, pos.getY(i) * 1.5 / radius, pos.getZ(i) * 1.5 / radius);
      const k = 0.65 + v * 0.6;
      colors.push(k, k * (0.95 + v * 0.05), k * 0.9);
    }
    geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  }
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
