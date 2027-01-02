import { JumpGateView } from "./gate";
import { buildCharacterShip } from "./visitors";
import {
  AdditiveBlending, AmbientLight, BufferGeometry, Box3, BoxGeometry, Color, Float32BufferAttribute, Group, HemisphereLight, InstancedMesh,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera, PointLight, Points, PointsMaterial, Scene, Sphere, SphereGeometry,
  Vector3, ACESFilmicToneMapping, BackSide, CanvasTexture, SRGBColorSpace, ShaderMaterial, Vector2, WebGLRenderer, Euler,
} from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import {
  GATE_GOODS, characterDef, currentPaint, gateUnlocked, presentCharacters, beltRotation, createRng, isHangar, stationAt, stationById, stationStacks, tradeLevel, visitorsPerSecond, type GameRules, type GameState,
  type StructureDef, type SystemDef, type TextureQuality,
} from "../../core";
import { QUALITY, pixelsToCanvas, planetSpec, surfaceMaps } from "../gfx/surfaceClient";
import type { CloseTarget } from "../map/SolarSystemMap";
import { SystemGeometry } from "../../core";
import { MinerSwarm, minerMaterials, type MinerMaterials } from "./miner";
import { buildSpaceStation, buildTradeHub, TRADE_HUB_SOLAR } from "./stations";
import {
  asteroidGeometry, buildAccessGate, buildAurexShip, paintShip, SolarArms, setCrateFill, type CrateView, cityLights, disposeTree, glowSprite, planetTexture,
  type AurexShip, type NexusModel,
} from "./models";

/**
 * Scene units per map unit. The whole system is in the scene at map positions times S: the belt, every
 * planet, every station, the ship. Ships and stations keep their size; planets are as big as on the map,
 * which makes them much bigger than the ship. The camera can zoom from a close look out to the whole belt.
 */
const S = 4;
const MAX_DRONES = 16;
/** One drone cycle in seconds: fly in, mine, fly home. */
const CYCLE_S = 26;
const EXIT_WHEEL = 240;
/** Furthest camera distance: the whole system fits in the picture. */
const FAR_VIEW = 16000;
/** Half length of the ship (nose to engines): docked ships stand this far in front of the port. */
const SHIP_HALF = 9;

type Point = { x: number; y: number };

interface DroneView {
  /** Transform only (not in the scene): the miner itself is drawn by the instanced swarm. */
  obj: Object3D;
  ore: boolean;
  drilling: boolean;
  rock: Vector3;
  offset: number;
}

/**
 * A place in the belt or a planet: a group that follows its orbit. Children use offsets measured at build
 * time; the group turns with the place around the star, so the layout around the place stays as on the map.
 */
interface PlaceNode {
  node: Group;
  at: (now: number) => Point | undefined;
  angle0: number;
  build: Point;
  turns: boolean;
}

export interface CloseSceneOptions {
  system: SystemDef;
  rules: GameRules;
  structures: readonly StructureDef[];
  getState: () => GameState | null;
  onExit: () => void;
  maxFps: number;
  /** Lower the frame rate while the window has no focus. */
  throttleBackground: boolean;
  quality: TextureQuality;
}

/** Without focus the 3D view draws only this often (like the map). */
const FPS_BACKGROUND = 5;
/** After this long without input only slow things move (orbits, drones), so a lower rate is enough. */
const IDLE_AFTER_MS = 10_000;
const FPS_IDLE = 30;

const mapToScene = (p: Point, y = 0) => new Vector3(p.x * S, y, p.y * S);

/**
 * The 3D view. Lives only while it is open: everything (GPU buffers, textures, the WebGL context)
 * is released on dispose, so the map alone stays within the RAM budget.
 */
export class CloseScene {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  /** Everything of the solar system; shifted every frame so that the shown object stays at the origin. */
  private world = new Group();
  private camera = new PerspectiveCamera(45, 1, 0.5, 400000);
  private orbit = { az: 0.8, el: 0.35, dist: 30, min: 10, max: FAR_VIEW };
  private focus = new Vector3();
  /** What the camera looks at. */
  private focusObj: Object3D | null = null;
  private places = new Map<string, PlaceNode>();
  private belt = new Group();
  private shipNode: Group | null = null;
  private ship: AurexShip | null = null;
  /** The station the ship is docked at (its wings must not cut into it). */
  private dockedAt: { model: NexusModel; arms: SolarArms } | null = null;
  private spin: { obj: Object3D; speed: number; axis: "x" | "y" | "z" }[] = [];
  private drones: DroneView[] = [];
  private swarm: MinerSwarm | null = null;
  private minerMats: MinerMaterials | null = null;
  private droneKey = "";
  /** The place whose miners are shown, and where they live in the scene. */
  private dronePlace: string | null = null;
  private droneNode: Group | null = null;
  private droneHome = new Vector3();
  private rocks: Vector3[] = [];
  private shuttles: Group[] = [];
  private shuttleRoute: [Vector3, Vector3] | null = null;
  private gateField: Mesh | null = null;
  private jumpGate: JumpGateView | null = null;
  /** Where the people's ships dock (M13): the trade hub's ports, else around the first station. */
  private dock: { host: Group; slot: (i: number) => { pos: Vector3; rotY: number } } | null = null;
  private charShips = new Group();
  private charKey = "";
  private paintKey = "";
  private probe: Mesh | null = null;
  private frameId = 0;
  private last = 0;
  private lastInput = Date.now();
  private wheelPast = 0;
  private drag: { x: number; y: number; az: number; el: number } | null = null;
  private cleanups: (() => void)[] = [];
  private q: (typeof QUALITY)[TextureQuality];
  private disposed = false;
  private composer: EffectComposer | null = null;
  /** Direction to the star from the shown object, and where the star stands in the scene. */
  private sunDir = new Vector3(-1, 0, 0);
  private sunPos = new Vector3();
  private geo: SystemGeometry;
  private lastSlow = 0;
  private lastFrame = Date.now();
  private solarKey = "";
  private stationViews: { id: string; arms: SolarArms; key: string; crates?: CrateView[] }[] = [];
  private dir = new Vector3();

