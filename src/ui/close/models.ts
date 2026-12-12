import {
  AdditiveBlending, BoxGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, SRGBColorSpace, Sprite, SpriteMaterial,
  TorusGeometry, type BufferGeometry, type Material, type Object3D,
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
  return g;
}

export interface NexusModel {
  root: Group;
  /** Habitat rings, one per level: they turn slowly. */
  rings: Group[];
  /** End of the docking arm, in the station's own coordinates. */
  port: { x: number; y: number; z: number };
}

/**
 * The Nexus: the Consortium's base in the system. A tall navy spine with a gold-trimmed hub,
 * one habitat ring per level, solar wings and a long docking arm. Much bigger than the ship.
 */
export function buildNexus(level: number): NexusModel {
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

  // Solar wings on the upper spine.
  for (const side of [-1, 1]) {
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
  return { root, rings, port: { x: armLength + 2, y: -1.4, z: 0 } };
}

/**
 * The build platform in 3D: hex tiles with the modules on top. A module grows with its level
 * (one small panel -> a large solar field) instead of adding objects.
 */
export function buildPlatform(modules: Record<string, { kind: string; level: number }>, keys: readonly string[], sunward: ReadonlySet<string>): Group {
  const g = new Group();
  const size = 2.2;
  const tileGeo = new CylinderGeometry(size * 0.96, size * 0.96, 0.35, 6);
  const tileMat = std(0x8d93a0, { metalness: 0.5, roughness: 0.45 });
  const sunMat = std(0xb59a5a, { metalness: 0.5, roughness: 0.45, emissive: 0x3a2400, emissiveIntensity: 0.5 });
  const trim = std(AUREX.gold, { metalness: 0.9, roughness: 0.25 });
  const ivory = std(AUREX.ivory, { metalness: 0.25, roughness: 0.35 });
  const navy = std(AUREX.navy, { metalness: 0.5, roughness: 0.4 });
  const panel = std(0x1b3a6b, { metalness: 0.6, roughness: 0.3, emissive: 0x0c2244, emissiveIntensity: 0.8 });
  const glow = new MeshBasicMaterial({ color: 0xff9a4d });
  for (const key of keys) {
    const [q = 0, r = 0] = key.split(",").map(Number);
    const x = size * Math.sqrt(3) * (q + r / 2);
    const z = size * 1.5 * r;
    const tile = new Mesh(tileGeo, sunward.has(key) ? sunMat : tileMat);
    tile.rotation.y = Math.PI / 6;
    tile.position.set(x, 0, z);
    g.add(tile);
    const m = modules[key];
    if (!m) continue;
    const grow = Math.min(1, 0.45 + Math.log10(m.level + 1) * 0.35);
    const holder = new Group();
    holder.position.set(x, 0.18, z);
    if (m.kind === "solarArray") {
      // More levels: more panels in the field, up to a full hex.
      const n = Math.min(7, 1 + Math.floor(Math.log2(m.level + 1)));
      const spots = [[0, 0], [1, 0], [-1, 0], [0.5, 0.87], [-0.5, 0.87], [0.5, -0.87], [-0.5, -0.87]];
      for (let i = 0; i < n; i++) {
        const [px = 0, pz = 0] = spots[i]!;
        const p = new Mesh(new BoxGeometry(0.95 * grow, 0.06, 0.8 * grow), panel);
        p.position.set(px * 1.05, 0.35, pz * 1.05);
        p.rotation.x = -0.35;
        const leg = new Mesh(new CylinderGeometry(0.04, 0.04, 0.35, 6), ivory);
        leg.position.set(px * 1.05, 0.17, pz * 1.05);
        holder.add(p, leg);
      }
    } else if (m.kind === "refinery") {
      const h = 0.6 + grow * 1.4;
      const body = new Mesh(new BoxGeometry(1.4 * grow + 0.4, h, 1.2 * grow + 0.4), navy);
      body.position.y = h / 2;
      const stack = new Mesh(new CylinderGeometry(0.22, 0.28, h + 0.8, 10), ivory);
      stack.position.set(0.5 * grow, (h + 0.8) / 2, -0.3 * grow);
      const band = new Mesh(new TorusGeometry(0.3, 0.05, 6, 16), trim);
      band.rotation.x = Math.PI / 2;
      band.position.set(stack.position.x, h * 0.7, stack.position.z);
      const fire = new Mesh(new SphereGeometry(0.16, 10, 6), glow);
      fire.position.set(stack.position.x, h + 0.85, stack.position.z);
      holder.add(body, stack, band, fire);
    } else {
      // Drone hangar: a dome with a lit gate; heavy drones get a bigger, darker one.
      const heavy = m.kind === "heavyDrone";
      const dome = new Mesh(new SphereGeometry(0.6 + grow * 0.9, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), heavy ? navy : ivory);
      const gate = new Mesh(new BoxGeometry(0.7, 0.45, 0.08), new MeshBasicMaterial({ color: AUREX.light }));
      gate.position.set(0, 0.25, 0.6 + grow * 0.9);
      holder.add(dome, gate);
    }
    g.add(holder);
  }
  return g;
}

/** One orbiting solar array: a small truss with two blue wings that grow with the level. */
export function buildSolarWing(level: number): Group {
  const g = new Group();
  const size = 0.8 + Math.log10(level + 1) * 1.1;
  const panel = std(0x1b3a6b, { metalness: 0.6, roughness: 0.3, emissive: 0x0c2244, emissiveIntensity: 0.9 });
  const truss = new Mesh(new BoxGeometry(0.15, 0.15, size * 2.6), std(AUREX.ivory, { metalness: 0.3, roughness: 0.4 }));
  g.add(truss);
  for (const side of [-1, 1]) {
    const wing = new Mesh(new BoxGeometry(size * 0.9, 0.05, size), panel);
    wing.position.z = side * size * 0.8;
    g.add(wing);
    const frame = new Mesh(new BoxGeometry(size * 0.92, 0.07, 0.05), std(AUREX.gold, { metalness: 0.9, roughness: 0.25 }));
    frame.position.z = side * (size * 1.3);
    g.add(frame);
  }
  const hub = new Mesh(new SphereGeometry(0.22, 10, 6), std(AUREX.navy));
  g.add(hub);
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
