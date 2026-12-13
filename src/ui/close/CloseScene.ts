import {
  AmbientLight, AdditiveBlending, BoxGeometry, BufferGeometry, Color, DirectionalLight, Float32BufferAttribute, Group, HemisphereLight,
  Mesh, MeshBasicMaterial, Object3D, MeshStandardMaterial, PerspectiveCamera, Points, PointsMaterial, Scene, SphereGeometry, Sprite, Vector3,
  ACESFilmicToneMapping, BackSide, CanvasTexture, SRGBColorSpace, ShaderMaterial, Vector2, WebGLRenderer,
} from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { createRng, isHangar, parseBayKey, planetPosition, stationAt, stationById, storageStacks, tradeLevel, visitorsPerSecond, type GameRules, type GameState, type StructureDef, type SystemDef, type TextureQuality } from "../../core";
import { QUALITY, pixelsToCanvas, planetSpec, surfaceMaps } from "../gfx/surfaceClient";
import type { CloseTarget } from "../map/SolarSystemMap";
import { SystemGeometry } from "../map/geometry";
import { MinerSwarm, minerMaterials, type MinerMaterials } from "./miner";
import { buildSpaceStation, buildTradeHub, TRADE_HUB_SOLAR } from "./stations";
import {
  asteroidGeometry, buildAccessGate, buildAurexShip, SolarArms, setCrateFill, type CrateView, cityLights, disposeTree, glowSprite, planetTexture,
  type AurexShip, type NexusModel,
} from "./models";

const MAX_DRONES = 16;
/** One drone cycle in seconds: fly in, mine, fly home. */
const CYCLE_S = 26;
const EXIT_WHEEL = 240;

interface DroneView {
  /** Transform only (not in the scene): the miner itself is drawn by the instanced swarm. */
  obj: Object3D;
  /** Ore in the hopper (on the way home). */
  ore: boolean;
  /** The drill turns while it works. */
  drilling: boolean;
  rock: Vector3;
  offset: number;
}

export interface CloseSceneOptions {
  system: SystemDef;
  rules: GameRules;
  structures: readonly StructureDef[];
  getState: () => GameState | null;
  onExit: () => void;
  maxFps: number;
  quality: TextureQuality;
}

/**
 * The 3D close-up. Lives only while it is open: everything (GPU buffers, textures, the WebGL context)
 * is released on dispose, so the map alone stays within the RAM budget.
 */
export class CloseScene {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(45, 1, 0.1, 4000);
  private orbit = { az: 0.8, el: 0.35, dist: 30, min: 10, max: 60 };
  private focus = new Vector3();
  private ship: AurexShip | null = null;
  private spin: { obj: Group | Mesh; speed: number; axis: "x" | "y" | "z" }[] = [];
  private drones: DroneView[] = [];
  private swarm: MinerSwarm | null = null;
  private minerMats: MinerMaterials | null = null;
  private droneKey = "";
  private droneHome = new Vector3(-60, 6, -20);
  private rocks: Vector3[] = [];
  private shuttles: Group[] = [];
  private shuttleRoute: [Vector3, Vector3] | null = null;
  private gateField: Mesh | null = null;
  private probe: Mesh | null = null;
  private frameId = 0;
  private last = 0;
  private wheelPast = 0;
  private drag: { x: number; y: number; az: number; el: number } | null = null;
  private cleanups: (() => void)[] = [];
  private q: (typeof QUALITY)[TextureQuality];
  private disposed = false;
  private composer: EffectComposer | null = null;
  /** Direction to the star, from where the target really is on the map: light, glow and solar panels all use it. */
  private sunDir = new Vector3(-1, 0.25, 0.4).normalize();
  private sunDistance = 400;
  /** Where the visible star stands in the scene; every ship and station aims its panels at it from its own centre. */
  private sunPos = new Vector3();
  private sunLight: DirectionalLight | null = null;
  private sunSprites: Sprite[] = [];
  private geo: SystemGeometry | null = null;
  private lastSun = 0;