  constructor(
    private host: HTMLElement,
    private target: CloseTarget,
    private opts: CloseSceneOptions,
  ) {
    this.q = QUALITY[opts.quality];
    this.geo = new SystemGeometry(opts.system, opts.rules.fields, opts.structures);
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: opts.quality === "high" ? "high-performance" : "low-power" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.q.pixelRatio));
    this.renderer.setClearColor(0x04060b);
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    host.appendChild(this.renderer.domElement);
    this.scene.add(this.world);
    this.buildCommon();
    this.buildSystem();
    this.placeWorld(Date.now());
    this.faceSun();
    if (opts.quality !== "low") {
      // Soft glow on engines, lights and lava. Only for medium/high: it costs GPU time.
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(new UnrealBloomPass(new Vector2(256, 256), opts.quality === "high" ? 0.7 : 0.5, 0.5, 0.82));
      this.composer.addPass(new OutputPass());
    }
    this.setupInput();
    this.resize();
    const loop = (t: number) => {
      this.frameId = requestAnimationFrame(loop);
      if (document.hidden) return;
      if (t - this.last < 1000 / this.currentFps() - 1) return;
      this.last = t;
      this.frame(Date.now());
    };
    this.frameId = requestAnimationFrame(loop);
  }

  setFps(fps: number, throttleBackground: boolean): void {
    this.opts.maxFps = fps;
    this.opts.throttleBackground = throttleBackground;
  }

  /** Full rate while the player looks around; less when idle, much less without focus (A5). */
  private currentFps(): number {
    if (this.opts.throttleBackground && !document.hasFocus()) return Math.min(FPS_BACKGROUND, this.opts.maxFps);
    if (Date.now() - this.lastInput > IDLE_AFTER_MS) return Math.min(FPS_IDLE, this.opts.maxFps);
    return this.opts.maxFps;
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    for (const c of this.cleanups) c();
    disposeTree(this.scene);
    this.composer?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  // ---------- places ----------

  /** The group of a place ("field:x", "planet:y", "access:aurex"); created on first use. */
  private place(loc: string): Group {
    const known = this.places.get(loc);
    if (known) return known.node;
    const now = Date.now();
    const at = (t: number) => this.geo.anchorPosition(loc as never, t);
    const p = at(now) ?? { x: 0, y: 0 };
    const node = new Group();
    node.position.copy(mapToScene(p));
    this.world.add(node);
    this.places.set(loc, { node, at, angle0: Math.atan2(p.y, p.x), build: p, turns: !loc.startsWith("access") });
    return node;
  }

  /** A map point as an offset inside the group of a place (measured now, at build time). */
  private local(loc: string, p: Point): Vector3 {
    this.place(loc);
    const b = this.places.get(loc)!.build;
    return new Vector3((p.x - b.x) * S, 0, (p.y - b.y) * S);
  }

  /** Moves every place to where it is now, and the whole system so that the shown object is at the origin. */
  private placeWorld(now: number): void {
    this.world.position.set(0, 0, 0);
    this.belt.rotation.y = -beltRotation(this.opts.system, now);
    for (const pl of this.places.values()) {
      const p = pl.at(now);
      if (!p) continue;
      pl.node.position.copy(mapToScene(p));
      if (pl.turns) pl.node.rotation.y = -(Math.atan2(p.y, p.x) - pl.angle0);
    }
    const state = this.opts.getState();
    if (this.shipNode && state) {
      const { pos, heading } = this.geo.shipPosition(state, now);
      this.shipNode.position.copy(mapToScene(pos));
      this.shipNode.rotation.y = -heading;
    }
    this.world.updateMatrixWorld(true);
    const f = this.focusObj ? this.focusObj.getWorldPosition(new Vector3()) : new Vector3();
    this.world.position.copy(f).negate();
    this.world.updateMatrixWorld(true);
    // The star stands at the centre of the system.
    this.sunPos.copy(this.world.position);
    this.sunDir.copy(this.sunPos).normalize();
  }

  // ---------- scene ----------

  private buildCommon(): void {
    // Star background on a far sphere (fixed to the camera's surroundings, not to the system).
    const rng = createRng(this.opts.system.seed ^ 0x3d3d);
    const pts: number[] = [];
    const colors: number[] = [];
    const R = 150000;
    for (let i = 0; i < this.q.stars; i++) {
      const u = rng() * 2 - 1;
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u) * R;
      pts.push(Math.cos(a) * r, u * R, Math.sin(a) * r);
      const c = new Color().setHSL(0.6 - rng() * 0.5, 0.3, 0.6 + rng() * 0.4);
      colors.push(c.r, c.g, c.b);
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(pts, 3));
    geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
    this.scene.add(new Points(geo, new PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true })));

    // The star itself at the centre of the system: a glowing ball that lights everything from where it really is.
    const { star } = this.opts.system;
    const r = star.radius * S;
    const sun = new Group();
    sun.add(new Mesh(new SphereGeometry(r, 48, 24), new MeshBasicMaterial({ color: new Color(star.color) })));
    sun.add(glowSprite(star.glow, r * 8, 0.95), glowSprite(star.color, r * 3.2, 1));
    const light = new PointLight(new Color(star.color), 3.2, 0, 0);
    sun.add(light);
    this.world.add(sun);
    // Little fill light: the lit side must clearly face the star.
    this.scene.add(new AmbientLight(0x8090c0, 0.32), new HemisphereLight(0xbfd0ff, 0x201810, 0.3));
  }

  /** The whole system: belt, planets, access point, stations, the ship, and what the shown place needs up close. */
  private buildSystem(): void {
    const state = this.opts.getState();
    const now = Date.now();
    this.buildBelt();
    for (const def of this.opts.system.planets) this.addPlanet(def);
    const gate = buildAccessGate();
    gate.root.scale.setScalar(3);
    this.place("access:aurex").add(gate.root);
    gate.root.lookAt(new Vector3(0, 0, 0).sub(this.place("access:aurex").position).add(gate.root.position));
    this.gateField = gate.field;
    this.spin.push({ obj: gate.root, speed: 0.04, axis: "z" });
    // The jump gate grows next to the access point, arc by arc (M13).
    if (state && (gateUnlocked(state, this.opts.rules) || state.gate.segment > 0)) {
      const jg = new JumpGateView(this.opts.rules.gate.length, 26);
      const access = this.place("access:aurex");
      jg.root.position.set(0, 0, 0);
      const outward = access.position.clone().normalize();
      const side = new Vector3(-outward.z, 0, outward.x);
      jg.root.position.copy(outward.clone().multiplyScalar(70).add(side.multiplyScalar(-35)));
      access.add(jg.root);
      jg.root.lookAt(access.position.clone().add(jg.root.position).sub(outward));
      this.jumpGate = jg;
      this.updateJumpGate(state);
    }

    // Stations, each at its place, where the map draws it.
    const models = new Map<string, NexusModel>();
    for (const st of state?.stations ?? []) {
      const mark = this.geo.stationMark(st.at, "station", now);
      if (!mark) continue;
      const model = this.addSpaceStation(state!, st.id, this.place(st.at), this.local(st.at, mark));
      models.set(st.id, model);
    }
    let trade: Group | null = null;
    if (state?.trade.at) {
      const mark = this.geo.stationMark(state.trade.at, "trade", now);
      if (mark) trade = this.addTradeHub(state, this.place(state.trade.at), this.local(state.trade.at, mark));
    }

    // People with an open offer wait with their ship at the trade hub, or else at the first station (M13).
    if (trade) {
      const ports = (trade.userData.ports as Vector3[] | undefined) ?? [];
      this.dock = {
        host: trade,
        slot: (i) => {
          const p = ports[(i + 1) % Math.max(1, ports.length)] ?? new Vector3(20, 0, 0);
          const d = new Vector3(p.x, 0, p.z).normalize();
          return { pos: p.clone().add(d.clone().multiplyScalar(10)), rotY: Math.atan2(d.z, -d.x) };
        },
      };
    } else {
      const first = models.values().next().value as NexusModel | undefined;
      if (first) {
        const size = new Box3().setFromObject(first.root).getSize(new Vector3());
        const r = Math.max(size.x, size.z) / 2 + 16;
        const host = first.root.parent as Group;
        const c = first.root.position.clone();
        this.dock = {
          host,
          slot: (i) => {
            const a = 0.6 + i * 0.75;
            const d = new Vector3(Math.cos(a), 0, Math.sin(a));
            return { pos: c.clone().add(d.multiplyScalar(r)).add(new Vector3(0, (i % 2) * 4 - 2, 0)), rotY: a + Math.PI / 2 };
          },
        };
      }
    }
    if (this.dock) {
      this.dock.host.add(this.charShips);
      if (state) this.updateCharacterShips(state);
    }

    // The ship: docked at its own station, parked at its place, or under way.
    if (state) {
      const docked = !state.ship.travel ? stationAt(state, state.ship.at) : undefined;
      const model = docked && models.get(docked.id);
      if (model) {
        const node = this.place(docked.at);
        const port = this.portLocal(model);
        const out = new Vector3(1, 0, 0).applyEuler(new Euler(0, model.root.rotation.y, 0));
        this.addShip(node, port.clone().add(out.clone().multiplyScalar(SHIP_HALF)), model.root.rotation.y + Math.PI);
        this.dockedAt = { model, arms: this.stationViews.find((v) => v.id === docked.id)!.arms };
      } else if (state.ship.travel || !state.ship.at) {
        this.shipNode = new Group();
        this.world.add(this.shipNode);
        this.addShip(this.shipNode, new Vector3(), 0);
      } else {
        const park = this.geo.locationPosition(state.ship.at, now);
        const node = this.place(state.ship.at);
        // Parked on the sunward side, nose along its orbit.
        const pos = park ? this.local(state.ship.at, park) : new Vector3();
        this.addShip(node, pos, Math.atan2(pos.x, pos.z));
      }
    }

    // What the camera looks at, and where the miners work.
    const t = this.target;
    const shipAt = state && !state.ship.travel ? state.ship.at : null;
    switch (t.kind) {
      case "ship":
        this.focusObj = this.ship?.root ?? null;
        this.dronePlace = shipAt;
        this.orbit = { az: 2.2, el: 0.35, dist: 46, min: 10, max: FAR_VIEW };
        break;
      case "field":
        this.focusObj = this.place(`field:${t.id}`);
        this.dronePlace = `field:${t.id}`;
        this.orbit = { az: 0.6, el: 0.45, dist: 260, min: 12, max: FAR_VIEW };
        break;
      case "station": {
        const at = t.id === "trade" ? state?.trade.at : state ? stationById(state, t.id)?.at : undefined;
        this.focusObj = t.id === "trade" ? trade : (models.get(t.id)?.root ?? null);
        this.dronePlace = at ?? null;
        this.orbit = { az: 0.9, el: 0.3, dist: 90, min: 20, max: FAR_VIEW };
        break;
      }
      case "planet": {
        this.focusObj = this.place(`planet:${t.id}`);
        this.dronePlace = `planet:${t.id}`;
        const def = this.opts.system.planets.find((p) => p.id === t.id);
        const R = (def?.radius ?? 20) * S;
        this.orbit = { az: 0.4, el: 0.2, dist: R * 3.4, min: R * 1.2, max: FAR_VIEW };
        break;
      }
      case "access": {
        this.focusObj = this.place("access:aurex");
        const probe = new Mesh(new SphereGeometry(0.8, 12, 8), new MeshBasicMaterial({ color: 0xffffff }));
        probe.add(glowSprite(0xf0d58a, 4, 0.9));
        probe.visible = false;
        this.place("access:aurex").add(probe);
        this.probe = probe;
        this.orbit = { az: 0.5, el: 0.2, dist: 70, min: 20, max: FAR_VIEW };
        break;
      }
    }
    this.belt.rotation.y = -beltRotation(this.opts.system, now);
    this.world.updateMatrixWorld(true);
    // Nothing of the belt inside a station, the trade station or the ship.
    for (const m of models.values()) this.keepOutOf(m.root);
    if (trade) this.keepOutOf(trade);
    if (this.ship) this.keepOutOf(this.ship.root);
    // And a clear view from where the camera starts (see faceSun) to what it looks at.
    if (this.focusObj && this.target.kind !== "planet") {
      const f = this.focusObj.getWorldPosition(new Vector3());
      const az = Math.atan2(f.z, f.x) + 0.38;
      const el = this.target.kind === "station" || this.target.kind === "field" ? 0.35 : Math.min(this.orbit.el, 0.12);
      const dir = new Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
      for (const t of [0.25, 0.45, 0.65, 0.85, 1.05]) this.keepOut.push({ c: f.clone().addScaledVector(dir, this.orbit.dist * t), r: this.orbit.dist * 0.2 });
    }
    this.clearBelt();
    // Up close at the place of the miners: the field's rocks in full detail, the drones' way home.
    const dp = this.dronePlace;
    if (dp) {
      const node = this.place(dp);
      this.droneNode = node;
      if (dp.startsWith("field:")) this.addAsteroids(dp.slice(6), node);
      else if (dp.startsWith("planet:")) {
        const def = this.opts.system.planets.find((p) => p.id === dp.slice(7));
        const R = (def?.radius ?? 20) * S;
        const park = this.geo.locationPosition(dp as never, now);
        const towards = park ? this.local(dp, park).normalize() : new Vector3(1, 0, 0);
        for (let i = 0; i < 6; i++) this.rocks.push(towards.clone().applyEuler(new Euler((i - 2.5) * 0.12, (i % 3) * 0.15, 0)).multiplyScalar(R + 1));
      }
      // Home of the miners: the ship's hangar if it is here, else the station's port.
      if (this.ship && shipAt === dp) {
        this.ship.root.updateMatrixWorld(true);
        this.droneHome.copy(node.worldToLocal(this.ship.hangar.clone().applyMatrix4(this.ship.root.matrixWorld)));
      } else {
        const st = state ? stationAt(state, dp) : undefined;
        const model = st && models.get(st.id);
        if (model) this.droneHome.copy(this.portLocal(model));
      }
    }
  }

  /** Asteroids of the whole belt as one instanced cloud per rock shape: thousands of rocks, a few draw calls. */
  /** World-space spheres that rocks must stay out of. */
  private keepOut: { c: Vector3; r: number }[] = [];

  private keepOutOf(obj: Object3D): void {
    const sphere = new Box3().setFromObject(obj).getBoundingSphere(new Sphere());
    if (!isFinite(sphere.radius) || sphere.radius <= 0) return;
    this.keepOut.push({ c: sphere.center.clone(), r: sphere.radius + 4 });
  }

  /** Hides the belt rocks that would sit inside a structure (they turn with the belt, so they stay clear). */
  private clearBelt(): void {
    if (!this.keepOut.length) return;
    const mat = new Matrix4();
    const pos = new Vector3();
    const zero = new Matrix4().makeScale(0, 0, 0);
    for (const child of this.belt.children) {
      if (!(child instanceof InstancedMesh)) continue;
      let changed = false;
      for (let i = 0; i < child.count; i++) {
        child.getMatrixAt(i, mat);
        pos.setFromMatrixPosition(mat);
        const scale = mat.getMaxScaleOnAxis();
        pos.applyMatrix4(this.belt.matrixWorld);
        if (this.keepOut.some((k) => k.c.distanceTo(pos) < k.r + scale * 1.5)) {
          child.setMatrixAt(i, zero);
          changed = true;
        }
      }
      if (changed) child.instanceMatrix.needsUpdate = true;
    }
  }

  private buildBelt(): void {
    const { belt, seed } = this.opts.system;
    const rng = createRng(seed ^ 0xbe17);
    const n = this.opts.quality === "high" ? 9000 : this.opts.quality === "medium" ? 5000 : 2000;
    const shapes = 5;
    const meshes: InstancedMesh[] = [];
    const mat = new MeshStandardMaterial({ roughness: 0.92, metalness: 0.05, vertexColors: true });
    for (let s = 0; s < shapes; s++) {
      const m = new InstancedMesh(asteroidGeometry(900 + s, 1, 2), mat, Math.ceil((n + belt.asteroids.length) / shapes) + 1);
      m.count = 0;
      m.frustumCulled = false;
      meshes.push(m);
      this.belt.add(m);
    }
    const tmp = new Object3D();
    const put = (x: number, z: number, y: number, size: number) => {
      const m = meshes[Math.floor(rng() * shapes)]!;
      tmp.position.set(x, y, z);
      tmp.rotation.set(rng() * 6, rng() * 6, rng() * 6);
      tmp.scale.set(size * (0.8 + rng() * 0.5), size * (0.6 + rng() * 0.4), size * (0.8 + rng() * 0.4));
      tmp.updateMatrix();
      m.setMatrixAt(m.count, tmp.matrix);
      m.setColorAt(m.count, new Color().setHSL(0.07, 0.1 + rng() * 0.08, 0.4 + rng() * 0.2));
      m.count++;
    };
    // The rocks drawn on the map, at their map places and sizes.
    for (const a of belt.asteroids) put(Math.cos(a.angle) * a.distance * S, Math.sin(a.angle) * a.distance * S, (rng() - 0.5) * 30, a.size * S * 0.6);
    // And many more small ones, thicker towards the middle of the belt.
    const mid = (belt.inner + belt.outer) / 2;
    const half = (belt.outer - belt.inner) / 2;
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2;
      const d = mid + (rng() + rng() + rng() - 1.5) * half * 0.9;
      const size = rng() < 0.04 ? 6 + rng() * 10 : 0.8 + rng() * rng() * 5;
      put(Math.cos(a) * d * S, Math.sin(a) * d * S, (rng() - 0.5) * half * S * 0.12, size);
    }
    for (const m of meshes) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.world.add(this.belt);
  }

  private addShip(parent: Group, at: Vector3, rotY: number): void {
    const ship = buildAurexShip();
    ship.root.position.copy(at);
    ship.root.rotation.y = rotY;
    parent.add(ship.root);
    this.paintKey = "";
    this.ship = ship;
    this.updatePaint(this.opts.getState());
    // Solar panels on their arms, as many and as big as the ship really has.
    ship.solar = new SolarArms(ship.mounts, this.shipPanels(this.opts.getState()));
    ship.root.add(ship.solar.group);
    this.solarKey = this.panelKey(this.opts.getState());
    this.ship = ship;
  }

  private shipPanels(state: GameState | null, base = "ship"): { slot: number; level: number }[] {
    if (!state) return [];
    return Object.entries(state.bays).flatMap(([k, b]) => (k.startsWith(`${base}:solar:`) ? [{ slot: Number(k.split(":")[2]), level: b.level }] : []));
  }

  private panelKey(state: GameState | null, base = "ship"): string {
    return this.shipPanels(state, base).map((p) => `${p.slot}:${p.level}`).join(",");
  }

  /** A space station at its place: turned so that its docking port faces the middle of the place. */
  private addSpaceStation(state: GameState, id: string, parent: Group, at: Vector3): NexusModel {
    const st = stationById(state, id)!;
    const model = buildSpaceStation({ containers: st.containers.map((c) => c.kind) });
    model.root.position.copy(at);
    const towards = at.clone().negate();
    model.root.rotation.y = towards.lengthSq() > 1e-6 ? Math.atan2(-towards.z, towards.x) : 0;
    parent.add(model.root);
    model.rings.forEach((r, i) => this.spin.push({ obj: r, speed: (i % 2 ? -1 : 1) * 0.05, axis: "y" }));
    const arms = new SolarArms(model.mounts, this.shipPanels(state, id));
    arms.group.position.copy(model.solarAnchor);
    model.root.add(arms.group);
    this.stationViews.push({ id, arms, key: this.panelKey(state, id), crates: model.crates });
    this.updateCrates(state);
    return model;
  }

  /** The trade station at its place, with visitor ships flying to a port. */
  private addTradeHub(state: GameState, parent: Group, at: Vector3): Group {
    const hub = buildTradeHub();
    hub.position.copy(at);
    parent.add(hub);
    // Two full wings, aimed at the star like on every ship and station (the hub turns, the wings do not).
    const arms = new SolarArms(TRADE_HUB_SOLAR.mounts, [{ slot: 0, level: 4 }, { slot: 1, level: 4 }]);
    arms.group.position.copy(TRADE_HUB_SOLAR.anchor);
    hub.add(arms.group);
    this.stationViews.push({ id: "trade", arms, key: "fixed" });
    this.spin.push({ obj: hub, speed: 0.03, axis: "y" });
    const vph = visitorsPerSecond(state, this.opts.rules) * 3600;
    const port = ((hub.userData.ports as Vector3[] | undefined)?.[0] ?? new Vector3()).clone().add(at);
    this.shuttleRoute = [at.clone().add(new Vector3(260, 40, -180)), port];
    const n = Math.min(4, Math.max(1, vph > 0 ? Math.round(vph / 4) : tradeLevel(state)));
    for (let i = 0; i < n; i++) {
      const v = new Group();
      v.add(new Mesh(new BoxGeometry(2.8, 1.2, 1.4), new MeshStandardMaterial({ color: i % 4 === 3 ? 0x8a2a22 : 0xece8df, metalness: 0.4, roughness: 0.4 })));
      const l = glowSprite(i % 4 === 3 ? 0xff6a4a : 0x7fc4ff, 1.6, 0.9);
      l.position.x = -1.2;
      v.add(l);
      parent.add(v);
      this.shuttles.push(v);
    }
    return hub;
  }

  /** The ship wears the paint chosen in the stardust shop (M13). */
  private updatePaint(state: GameState | null): void {
    if (!state || !this.ship) return;
    const p = currentPaint(state, this.opts.rules);
    if (p.id === this.paintKey) return;
    this.paintKey = p.id;
    paintShip(this.ship, p);
  }

  /** Ships of the people who wait with an offer; rebuilt only when who is here changes. */
  private updateCharacterShips(state: GameState): void {
    if (!this.dock) return;
    const ids = presentCharacters(state, this.opts.rules);
    const key = ids.join(",");
    if (key === this.charKey) return;
    this.charKey = key;
    for (const c of [...this.charShips.children]) {
      this.charShips.remove(c);
      disposeTree(c);
    }
    const all = this.opts.rules.characters.map((c) => c.id);
    for (const id of ids) {
      const def = characterDef(this.opts.rules, id);
      if (!def) continue;
      const ship = buildCharacterShip(def);
      const { pos, rotY } = this.dock.slot(all.indexOf(id));
      ship.position.copy(pos);
      ship.rotation.y = rotY;
      ship.scale.setScalar(1.8);
      this.charShips.add(ship);
    }
  }

  /** Docking port of a station in the coordinates of its place. */
  private portLocal(model: NexusModel): Vector3 {
    model.root.updateMatrix();
    return new Vector3(model.port.x, model.port.y, model.port.z).applyMatrix4(model.root.matrix);
  }

  /** Container cages show how full each container is. */
  private updateCrates(state: GameState | null): void {
    if (!state) return;
    for (const v of this.stationViews) {
      if (!v.crates) continue;
      const st = stationById(state, v.id);
      st?.containers.forEach((c, i) => {
        const view = v.crates![i];
        if (!view) return;
        const room = c.slots.length * stationStacks(state, this.opts.rules, st.id)[c.kind];
        const used = c.slots.reduce((a, x) => a + (x?.amount ?? 0), 0);
        setCrateFill(view, room > 0 ? used / room : 0);
      });
    }
  }

  /**
   * Docked: wings of the ship that would cut into the station (its modules, truss, radiators, containers
   * or its own wings) are hidden; the others stay out.
   */
  private checkDockedWings(): void {
    if (!this.dockedAt || !this.ship?.solar) return;
    const { model, arms } = this.dockedAt;
    model.root.updateMatrixWorld(true);
    const solids = model.solids.map((b) => b.clone().applyMatrix4(model.root.matrixWorld));
    for (let i = 0; i < arms.count; i++) solids.push(arms.wingBox(i));
    const box = new Box3();
    for (let i = 0; i < this.ship.solar.count; i++) {
      this.ship.solar.wingBox(i, box);
      this.ship.solar.setHidden(i, solids.some((s) => s.intersectsBox(box)));
    }
  }

  /** Start the camera so that the star is in the picture, a little to the side of the object. */
  private faceSun(): void {
    const away = Math.atan2(-this.sunDir.z, -this.sunDir.x);
    this.orbit.az = away + 0.38;
    this.orbit.el = this.target.kind === "station" || this.target.kind === "field" ? 0.35 : Math.min(this.orbit.el, 0.12);
  }

  /** Rocks of an asteroid field around the middle of its place; the bigger ones near it are where drones mine. */
  private addAsteroids(fieldId: string, parent: Group): void {
    const rng = createRng(this.opts.system.seed ^ hash(fieldId));
    const zone = 30 * S;
    const count = this.opts.quality === "low" ? 90 : 160;
    const keep = this.keepOut.map((k) => ({ c: parent.worldToLocal(k.c.clone()), r: k.r }));
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const d = 6 + Math.sqrt(rng()) * zone;
      const size = rng() < 0.08 ? 3 + rng() * 5 : 0.5 + rng() * 2;
      // Big rocks get the full detail, small ones less: they are tiny on screen anyway.
      const detail = size > 2.5 ? this.q.asteroidDetail : Math.max(2, this.q.asteroidDetail - 2);
      const pos = new Vector3(Math.cos(a) * d, (rng() - 0.5) * 16, Math.sin(a) * d);
      // No rock inside the ship or a station.
      if (keep.some((k) => k.c.distanceTo(pos) < k.r + size * 1.5)) continue;
      const m = new Mesh(asteroidGeometry(i + 1, size, detail), new MeshStandardMaterial({ color: new Color().setHSL(0.07, 0.12, 0.42 + rng() * 0.15), roughness: 0.92, metalness: 0.05, vertexColors: true }));
      m.position.copy(pos);
      m.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      parent.add(m);
      this.spin.push({ obj: m, speed: (rng() - 0.5) * 0.15, axis: "y" });
      if (size > 1 && d < zone * 0.6) this.rocks.push(m.position.clone().add(new Vector3(0, size + 0.4, 0)));
    }
    const cloud = dust(rng, 3000, zone);
    parent.add(cloud);
  }

  /** A planet at its place, as big as on the map: atmosphere, colony lights, trade post and moons. */
  private addPlanet(def: SystemDef["planets"][number]): void {
    const state = this.opts.getState();
    const root = this.place(`planet:${def.id}`);
    const R = def.radius * S;
    const material = new MeshStandardMaterial({ map: planetTexture(def.kind, def.color, this.opts.system.seed + def.orbitRadius), roughness: 0.85, metalness: 0 });
    const planet = new Mesh(new SphereGeometry(R, this.q.sphereSegments, this.q.sphereSegments / 2), material);
    // The detailed surface only where it is seen up close: the shown planet or the one the ship is at.
    const near = (this.target.kind === "planet" && this.target.id === def.id) || state?.ship.at === `planet:${def.id}`;
    if (this.q.globe > 0 && near) void this.detailGlobe(material, def);
    root.add(planet);
    this.spin.push({ obj: planet, speed: 0.02, axis: "y" });
    root.add(atmosphere(R, def.kind === "lava" ? 0xff7a3a : def.kind === "gas" ? def.color : def.kind === "ice" ? 0xcfe6ff : 0x6fb0ff));
    if (def.hasRings) {
      const ring = new Mesh(new SphereGeometry(1, 64, 2), new MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.25, side: BackSide }));
      ring.scale.set(R * 2.1, R * 0.02, R * 2.1);
      ring.rotation.x = 0.35;
      root.add(ring);
    }
    const colony = state?.planets[def.id];
    if (colony && colony.outpost > 0) planet.add(cityLights(R, colony.outpost, def.orbitRadius));
    const k = R / 14;
    if (colony?.tradePost) {
      const post = buildTradeHub();
      post.scale.setScalar(0.5);
      const holder = new Group();
      post.position.set(R + 40, 4, 0);
      holder.add(post);
      root.add(holder);
      this.spin.push({ obj: holder, speed: 0.04, axis: "y" });
    }
    for (let m = 0; m < def.moons; m++) {
      const holder = new Group();
      const moon = new Mesh(new SphereGeometry((1 + m * 0.4) * k, 32, 16), new MeshStandardMaterial({ color: 0x9a978f, roughness: 1 }));
      moon.position.set(R + (9 + m * 5) * k, (m - 1) * 1.5 * k, 0);
      holder.add(moon);
      holder.rotation.y = m * 2;
      root.add(holder);
      this.spin.push({ obj: holder, speed: 0.02 / (m + 1), axis: "y" });
    }
  }

  /** Swaps in the detailed surface (color, relief, glowing lava) once the worker has built it. */
  private async detailGlobe(material: MeshStandardMaterial, def: SystemDef["planets"][number]): Promise<void> {
    const maps = await surfaceMaps(planetSpec(this.opts.system.seed, def, this.q.octaves), this.q.globe);
    if (this.disposed) return;
    const tex = (px: Uint8ClampedArray, color: boolean) => {
      const t = new CanvasTexture(pixelsToCanvas(px, maps.width, maps.height));
      if (color) t.colorSpace = SRGBColorSpace;
      t.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      return t;
    };
    material.map?.dispose();
    material.map = tex(maps.color, true);
    if (maps.bump) {
      material.bumpMap = tex(maps.bump, false);
      material.bumpScale = def.kind === "ocean" ? 1.5 : 3;
    }
    if (maps.glow) {
      material.emissiveMap = tex(maps.glow, true);
      material.emissive = new Color(0xffffff);
      material.emissiveIntensity = 1.4;
    }
    material.needsUpdate = true;
  }

  // ---------- per frame ----------

  private frame(now: number): void {
    const t = now / 1000;
    const state = this.opts.getState();
    this.placeWorld(now);
    if (now - this.lastSlow > 1000) {
      this.lastSlow = now;
      this.updateCrates(state);
      this.checkDockedWings();
      if (state) {
        this.updateJumpGate(state);
        this.updateCharacterShips(state);
        this.updatePaint(state);
      }
    }
    for (const s of this.spin) s.obj.rotation[s.axis] = t * s.speed + (s.obj.userData.base ?? (s.obj.userData.base = s.obj.rotation[s.axis]));
    const dt = Math.min(0.1, (now - this.lastFrame) / 1000);
    if (this.ship) {
      this.ship.ring.rotation.y = t * 0.15;
      // Panels always face the star; arms come in while the ship travels.
      if (state && this.panelKey(state) !== this.solarKey) {
        this.solarKey = this.panelKey(state);
        this.ship.solar?.set(this.shipPanels(state));
        this.checkDockedWings();
      }
      this.ship.solar?.update(dt, this.sunPos, !state?.ship.travel);
      const blink = Math.floor(t * 1.5) % 2 === 0;
      this.ship.navLights.forEach((l, i) => (l.visible = i === 2 ? Math.floor(t * 2) % 3 === 0 : blink));
    }
    // Space station arms: rebuilt when their panels change, turned to the star.
    for (const v of this.stationViews) {
      const key = v.key === "fixed" ? "fixed" : this.panelKey(state, v.id);
      if (key !== v.key) {
        v.key = key;
        v.arms.set(this.shipPanels(state, v.id));
      }
      v.arms.update(dt, this.sunPos, true);
    }
    this.lastFrame = now;
    this.updateDrones(state, t);
    this.updateShuttles(t);
    this.jumpGate?.update(t);
    if (this.gateField) (this.gateField.material as MeshBasicMaterial).opacity = 0.14 + Math.sin(t * 2) * 0.06;
    if (this.probe && state) this.updateProbe(state, now);

    const { az, el, dist } = this.orbit;
    this.camera.position.set(this.focus.x + Math.cos(el) * Math.cos(az) * dist, this.focus.y + Math.sin(el) * dist, this.focus.z + Math.cos(el) * Math.sin(az) * dist);
    this.camera.lookAt(this.focus);
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  private updateJumpGate(state: GameState): void {
    if (!this.jumpGate) return;
    const seg = this.opts.rules.gate[state.gate.segment];
    const share = seg ? GATE_GOODS.reduce((a, g) => a + Math.min(1, state.gate.delivered[g] / Math.max(1, seg.need[g])), 0) / GATE_GOODS.length : 1;
    this.jumpGate.set(state.gate.segment, share);
  }

  private updateDrones(state: GameState | null, t: number): void {
    if (!state || !this.dronePlace || !this.droneNode || this.rocks.length === 0) return;
    // The miners that work at this place, whichever ship or station they belong to.
    let light = 0;
    let heavy = 0;
    for (const [key, bay] of Object.entries(state.bays)) {
      if (bay.target !== this.dronePlace || !isHangar(this.opts.rules, key, bay)) continue;
      if (bay.kind === "heavyDrone") heavy += bay.level;
      else light += bay.level;
    }
    const total = Math.min(light + heavy, MAX_DRONES);
    const nHeavy = Math.min(heavy, Math.round((total * heavy) / Math.max(1, light + heavy)));
    const key = `${total}:${nHeavy}`;
    if (key !== this.droneKey) {
      this.droneKey = key;
      this.setDrones(total, nHeavy);
    }
    const home = this.droneHome;
    this.drones.forEach((d, i) => {
      const p = (t / CYCLE_S + d.offset) % 1;
      const work = d.rock;
      if (p < 0.3) {
        const k = smooth(p / 0.3);
        d.obj.position.lerpVectors(home, work, k);
        d.obj.position.y += Math.sin(k * Math.PI) * 6;
        d.obj.lookAt(work);
        d.drilling = false;
        d.ore = false;
      } else if (p < 0.72) {
        // Hover at the rock, drill turning; the hopper fills up.
        d.obj.position.copy(work).add(new Vector3(Math.sin(t * 1.3 + d.offset * 9) * 0.2, 0.9, Math.cos(t + d.offset * 5) * 0.2));
        d.obj.lookAt(work);
        d.drilling = true;
        d.ore = p > 0.5;
      } else {
        const k = smooth((p - 0.72) / 0.28);
        d.obj.position.lerpVectors(work, home, k);
        d.obj.position.y += Math.sin(k * Math.PI) * 6;
        d.obj.lookAt(home);
        d.drilling = false;
        d.ore = true;
      }
      // At home (in the hangar or the port) the miner is hidden.
      const visible = d.obj.position.distanceTo(home) > 1.5;
      this.swarm?.set(i, d.obj.position, d.obj.position.clone().add(d.obj.getWorldDirection(this.dir)), d.obj.scale.x, d.drilling ? t * 14 + d.offset * 7 : d.offset * 7, d.ore, visible);
    });
    this.swarm?.commit();
  }

  private setDrones(total: number, heavy: number): void {
    // All miners are one instanced swarm: a few draw calls, however many there are.
    if (this.swarm) {
      this.swarm.group.removeFromParent();
      this.swarm.dispose();
    }
    this.minerMats ??= minerMaterials();
    this.swarm = new MinerSwarm(total, this.minerMats);
    this.droneNode!.add(this.swarm.group);
    this.drones = [];
    const rng = createRng(total * 31 + heavy);
    for (let i = 0; i < total; i++) {
      const obj = new Object3D();
      // Heavy drones are the same miner, a size bigger.
      obj.scale.setScalar(i < heavy ? 1.0 : 0.7);
      const rock = this.rocks[Math.floor(rng() * this.rocks.length)]!.clone();
      this.drones.push({ obj, ore: false, drilling: false, rock, offset: i / Math.max(1, total) });
    }
  }

  private updateShuttles(t: number): void {
    if (!this.shuttleRoute) return;
    const [a, b] = this.shuttleRoute;
    this.shuttles.forEach((s, i) => {
      const p = (t / 40 + i / this.shuttles.length) % 1;
      const k = smooth(p < 0.5 ? p * 2 : (1 - p) * 2);
      s.position.lerpVectors(a, b, k);
      s.position.y += Math.sin(k * Math.PI) * 8 + i * 2;
      s.lookAt(s.parent ? s.parent.localToWorld((p < 0.5 ? b : a).clone()) : p < 0.5 ? b : a);
    });
  }

  private updateProbe(state: GameState, now: number): void {
    const probe = state.tech.probe;
    const p = this.probe!;
    if (!probe) {
      p.visible = false;
      return;
    }
    const k = Math.min(1, Math.max(0, (now - probe.departAt) / (probe.returnAt - probe.departAt)));
    const toGate = k < 0.5 ? k * 2 : (1 - k) * 2;
    // Visible on the last part of the way in and the first part of the way back.
    const far = new Vector3(-270, -30, 180);
    p.visible = toGate > 0.6;
    p.position.lerpVectors(far, new Vector3(0, 0, 0), smooth((toGate - 0.6) / 0.4));
  }

  // ---------- input ----------

  private setupInput(): void {
    const el = this.renderer.domElement;
    const down = (e: PointerEvent) => {
      this.drag = { x: e.clientX, y: e.clientY, az: this.orbit.az, el: this.orbit.el };
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!this.drag) return;
      this.orbit.az = this.drag.az + (e.clientX - this.drag.x) * 0.006;
      this.orbit.el = Math.max(-1.2, Math.min(1.2, this.drag.el + (e.clientY - this.drag.y) * 0.006));
    };
    const up = () => (this.drag = null);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const o = this.orbit;
      if (o.dist >= o.max - 1e-6 && e.deltaY > 0) {
        this.wheelPast += e.deltaY;
        if (this.wheelPast >= EXIT_WHEEL) this.opts.onExit();
        return;
      }
      this.wheelPast = 0;
      o.dist = Math.max(o.min, Math.min(o.max, o.dist * Math.exp(e.deltaY * 0.0016)));
    };
    const resize = () => this.resize();
    const touched = () => (this.lastInput = Date.now());
    for (const ev of ["pointerdown", "pointermove", "wheel", "keydown"] as const) el.addEventListener(ev, touched, { passive: true });
    window.addEventListener("keydown", touched);
    this.cleanups.push(() => window.removeEventListener("keydown", touched));
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("resize", resize);
    this.cleanups.push(() => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("resize", resize);
    });
  }

  private resize(): void {
    const w = this.host.clientWidth || window.innerWidth;
    const h = this.host.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}

/** Thin rim glow around a planet, brightest at the edge (fresnel). */
function atmosphere(radius: number, color: number): Mesh {
  const mat = new ShaderMaterial({
    uniforms: { glowColor: { value: new Color(color) } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 glowColor; varying vec3 vN; varying vec3 vV;
      void main() { float f = pow(1.0 - abs(dot(vN, vV)), 3.0); gl_FragColor = vec4(glowColor * f * 1.6, f); }`,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    side: BackSide,
  });
  return new Mesh(new SphereGeometry(radius * 1.12, 64, 32), mat);
}

/** Fine dust and pebbles between the rocks, for depth. */
function dust(rng: () => number, count: number, spread: number): Points {
  const pts: number[] = [];
  for (let i = 0; i < count; i++) pts.push((rng() - 0.5) * spread * 2, (rng() - 0.5) * spread * 0.4, (rng() - 0.5) * spread * 2);
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pts, 3));
  return new Points(geo, new PointsMaterial({ size: 0.12, color: 0x9a8a78, transparent: true, opacity: 0.7 }));
}

const smooth = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