  constructor(
    private host: HTMLElement,
    private target: CloseTarget,
    private opts: CloseSceneOptions,
  ) {
    this.q = QUALITY[opts.quality];
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: opts.quality === "high" ? "high-performance" : "low-power" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.q.pixelRatio));
    this.renderer.setClearColor(0x04060b);
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    host.appendChild(this.renderer.domElement);
    this.placeSun();
    this.buildCommon();
    this.buildTarget();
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
      if (t - this.last < 1000 / this.opts.maxFps - 1) return;
      this.last = t;
      this.frame(Date.now());
    };
    this.frameId = requestAnimationFrame(loop);
  }

  setFps(fps: number): void {
    this.opts.maxFps = fps;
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

  // ---------- scene ----------

  /** Map position of what is shown (x/y on the map are x/z here), and from it the direction to the star. */
  private placeSun(): void {
    const state = this.opts.getState();
    const geo = (this.geo ??= new SystemGeometry(this.opts.system, this.opts.rules.fields, this.opts.structures));
    const now = Date.now();
    let p: { x: number; y: number } | undefined;
    switch (this.target.kind) {
      case "ship":
        p = state ? geo.shipPosition(state, now).pos : undefined;
        break;
      case "field":
        p = geo.anchorPosition(`field:${this.target.id}`, now);
        break;
      case "station": {
        const loc = this.stationPlace(state);
        p = loc ? geo.anchorPosition(loc, now) : undefined;
        break;
      }
      case "planet": {
        const id = this.target.id;
        const def = this.opts.system.planets.find((x) => x.id === id);
        p = def && planetPosition(def, now);
        break;
      }
      case "access":
        p = this.opts.system.accessPoint;
        break;
    }
    if (!p) return;
    const len = Math.hypot(p.x, p.y) || 1;
    this.sunDistance = len;
    // Slightly above the orbital plane, so the star is not hidden behind the scene.
    this.sunDir.set(-p.x / len, 0.18, -p.y / len).normalize();
    this.sunPos.copy(this.sunDir).multiplyScalar(1500);
    // Everything at this place moves around the star together: on screen the star wanders, the place stays.
    this.sunLight?.position.copy(this.sunDir).multiplyScalar(100);
    for (const s of this.sunSprites) s.position.copy(this.sunPos);
  }

  /** Start the camera so that the star is in the picture, a little to the side of the object. */
  private faceSun(): void {
    const away = Math.atan2(-this.sunDir.z, -this.sunDir.x);
    this.orbit.az = away + 0.38;
    // Stations are seen a little from above, so their layout reads; everything else from the orbital plane.
    this.orbit.el = this.target.kind === "station" ? 0.28 : Math.min(this.orbit.el, 0.06);
    // In the ship's own view it shows its flank, nose a little towards the camera.
    if (this.target.kind === "ship" && this.ship) {
      // Seen from the front quarter, so the solar wings stretch out to both sides like on the ISS.
      const phi = this.orbit.az + 0.55;
      this.ship.root.rotation.y = -phi;
      this.droneHome.copy(this.shipHangar());
    }
  }

  private buildCommon(): void {
    // Star background on a far sphere.
    const rng = createRng(this.opts.system.seed ^ 0x3d3d);
    const pts: number[] = [];
    const colors: number[] = [];
    for (let i = 0; i < this.q.stars; i++) {
      const u = rng() * 2 - 1;
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u) * 1800;
      pts.push(Math.cos(a) * r, u * 1800, Math.sin(a) * r);
      const c = new Color().setHSL(0.6 - rng() * 0.5, 0.3, 0.6 + rng() * 0.4);
      colors.push(c.r, c.g, c.b);
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(pts, 3));
    geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
    this.scene.add(new Points(geo, new PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true })));

    // The star as a distant glow and the main light.
    const { star } = this.opts.system;
    // The same star as on the map, in the direction where it really is; closer means bigger and brighter.
    const sunDir = this.sunDir;
    const near = Math.min(2, Math.max(0.5, 420 / this.sunDistance));
    const sun = new DirectionalLight(new Color(star.color), 2.4 + near * 0.6);
    sun.position.copy(sunDir.clone().multiplyScalar(100));
    this.sunLight = sun;
    // Little fill light: the lit side must clearly face the visible star.
    this.scene.add(sun, new AmbientLight(0x8090c0, 0.32), new HemisphereLight(0xbfd0ff, 0x201810, 0.3));
    const glow = glowSprite(star.glow, 300 * near, 0.95);
    glow.position.copy(sunDir.clone().multiplyScalar(1500));
    const core = glowSprite(star.color, 110 * near, 1);
    core.position.copy(glow.position);
    const white = glowSprite(0xffffff, 40 * near, 1);
    white.position.copy(glow.position);
    this.scene.add(glow, core, white);
    this.sunSprites = [glow, core, white];
    // Drones unload on the sunward side of a field, where the ship parks (as on the map).
    this.droneHome.copy(sunDir.clone().setY(0).normalize().multiplyScalar(42).add(new Vector3(0, 4, 0)));
  }

  private addShip(at: Vector3, scale: number, rotY: number): void {
    const ship = buildAurexShip();
    ship.root.position.copy(at);
    ship.root.scale.setScalar(scale);
    ship.root.rotation.y = rotY;
    this.scene.add(ship.root);
    // Solar panels on their arms, as many and as big as the ship really has.
    ship.solar = new SolarArms(ship.mounts, this.shipPanels(this.opts.getState()));
    ship.root.add(ship.solar.group);
    this.solarKey = this.panelKey(this.opts.getState());
    this.ship = ship;
  }

  private solarKey = "";
  /** Space stations in the scene with their solar arms (rebuilt when their panels change). */
  private stationViews: { id: string; arms: SolarArms; key: string; crates?: CrateView[] }[] = [];

  private shipPanels(state: GameState | null, base = "ship"): { slot: number; level: number }[] {
    if (!state) return [];
    return Object.entries(state.bays).flatMap(([k, b]) => (k.startsWith(`${base}:solar:`) ? [{ slot: Number(k.split(":")[2]), level: b.level }] : []));
  }

  private panelKey(state: GameState | null, base = "ship"): string {
    return this.shipPanels(state, base).map((p) => `${p.slot}:${p.level}`).join(",");
  }

  /** Where the shown station stands ("field:x"/"planet:y"): a space station by id, or the trade station. */
  private stationPlace(state: GameState | null): string | null {
    if (!state || this.target.kind !== "station") return null;
    const id = this.target.id;
    return id === "trade" ? state.trade.at : (stationById(state, id)?.at ?? null);
  }

  /** A space station: hub, one habitat ring, its containers hanging below, solar arms turning to the star. */
  private addSpaceStation(state: GameState, id: string, at: Vector3, scale: number): NexusModel {
    const st = stationById(state, id)!;
    const model = buildSpaceStation({ containers: st.containers.map((c) => c.kind) });
    model.root.position.copy(at);
    model.root.scale.setScalar(scale);
    this.scene.add(model.root);
    model.rings.forEach((r, i) => this.spin.push({ obj: r, speed: (i % 2 ? -1 : 1) * 0.05, axis: "y" }));
    const arms = new SolarArms(model.mounts, this.shipPanels(state, id));
    arms.group.position.copy(model.solarAnchor);
    model.root.add(arms.group);
    this.stationViews.push({ id, arms, key: this.panelKey(state, id), crates: model.crates });
    this.updateCrates(state);
    return model;
  }

  /** Container cages show how full each container is. */
  private updateCrates(state: GameState | null): void {
    if (!state) return;
    const stacks = storageStacks(this.opts.rules);
    for (const v of this.stationViews) {
      if (!v.crates) continue;
      const st = stationById(state, v.id);
      st?.containers.forEach((c, i) => {
        const view = v.crates![i];
        if (!view) return;
        const room = c.slots.length * stacks[c.kind];
        const used = c.slots.reduce((a, x) => a + (x?.amount ?? 0), 0);
        setCrateFill(view, room > 0 ? used / room : 0);
      });
    }
  }

  /** Docking port of a station model in scene coordinates. */
  private portOf(model: NexusModel): Vector3 {
    model.root.updateMatrixWorld();
    return new Vector3(model.port.x, model.port.y, model.port.z).applyMatrix4(model.root.matrixWorld);
  }

  /** Hangar door of the ship in scene coordinates (drones leave and return there). */
  private shipHangar(): Vector3 {
    if (!this.ship) return this.droneHome.clone();
    this.ship.root.updateMatrixWorld();
    return this.ship.hangar.clone().applyMatrix4(this.ship.root.matrixWorld);
  }

  private buildTarget(): void {
    const state = this.opts.getState();
    switch (this.target.kind) {
      case "ship": {
        this.addShip(new Vector3(), 1.4, 0.4);
        this.orbit = { az: 2.2, el: 0.35, dist: 46, min: 10, max: 120 };
        const docked = state && !state.ship.travel ? stationAt(state, state.ship.at) : undefined;
        if (state && docked) {
          // Docked: the station stands behind the ship, its arm reaching towards it.
          const back = this.sunDir.clone().setY(0).normalize().multiplyScalar(-1).applyAxisAngle(new Vector3(0, 1, 0), 1.1);
          const model = this.addSpaceStation(state, docked.id, back.multiplyScalar(48).add(new Vector3(0, 6, 0)), 0.8);
          model.root.lookAt(new Vector3(0, model.root.position.y, 0));
          model.root.rotateY(-Math.PI / 2);
          this.orbit.max = 160;
          this.orbit.dist = 70;
        }
        // The same scene as the map: what the ship is parked at is here too, on the side away from the star.
        const away = this.sunDir.clone().setY(0).normalize().negate();
        const at = state?.ship.at ?? "";
        this.droneHome.copy(this.shipHangar());
        if (at.startsWith("field:")) {
          this.addAsteroids(at.slice(6), away.clone().multiplyScalar(42), new Vector3());
          this.orbit.max = 120;
          this.orbit.dist = 46;
        } else if (at.startsWith("planet:")) {
          const def = this.opts.system.planets.find((x) => x.id === at.slice(7));
          if (def) this.addPlanet(def, away.clone().multiplyScalar(62).add(new Vector3(0, -6, 0)), 22);
          this.orbit.max = 120;
        } else if (at === "access:aurex") {
          const gate = buildAccessGate();
          gate.root.position.copy(away.clone().multiplyScalar(40));
          gate.root.lookAt(new Vector3());
          this.scene.add(gate.root);
          this.gateField = gate.field;
        }
        // Drones fly to the rocks they work on; away from a field they leave towards it.
        if (this.rocks.length === 0) this.rocks = [away.clone().multiplyScalar(120).add(new Vector3(0, -5, 30))];
        break;
      }
      case "field": {
        this.addAsteroids((this.target as { id: string }).id, new Vector3());
        const fieldId = (this.target as { id: string }).id;
        if (state?.ship.at === `field:${fieldId}`) {
          this.addShip(this.droneHome.clone(), 1, Math.atan2(this.sunDir.x, this.sunDir.z));
          this.droneHome.copy(this.shipHangar());
        }
        const fieldStation = state ? stationAt(state, `field:${fieldId}`) : undefined;
        if (state && fieldStation) {
          // The space station of this field: drones bring the ore to its containers while the ship is away.
          const side = new Vector3(this.sunDir.z, 0, -this.sunDir.x).normalize();
          const model = this.addSpaceStation(state, fieldStation.id, side.multiplyScalar(58).add(new Vector3(0, 10, 0)), 0.5);
          if (state.ship.at !== `field:${fieldId}`) this.droneHome.copy(this.portOf(model));
        } else if (state?.storages[fieldId]) {
          // Storage station: navy crates on a gold frame, where the drones unload.
          const depot = new Group();
          const frame = new Mesh(new BoxGeometry(6, 0.3, 6), new MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.8, roughness: 0.3 }));
          depot.add(frame);
          for (let i = 0; i < 4; i++) {
            const crate = new Mesh(new BoxGeometry(2.2, 2.2, 2.2), new MeshStandardMaterial({ color: 0x15203a, metalness: 0.4, roughness: 0.5 }));
            crate.position.set((i % 2) * 2.6 - 1.3, 1.3, Math.floor(i / 2) * 2.6 - 1.3);
            depot.add(crate);
          }
          depot.position.copy(this.droneHome).add(new Vector3(this.sunDir.z * 10, 0, -this.sunDir.x * 10));
          this.scene.add(depot);
        }
        this.orbit = fieldStation ? { az: 0.6, el: 0.4, dist: 80, min: 12, max: 130 } : { az: 0.6, el: 0.4, dist: 40, min: 12, max: 80 };
        break;
      }
      case "station": {
        const id = (this.target as { id: string }).id;
        const place = this.stationPlace(state);
        const away = this.sunDir.clone().setY(0).normalize().negate();
        if (state && id !== "trade" && stationById(state, id)) {
          const model = this.addSpaceStation(state, id, new Vector3(), 1);
          // Turned like the ship in its own view: seen from the front quarter, the truss and wings across the picture.
          const turn = -(Math.atan2(-this.sunDir.z, -this.sunDir.x) + 0.38 + 0.55);
          model.root.rotation.y = turn;
          const port = this.portOf(model);
          if (!state.ship.travel && state.ship.at === place) this.addShip(port.clone().add(new Vector3(4, -1.6, 0).applyAxisAngle(new Vector3(0, 1, 0), turn)), 1, Math.PI / 2 + turn);
          // Its field or planet beside it; the station's drones fly there from the docking port.
          this.droneHome.copy(port);
          // Beside the station, across the line of sight to the star: the camera looks from the dark side.
          const beside = new Vector3(this.sunDir.z, 0, -this.sunDir.x).normalize();
          if (place?.startsWith("field:")) this.addAsteroids(place.slice(6), beside.clone().multiplyScalar(95), new Vector3(), 50);
          else if (place?.startsWith("planet:")) {
            const def = this.opts.system.planets.find((x) => x.id === place.slice(7));
            if (def) this.addPlanet(def, away.clone().multiplyScalar(90).add(new Vector3(0, -8, 0)), 30);
          }
          if (this.rocks.length === 0) this.rocks = [away.clone().multiplyScalar(120)];
          this.orbit = { az: 0.9, el: 0.3, dist: 62, min: 20, max: 160 };
          this.focus.set(0, -1, 0);
          break;
        }
        // The trade station: visitor ships come in and leave again.
        const station = buildTradeHub();
        this.scene.add(station);
        // Two full wings, aimed at the star like on every ship and station (the hub turns, the wings do not).
        const tradeArms = new SolarArms(TRADE_HUB_SOLAR.mounts, [{ slot: 0, level: 4 }, { slot: 1, level: 4 }]);
        tradeArms.group.position.copy(TRADE_HUB_SOLAR.anchor);
        station.add(tradeArms.group);
        this.stationViews.push({ id: "trade", arms: tradeArms, key: "fixed" });
        this.spin.push({ obj: station, speed: 0.03, axis: "y" });
        if (state && !state.ship.travel && state.ship.at === place) this.addShip(this.droneHome.clone().multiplyScalar(0.3), 1, 0.6);
        const vph = state ? visitorsPerSecond(state, this.opts.rules) * 3600 : 0;
        const firstPort = (station.userData.ports as Vector3[] | undefined)?.[0] ?? new Vector3();
        this.shuttleRoute = [new Vector3(140, 20, -90), firstPort.clone()];
        const n = Math.min(4, Math.max(1, vph > 0 ? Math.round(vph / 4) : state ? tradeLevel(state) : 1));
        for (let i = 0; i < n; i++) {
          const v = new Group();
          v.add(new Mesh(new BoxGeometry(1.4, 0.6, 0.7), new MeshStandardMaterial({ color: i % 4 === 3 ? 0x8a2a22 : 0xece8df, metalness: 0.4, roughness: 0.4 })));
          const l = glowSprite(i % 4 === 3 ? 0xff6a4a : 0x7fc4ff, 0.8, 0.9);
          l.position.x = -0.6;
          v.add(l);
          this.scene.add(v);
          this.shuttles.push(v);
        }
        if (place?.startsWith("field:")) this.addAsteroids(place.slice(6), away.clone().multiplyScalar(60), new Vector3());
        this.orbit = { az: 0.7, el: 0.35, dist: 70, min: 20, max: 160 };
        break;
      }
      case "planet": {
        const def = this.opts.system.planets.find((p) => p.id === (this.target as { id: string }).id);
        if (!def) break;
        this.addPlanet(def, new Vector3(), 14);
        if (state?.ship.at === `planet:${def.id}`) this.addShip(this.sunDir.clone().setY(0).normalize().multiplyScalar(24), 0.6, Math.atan2(this.sunDir.x, this.sunDir.z));
        this.orbit = { az: 0.4, el: 0.2, dist: 48, min: 22, max: 110 };
        break;
      }
      case "access": {
        const gate = buildAccessGate();
        this.scene.add(gate.root);
        this.gateField = gate.field;
        this.spin.push({ obj: gate.root, speed: 0.04, axis: "z" });
        const probe = new Mesh(new SphereGeometry(0.35, 12, 8), new MeshBasicMaterial({ color: 0xffffff }));
        probe.add(glowSprite(0xf0d58a, 2, 0.9));
        probe.visible = false;
        this.scene.add(probe);
        this.probe = probe;
        this.orbit = { az: 0.5, el: 0.2, dist: 22, min: 10, max: 50 };
        break;
      }
    }
  }

  /** Rocks of an asteroid field around a centre; the bigger ones near it are where drones mine. */
  private addAsteroids(fieldId: string, center: Vector3, keepClear?: Vector3, clearRadius = 26): void {
    const rng = createRng(this.opts.system.seed ^ hash(fieldId));
    for (let i = 0; i < 70; i++) {
      const a = rng() * Math.PI * 2;
      const d = 4 + Math.sqrt(rng()) * 40;
      const size = rng() < 0.08 ? 2.5 + rng() * 3 : 0.4 + rng() * 1.4;
      // Big rocks get the full detail, small ones less: they are tiny on screen anyway.
      const detail = size > 2 ? this.q.asteroidDetail : Math.max(2, this.q.asteroidDetail - 2);
      const m = new Mesh(asteroidGeometry(i + 1, size, detail), new MeshStandardMaterial({ color: new Color().setHSL(0.07, 0.12, 0.42 + rng() * 0.15), roughness: 0.92, metalness: 0.05, vertexColors: true }));
      m.position.set(center.x + Math.cos(a) * d, center.y + (rng() - 0.5) * 8, center.z + Math.sin(a) * d);
      m.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      // No rock inside the ship or right in front of the camera.
      if (keepClear && m.position.distanceTo(keepClear) < clearRadius + size) {
        m.geometry.dispose();
        (m.material as MeshStandardMaterial).dispose();
        continue;
      }
      this.scene.add(m);
      this.spin.push({ obj: m, speed: (rng() - 0.5) * 0.15, axis: "y" });
      if (size > 0.9 && d < 30) this.rocks.push(m.position.clone().add(new Vector3(0, size + 0.4, 0)));
    }
    const dustCloud = dust(rng, 1500, 60);
    dustCloud.position.copy(center);
    this.scene.add(dustCloud);
  }

  /** A planet with atmosphere, colony lights, trade post and moons. */
  private addPlanet(def: SystemDef["planets"][number], center: Vector3, R: number): void {
    const state = this.opts.getState();
    const root = new Group();
    root.position.copy(center);
    this.scene.add(root);
    const material = new MeshStandardMaterial({ map: planetTexture(def.kind, def.color, this.opts.system.seed + def.orbitRadius), roughness: 0.85, metalness: 0 });
    const planet = new Mesh(new SphereGeometry(R, this.q.sphereSegments, this.q.sphereSegments / 2), material);
    if (this.q.globe > 0) void this.detailGlobe(material, def);
    root.add(planet);
    this.spin.push({ obj: planet, speed: 0.02, axis: "y" });
    root.add(atmosphere(R, def.kind === "lava" ? 0xff7a3a : def.kind === "gas" ? def.color : def.kind === "ice" ? 0xcfe6ff : 0x6fb0ff));
    const colony = state?.planets[def.id];
    if (colony && colony.outpost > 0) planet.add(cityLights(R, colony.outpost, def.orbitRadius));
    const k = R / 14;
    if (colony?.tradePost) {
      const post = buildTradeHub();
      post.scale.setScalar(0.18 * k);
      const holder = new Group();
      post.position.set(R + 6 * k, 1, 0);
      holder.add(post);
      root.add(holder);
      this.spin.push({ obj: holder, speed: 0.12, axis: "y" });
    }
    for (let m = 0; m < def.moons; m++) {
      const holder = new Group();
      const moon = new Mesh(new SphereGeometry((1 + m * 0.4) * k, 24, 12), new MeshStandardMaterial({ color: 0x9a978f, roughness: 1 }));
      moon.position.set(R + (9 + m * 5) * k, (m - 1) * 1.5, 0);
      holder.add(moon);
      holder.rotation.y = m * 2;
      root.add(holder);
      this.spin.push({ obj: holder, speed: 0.06 / (m + 1), axis: "y" });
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

  private lastFrame = Date.now();

  private frame(now: number): void {
    const t = now / 1000;
    const state = this.opts.getState();
    // The place keeps orbiting while the view is open: once a second the star moves on.
    if (now - this.lastSun > 1000) {
      this.lastSun = now;
      this.placeSun();
      this.updateCrates(state);
    }
    for (const s of this.spin) s.obj.rotation[s.axis] = t * s.speed + (s.obj.userData.base ?? (s.obj.userData.base = s.obj.rotation[s.axis]));
    if (this.ship) {
      this.ship.ring.rotation.y = t * 0.15;
      // Panels always face the star; arms come in while the ship travels.
      if (state && this.panelKey(state) !== this.solarKey) {
        this.solarKey = this.panelKey(state);
        this.ship.solar?.set(this.shipPanels(state));
      }
      this.ship.root.updateMatrixWorld();
      this.ship.solar?.update(Math.min(0.1, (now - this.lastFrame) / 1000), this.sunPos, !state?.ship.travel);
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
      v.arms.update(Math.min(0.1, (now - this.lastFrame) / 1000), this.sunPos, true);
    }
    this.lastFrame = now;
    this.updateDrones(state, t);
    this.updateShuttles(t);
    if (this.gateField) (this.gateField.material as MeshBasicMaterial).opacity = 0.14 + Math.sin(t * 2) * 0.06;
    if (this.probe && state) this.updateProbe(state, now);

    const { az, el, dist } = this.orbit;
    this.camera.position.set(this.focus.x + Math.cos(el) * Math.cos(az) * dist, this.focus.y + Math.sin(el) * dist, this.focus.z + Math.cos(el) * Math.sin(az) * dist);
    this.camera.lookAt(this.focus);
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  private updateDrones(state: GameState | null, t: number): void {
    if (!state || this.rocks.length === 0) return;
    // Only drones that really work here: deployed to this field, or (ship view) the ship's deployed hangars.
    let light = 0;
    let heavy = 0;
    for (const [key, bay] of Object.entries(state.bays)) {
      if (!bay.target || !isHangar(this.opts.rules, key, bay)) continue;
      const tid = (this.target as { id?: string }).id;
      const base = parseBayKey(key)?.base;
      const here =
        this.target.kind === "field"
          ? bay.target === `field:${tid}`
          : this.target.kind === "ship"
            ? base === "ship"
            : this.target.kind === "station" && base === tid;
      if (!here) continue;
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
        d.obj.position.y += Math.sin(k * Math.PI) * 3;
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
        d.obj.position.y += Math.sin(k * Math.PI) * 3;
        d.obj.lookAt(home);
        d.drilling = false;
        d.ore = true;
      }
      // Inside the ship's hangar the drone is hidden.
      const visible = !(this.target.kind === "ship" && d.obj.position.distanceTo(home) < 1.5);
      this.swarm?.set(i, d.obj.position, d.obj.position.clone().add(d.obj.getWorldDirection(this.dir)), d.obj.scale.x, d.drilling ? t * 14 + d.offset * 7 : d.offset * 7, d.ore, visible);
    });
    this.swarm?.commit();
  }
  private dir = new Vector3();

  private setDrones(total: number, heavy: number): void {
    // All miners are one instanced swarm: a few draw calls, however many there are.
    if (this.swarm) {
      this.scene.remove(this.swarm.group);
      this.swarm.dispose();
    }
    this.minerMats ??= minerMaterials();
    this.swarm = new MinerSwarm(total, this.minerMats);
    this.scene.add(this.swarm.group);
    this.drones = [];
    const rng = createRng(total * 31 + heavy);
    const size = this.target.kind === "ship" ? 0.55 : 0.7;
    for (let i = 0; i < total; i++) {
      const obj = new Object3D();
      // Heavy drones are the same miner, a size bigger.
      obj.scale.setScalar(i < heavy ? size * 1.4 : size);
      const rock = this.rocks[Math.floor(rng() * this.rocks.length)]!.clone();
      if (this.target.kind === "ship") rock.add(new Vector3((rng() - 0.5) * 30, (rng() - 0.5) * 10, (rng() - 0.5) * 30));
      this.drones.push({ obj, ore: false, drilling: false, rock, offset: i / Math.max(1, total) });
    }
  }

  private updateShuttles(t: number): void {
    if (!this.shuttleRoute) return;
    const [a, b] = this.shuttleRoute;
    this.shuttles.forEach((s, i) => {
      const p = (t / 30 + i / this.shuttles.length) % 1;
      const k = smooth(p < 0.5 ? p * 2 : (1 - p) * 2);
      s.position.lerpVectors(a, b, k);
      s.position.y += Math.sin(k * Math.PI) * 4 + i;
      s.lookAt(p < 0.5 ? b : a);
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
    const far = new Vector3(-90, -10, 60);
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
      o.dist = Math.max(o.min, Math.min(o.max, o.dist * Math.exp(e.deltaY * 0.0012)));
    };
    const resize = () => this.resize();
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
