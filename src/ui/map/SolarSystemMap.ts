import { Application, Container, Graphics, Sprite, Text, Texture, type FederatedPointerEvent } from "pixi.js";
import type { TextureQuality } from "../../core";
import { QUALITY, pixelsToCanvas, planetSpec, surfaceDisc } from "../gfx/surfaceClient";
import { SystemGeometry } from "../../core";
import { GATE_GOODS, beltRotation, createRng, gateProgress, gateUnlocked, deliveryOf, isHangar, storageFull, stationStacks, tradeLevel, visitorsPerSecond, parseLocation, planetPosition, probeProgress, type FieldDef, type GameState, type PlanetDef, type StructureDef, type SystemDef } from "../../core";
import { t } from "../../content/i18n";
import { rules } from "../../content/rules";
import { hex, radialTexture, shade } from "./textures";

/** Length of the short effects (M13). */
const FX_MS = 2500;

export type CloseTarget =
  | { kind: "ship" }
  | { kind: "field"; id: string }
  | { kind: "station"; id: string }
  | { kind: "planet"; id: string }
  | { kind: "access" };

export interface MapCallbacks {
  onSelect: (planetId: string | null) => void;
  /** Zooming in past the closest 2D zoom over an object opens the 3D close-up. */
  onCloseUp?: (target: CloseTarget) => void;
}

/** Extra wheel travel past the closest zoom before the close-up opens (avoids accidental switches). */
const CLOSE_UP_WHEEL = 240;

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 3;
/** The map is calm: at most 15 fps, 5 fps while the window has no focus, paused while hidden or minimized. */
const FPS_BACKGROUND = 5;
export type WindowMode = "focused" | "background" | "hidden";

/** Drones drawn on the map (more are simulated, but the map stays calm). */
const MAX_VISIBLE_DRONES = 24;
/** Seconds for one trip ship -> field -> ship. */
const DRONE_TRIP_S = 24;

interface FieldView {
  def: FieldDef;
  root: Container;
  ring: Graphics;
  label: Text;
}

interface PlanetView {
  def: PlanetDef;
  root: Container;
  colony: Container;
  colonyKey: string;
  shadow: Sprite;
  label: Text;
  moons: { g: Graphics; distance: number; speed: number; phase: number }[];
  /** Detailed surface for texture quality medium/high, drawn over the simple one. */
  detail: Sprite;
}

/**
 * Renders the solar system with PixiJS. Reads the system definition (pure data from the core)
 * and never changes game state; interaction is reported through callbacks.
 */
export class SolarSystemMap {
  private app = new Application();
  private world = new Container();
  private starLayers: { c: Container; depth: number }[] = [];
  private belt = new Container();
  private planets: PlanetView[] = [];
  private fieldViews: FieldView[] = [];
  private fieldKey = "";
  private selectionKey = "";
  private drones = new Container();
  private stations = new Container();
  private shuttles = new Container();
  private accessPoint = new Container();
  private gateRing = new Graphics();
  private gateKey = "";
  private accessLabel: Text | null = null;
  private probe = new Graphics();
  private probeRoute = new Graphics();
  /** Short effects after a player action (M13): probe launch, expedition departure. Null keys: not seen yet. */
  private fx = new Graphics();
  private fxSeen: { probe: number | null; expedition: number | null } | null = null;
  private fxRuns: { kind: "probe" | "expedition"; start: number }[] = [];
  private stationKey = "";
  private mode: WindowMode = "focused";
  private maxFps = 15;
  private throttle = true;
  private selection = new Graphics();
  private selectedId: string | null = null;
  private cam = { x: 0, y: 0, zoom: 0.8 };
  private drag: { x: number; y: number; camX: number; camY: number; moved: boolean } | null = null;
  private disposed = false;
  private suspended = false;
  private geo: SystemGeometry;
  private ship = new Container();
  private storageMarks = new Container();
  private storageKey = "";
  private quality: TextureQuality = "low";
  private qualityGen = 0;
  private pendingQuality: TextureQuality | null = null;
  private wheelPastMax = 0;
  private follow: { id: string; last: { x: number; y: number } | null } | null = null;
  private cleanups: (() => void)[] = [];

  constructor(
    private system: SystemDef,
    private fields: readonly FieldDef[],
    structures: readonly StructureDef[],
    private getState: () => GameState | null,
    private callbacks: MapCallbacks,
  ) {
    this.geo = new SystemGeometry(system, fields, structures);
  }

  async mount(host: HTMLElement): Promise<void> {
    await this.app.init({ resizeTo: host, background: 0x04060b, antialias: false, autoDensity: true, resolution: Math.min(window.devicePixelRatio, 1.5), powerPreference: "low-power" });
    if (this.disposed) {
      this.app.destroy(true);
      return;
    }
    host.appendChild(this.app.canvas);
    if (import.meta.env.DEV) (globalThis as { __PIXI_APP__?: Application }).__PIXI_APP__ = this.app;
    this.app.ticker.maxFPS = this.maxFps;

    this.buildStars();
    this.app.stage.addChild(this.world);
    this.buildOrbits();
    this.buildBelt();
    this.buildStar();
    this.buildPlanets();
    if (this.pendingQuality) this.setQuality(this.pendingQuality);
    this.buildFields();
    this.world.addChild(this.drones);
    this.world.addChild(this.stations, this.shuttles);
    this.buildAccessPoint();
    this.buildShip();
    this.world.addChild(this.selection);

    // Start with the inner system and the belt in view, slightly towards the ship.
    const { width, height } = this.app.screen;
    this.cam.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.min(width, height) / (2.15 * this.system.belt.outer)));
    const startAt = this.geo.nexusPosition(Date.now());
    this.cam.x = startAt.x * 0.25;
    this.cam.y = startAt.y * 0.25;
    const st = this.getState();
    if (st && st.ship.at === "access:aurex" && st.fields.scouted.length === 0) {
      // Fresh arrival at the system edge: frame the ship, the first fields and the star.
      const pts = [this.geo.shipPosition(st, Date.now()).pos, { x: 0, y: 0 }, ...this.fields.filter((f) => (f.radial ?? 0) < 0).map((f) => this.geo.fieldPosition(f, Date.now()))];
      const minX = Math.min(...pts.map((q) => q.x)), maxX = Math.max(...pts.map((q) => q.x));
      const minY = Math.min(...pts.map((q) => q.y)), maxY = Math.max(...pts.map((q) => q.y));
      this.cam.x = (minX + maxX) / 2;
      this.cam.y = (minY + maxY) / 2;
      this.cam.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.min(width / ((maxX - minX) * 1.3 + 200), height / ((maxY - minY) * 1.3 + 200))));
    }
    // Decoration must not swallow clicks meant for fields and planets below it
    // (the stage is interactive, so passive children would still be hit-tested).
    for (const layer of [this.drones, this.shuttles, this.probe, this.probeRoute, this.storageMarks, this.selection, this.belt]) layer.eventMode = "none";
    // A click on the ship opens its window; the camera follows it.
    this.ship.eventMode = "static";
    this.ship.cursor = "pointer";
    this.ship.hitArea = { contains: (x: number, y: number) => x * x + y * y <= 16 * 16 };
    this.ship.on("pointertap", (e: FederatedPointerEvent) => {
      e.stopPropagation();
      if (!this.drag?.moved) {
        this.followObject("ship");
        this.callbacks.onSelect("ship");
      }
    });
    this.setupInput();
    this.setupThrottling();
    this.app.ticker.add(() => this.frame());
    this.frame();
  }

  select(planetId: string | null): void {
    this.selectedId = planetId;
    this.followObject(planetId);
  }

  /** The camera keeps a selected object where it is on screen while it moves along its orbit. */
  followObject(id: string | null): void {
    if (id === (this.follow?.id ?? null)) return;
    this.follow = id ? { id, last: null } : null;
  }

  private updateFollow(now: number): void {
    if (!this.follow) return;
    const p = this.geo.objectPosition(this.follow.id, this.getState(), now);
    if (!p) return;
    const last = this.follow.last;
    // While the player drags, the drag owns the camera.
    if (last && !this.drag) {
      this.cam.x += p.x - last.x;
      this.cam.y += p.y - last.y;
    }
    this.follow.last = p;
  }

  /** Frame rate from the settings (15-120). */
  setFps(maxFps: number, throttleBackground: boolean): void {
    this.maxFps = maxFps;
    this.throttle = throttleBackground;
    this.applyMode();
  }

  /** Window state from the shell: the map pauses completely while hidden or minimized. */
  setMode(mode: WindowMode): void {
    this.mode = mode;
    this.applyMode();
  }

  /** Planet surfaces in the chosen detail; built in a worker and swapped in when ready. */
  setQuality(quality: TextureQuality): void {
    if (this.planets.length === 0) {
      this.pendingQuality = quality;
      return;
    }
    if (quality === this.quality) return;
    this.quality = quality;
    const q = QUALITY[quality];
    const generation = ++this.qualityGen;
    for (const p of this.planets) {
      if (q.disc === 0) {
        this.clearDetail(p);
        continue;
      }
      void surfaceDisc(planetSpec(this.system.seed, p.def, q.octaves), q.disc).then((px) => {
        if (this.disposed || generation !== this.qualityGen) return;
        this.clearDetail(p);
        p.detail.texture = Texture.from(pixelsToCanvas(px, q.disc, q.disc));
        p.detail.width = p.detail.height = p.def.radius * 2;
        p.detail.visible = true;
      });
    }
  }

  private clearDetail(p: PlanetView): void {
    if (p.detail.texture !== Texture.EMPTY) p.detail.texture.destroy(true);
    p.detail.texture = Texture.EMPTY;
    p.detail.visible = false;
  }

  /** Stops rendering while the 3D close-up covers the map. */
  setSuspended(suspended: boolean): void {
    this.suspended = suspended;
    this.wheelPastMax = 0;
    this.applyMode();
  }

  private applyMode(): void {
    if (!this.app.renderer) return;
    const hidden = this.mode === "hidden" || document.hidden || this.suspended;
    if (hidden) {
      this.app.ticker.stop();
      return;
    }
    const background = this.mode !== "focused" || !document.hasFocus();
    this.app.ticker.maxFPS = background && this.throttle ? Math.min(FPS_BACKGROUND, this.maxFps) : this.maxFps;
    if (!this.app.ticker.started) this.app.ticker.start();
  }

  destroy(): void {
    this.disposed = true;
    for (const c of this.cleanups) c();
    if (this.app.renderer) this.app.destroy(true, { children: true, texture: true });
  }

  // ---------- building ----------

  private buildStars(): void {
    const rng = createRng(this.system.seed ^ 0x5a5a5a5a);
    const layers = [
      { count: 900, depth: 0.05, size: [0.4, 1.0], alpha: [0.25, 0.6] },
      { count: 350, depth: 0.12, size: [0.6, 1.4], alpha: [0.35, 0.8] },
      { count: 120, depth: 0.22, size: [0.9, 1.8], alpha: [0.5, 0.95] },
    ];
    const tints = [0xffffff, 0xdfe8ff, 0xfff2dc, 0xcfdcff];
    // A faint nebula band for depth.
    const nebula = new Sprite(radialTexture(256, [[0, "rgba(70,90,160,0.18)"], [0.6, "rgba(40,50,110,0.06)"], [1, "rgba(0,0,0,0)"]]));
    nebula.anchor.set(0.5);
    nebula.scale.set(14, 6);
    nebula.rotation = rng() * Math.PI;
    const nebulaLayer = new Container();
    nebulaLayer.addChild(nebula);
    this.app.stage.addChild(nebulaLayer);
    this.starLayers.push({ c: nebulaLayer, depth: 0.03 });

    for (const l of layers) {
      const c = new Container();
      const g = new Graphics();
      for (let i = 0; i < l.count; i++) {
        const x = (rng() - 0.5) * 5000;
        const y = (rng() - 0.5) * 5000;
        const r = l.size[0]! + rng() * (l.size[1]! - l.size[0]!);
        g.circle(x, y, r).fill({ color: tints[Math.floor(rng() * tints.length)]!, alpha: l.alpha[0]! + rng() * (l.alpha[1]! - l.alpha[0]!) });
      }
      c.addChild(g);
      this.app.stage.addChild(c);
      this.starLayers.push({ c, depth: l.depth });
    }
  }

  private buildOrbits(): void {
    const g = new Graphics();
    for (const p of this.system.planets) g.circle(0, 0, p.orbitRadius).stroke({ width: 1, color: 0x8aa0c8, alpha: 0.09 });
    const { inner, outer } = this.system.belt;
    g.circle(0, 0, (inner + outer) / 2).stroke({ width: outer - inner, color: 0x9a8f80, alpha: 0.025 });
    this.world.addChild(g);
  }

  private buildBelt(): void {
    const g = new Graphics();
    for (const a of this.system.belt.asteroids) {
      const cx = Math.cos(a.angle) * a.distance;
      const cy = Math.sin(a.angle) * a.distance;
      const pts: number[] = [];
      a.shape.forEach((f, i) => {
        const ang = (i / a.shape.length) * Math.PI * 2;
        pts.push(cx + Math.cos(ang) * a.size * f, cy + Math.sin(ang) * a.size * f);
      });
      g.poly(pts).fill({ color: shade(0x9c9186, a.shade) });
    }
    this.belt.addChild(g);
    this.world.addChild(this.belt);
  }

  private buildStar(): void {
    const { radius, color, glow } = this.system.star;
    const halo = new Sprite(radialTexture(512, [[0, hex(glow)], [0.12, `${hex(glow)}aa`], [0.35, `${hex(glow)}22`], [1, "rgba(0,0,0,0)"]]));
    halo.anchor.set(0.5);
    halo.width = halo.height = radius * 9;
    halo.blendMode = "add";
    const core = new Sprite(radialTexture(256, [[0, "#ffffff"], [0.55, hex(color)], [0.9, hex(glow)], [1, "rgba(0,0,0,0)"]]));
    core.anchor.set(0.5);
    core.width = core.height = radius * 2.2;
    this.world.addChild(halo, core);
  }

  private buildPlanets(): void {
    // Shared shading: lit side in the middle-left, dark rim on the right (rotated away from the star per frame).
    const shadowTex: Texture = radialTexture(256, [[0, "rgba(0,0,0,0)"], [0.45, "rgba(0,0,0,0.15)"], [0.8, "rgba(0,0,0,0.75)"], [1, "rgba(0,0,0,0.85)"]], 0.3, 0.5);
    const rng = createRng(this.system.seed ^ 0x1234567);

    for (const def of this.system.planets) {
      const root = new Container();
      const r = def.radius;

      if (def.hasRings) {
        const back = new Graphics().ellipse(0, 0, r * 2.1, r * 0.55).stroke({ width: r * 0.35, color: shade(def.color, 1.25), alpha: 0.35 });
        back.rotation = -0.35;
        root.addChild(back);
      }

      const body = new Container();
      const base = new Graphics().circle(0, 0, r).fill(def.color);
      body.addChild(base);
      if (def.kind === "gas") {
        const bands = new Graphics();
        for (let i = -4; i <= 4; i++) {
          const y = (i / 4.5) * r;
          bands.rect(-r, y - r * 0.06, r * 2, r * (0.07 + rng() * 0.08)).fill({ color: shade(def.color, rng() < 0.5 ? 0.8 : 1.15), alpha: 0.6 });
        }
        const mask = new Graphics().circle(0, 0, r).fill(0xffffff);
        bands.mask = mask;
        body.addChild(bands, mask);
      } else {
        const spots = new Graphics();
        const spotColor = def.kind === "ocean" ? 0x5f8f5a : def.kind === "ice" ? 0xffffff : def.kind === "lava" ? 0xffa040 : shade(def.color, 0.75);
        for (let i = 0; i < 6; i++) {
          const a = rng() * Math.PI * 2;
          const d = rng() * r * 0.7;
          spots.circle(Math.cos(a) * d, Math.sin(a) * d, r * (0.12 + rng() * 0.22)).fill({ color: spotColor, alpha: def.kind === "lava" ? 0.5 : 0.35 });
        }
        const mask = new Graphics().circle(0, 0, r).fill(0xffffff);
        spots.mask = mask;
        body.addChild(spots, mask);
      }
      const detail = new Sprite(Texture.EMPTY);
      detail.anchor.set(0.5);
      detail.visible = false;
      body.addChild(detail);
      root.addChild(body);

      const shadow = new Sprite(shadowTex);
      shadow.anchor.set(0.5);
      shadow.width = shadow.height = r * 2.02;
      // The gradient texture is square; clip it to the planet disc.
      const shadowMask = new Graphics().circle(0, 0, r).fill(0xffffff);
      shadow.mask = shadowMask;
      root.addChild(shadow, shadowMask);

      if (def.kind === "ocean" || def.kind === "ice") {
        root.addChild(new Graphics().circle(0, 0, r + 1.5).stroke({ width: 2, color: 0x9fd0ff, alpha: 0.25 }));
      }
      if (def.hasRings) {
        const front = new Graphics().arc(0, 0, r * 2.1, 0, Math.PI).stroke({ width: r * 0.35, color: shade(def.color, 1.25), alpha: 0.45 });
        front.scale.y = 0.26;
        front.rotation = -0.35;
        root.addChild(front);
      }

      const moons = Array.from({ length: def.moons }, (_, i) => {
        const g = new Graphics().circle(0, 0, 2 + rng() * 2).fill(0xb8b2a8);
        root.addChild(g);
        return { g, distance: r * (def.hasRings ? 2.6 : 1.8) + i * 9, speed: 0.4 + rng() * 0.8, phase: rng() * Math.PI * 2 };
      });

      const colony = new Container();
      root.addChild(colony);

      const label = new Text({ text: def.name, style: { fill: 0xaab6cc, fontSize: 13, fontFamily: "Segoe UI, system-ui, sans-serif" } });
      label.anchor.set(0.5, 0);
      root.addChild(label);

      root.eventMode = "static";
      root.cursor = "pointer";
      root.hitArea = { contains: (x: number, y: number) => x * x + y * y <= (r + 10) * (r + 10) };
      root.on("pointertap", (e: FederatedPointerEvent) => {
        e.stopPropagation();
        if (!this.drag?.moved) this.callbacks.onSelect(def.id);
      });

      this.world.addChild(root);
      this.planets.push({ def, root, colony, colonyKey: "", shadow, label, moons, detail });
    }
  }

  private fieldPosition(def: FieldDef, now: number): { x: number; y: number } {
    return this.geo.fieldPosition(def, now);
  }

  private buildFields(): void {
    for (const def of this.fields) {
      const root = new Container();
      const ring = new Graphics();
      const label = new Text({ text: "", style: { fill: 0xd9c38a, fontSize: 12, fontFamily: "Segoe UI, system-ui, sans-serif" } });
      label.anchor.set(0.5, 0);
      root.addChild(ring, label);
      root.eventMode = "static";
      root.cursor = "pointer";
      // At least ~24 px on screen, however far out the camera is.
      root.hitArea = { contains: (x: number, y: number) => x * x + y * y <= Math.max(40, 24 / this.cam.zoom) ** 2 };
      root.on("pointertap", (e: FederatedPointerEvent) => {
        e.stopPropagation();
        if (!this.drag?.moved) this.callbacks.onSelect(`field:${def.id}`);
      });
      this.world.addChild(root);
      this.fieldViews.push({ def, root, ring, label });
    }
  }

  private updateFields(state: GameState | null, now: number, z: number): void {
    for (const f of this.fieldViews) {
      const pos = this.fieldPosition(f.def, now);
      f.root.position.set(pos.x, pos.y);
    }
    // Rebuilding geometry is the expensive part: only when something visible changed.
    const working = new Set(Object.values(state?.bays ?? {}).flatMap((b) => (b.target?.startsWith("field:") ? [b.target.slice(6)] : [])));
    const key = `${[...working].join(",")}|${state?.fields.scouted.join(",")}|${state?.fields.scouting?.id}|${z.toFixed(3)}`;
    if (key === this.fieldKey) return;
    this.fieldKey = key;
    for (const f of this.fieldViews) {
      const scouted = state?.fields.scouted.includes(f.def.id) ?? false;
      const active = working.has(f.def.id);
      const scouting = state?.fields.scouting?.id === f.def.id;
      const r = 32;
      f.ring.clear();
      // Dangerous fields: a red outer ring.
      if (f.def.danger) f.ring.circle(0, 0, r + 6).stroke({ width: 1.5 / z, color: 0xd96a5a, alpha: 0.6 });
      if (active) f.ring.circle(0, 0, r).stroke({ width: 2 / z, color: 0xd9c38a, alpha: 0.75 });
      else if (scouted) f.ring.circle(0, 0, r).stroke({ width: 1.5 / z, color: 0x9fb4d8, alpha: 0.5 });
      else {
        // Unknown fields: a dashed outline.
        for (let i = 0; i < 12; i++) {
          const a0 = (i / 12) * Math.PI * 2;
          f.ring.arc(0, 0, r, a0, a0 + Math.PI / 14).stroke({ width: 1.5 / z, color: scouting ? 0x9fb4d8 : 0x6b7488, alpha: 0.6 });
        }
      }
      f.label.text = t(f.def.nameKey);
      f.label.style.fill = active ? 0xd9c38a : scouted ? 0x9fb4d8 : 0x6b7488;
      f.label.scale.set(1 / z);
      f.label.y = r + 4 / z;
      f.label.visible = z > 0.35;
    }
  }

  /** Drones fly between their base (ship or space station) and where they are deployed. */
  private updateDrones(state: GameState | null, now: number, z: number): void {
    for (const d of this.drones.children) d.visible = false;
    if (!state) return;
    const routes: { from: { x: number; y: number }; to: { x: number; y: number }; n: number }[] = [];
    let total = 0;
    for (const [key, bay] of Object.entries(state.bays)) {
      if (!bay.target || !isHangar(rules, key, bay)) continue;
      const dest = deliveryOf(state, key, bay);
      const to = this.targetPosition(bay.target, now);
      if (!dest || !to) continue;
      let from: { x: number; y: number } | undefined;
      if (dest === "hold") from = this.geo.shipPosition(state, now).pos;
      else {
        const st = state.stations.find((x) => x.id === dest.station);
        from = st && this.geo.stationMark(st.at, "station", now);
      }
      if (!from) continue;
      routes.push({ from, to, n: bay.level });
      total += bay.level;
    }
    if (total === 0) return;
    const scale = Math.min(1, MAX_VISIBLE_DRONES / total);
    let i = 0;
    for (const r of routes) {
      const n = Math.max(1, Math.round(r.n * scale));
      const { x: sx, y: sy } = r.from;
      const target = r.to;
      for (let j = 0; j < n && i < MAX_VISIBLE_DRONES; j++, i++) {
        // Triangle wave: out to the target and back, drones evenly spread over the trip.
        const phase = (now / 1000 / DRONE_TRIP_S + j / n) % 1;
        const tt = phase < 0.5 ? phase * 2 : (1 - phase) * 2;
        const ease = tt * tt * (3 - 2 * tt);
        const off = ((j % 5) - 2) * 6;
        const nx = -(target.y - sy);
        const ny = target.x - sx;
        const len = Math.hypot(nx, ny) || 1;
        const bow = Math.sin(tt * Math.PI) * off;
        let dot = this.drones.children[i] as Graphics | undefined;
        if (!dot) {
          dot = new Graphics().circle(0, 0, 2.2).fill(0xffffff);
          this.drones.addChild(dot);
        }
        dot.visible = true;
        dot.position.set(sx + (target.x - sx) * ease + (nx / len) * bow, sy + (target.y - sy) * ease + (ny / len) * bow);
        dot.scale.set(1 / Math.max(z, 0.6));
        // Outbound empty (blue), inbound loaded (amber).
        dot.tint = phase < 0.5 ? 0xbfe3ff : 0xffd9a0;
      }
    }
  }

  private targetPosition(target: string, now: number): { x: number; y: number } | undefined {
    const p = parseLocation(target);
    if (p?.kind === "field") {
      const f = this.fields.find((x) => x.id === p.id);
      return f && this.fieldPosition(f, now);
    }
    if (p?.kind === "planet") {
      const planet = this.system.planets.find((x) => x.id === p.id);
      return planet && planetPosition(planet, now);
    }
    return undefined;
  }

  /** City lights on the planet surface and an orbiting trade post. */
  private updateColony(p: PlanetView, state: GameState | null, now: number): void {
    const c = state?.planets[p.def.id];
    const key = c ? `${c.outpost}|${c.tradePost}` : "";
    if (key !== p.colonyKey) {
      p.colonyKey = key;
      p.colony.removeChildren().forEach((x) => x.destroy());
      if (c && c.outpost > 0) {
        const r = p.def.radius;
        const rng = createRng(this.system.seed ^ p.def.id.length * 7919);
        const lights = new Graphics();
        for (let i = 0; i < 3 + c.outpost * 3; i++) {
          const a = rng() * Math.PI * 2;
          const d = Math.sqrt(rng()) * r * 0.75;
          lights.circle(Math.cos(a) * d, Math.sin(a) * d, Math.max(0.8, r * 0.05)).fill({ color: 0xffd98a, alpha: 0.9 });
        }
        p.colony.addChild(lights);
        if (c.tradePost) {
          const post = new Graphics().poly([0, -4, 4, 0, 0, 4, -4, 0]).fill(0xd9c38a).stroke({ width: 1, color: 0xffffff, alpha: 0.6 });
          post.label = "tradePost";
          p.colony.addChild(post);
        }
      }
    }
    const post = p.colony.getChildByLabel("tradePost");
    if (post) {
      const a = (now / 60_000) * 2 * Math.PI * 1.5;
      const d = p.def.radius + 10;
      post.position.set(Math.cos(a) * d, Math.sin(a) * d * 0.9);
    }
  }

  /** Aurex relay gate at the edge of the system. */
  private buildAccessPoint(): void {
    const { x, y } = this.system.accessPoint;
    this.accessPoint.position.set(x, y);
    const glow = new Sprite(radialTexture(64, [[0, "#c9a24a55"], [1, "rgba(0,0,0,0)"]]));
    glow.anchor.set(0.5);
    glow.width = glow.height = 70;
    glow.blendMode = "add";
    const gate = new Graphics()
      .rect(-12, -12, 24, 24).stroke({ width: 2, color: 0xc9a24a })
      .rect(-7, -7, 14, 14).stroke({ width: 1, color: 0xf0d58a, alpha: 0.7 })
      .rect(-2, -2, 4, 4).fill(0xffffff);
    gate.rotation = Math.PI / 4;
    const label = new Text({ text: t("map.accessPoint"), style: { fill: 0xd9c38a, fontSize: 12, fontFamily: "Segoe UI, system-ui, sans-serif" } });
    label.anchor.set(0.5, 0);
    this.accessLabel = label;
    this.accessPoint.addChild(glow, gate, label, this.gateRing);
    // Clickable: opens the jump gate construction site.
    this.accessPoint.eventMode = "static";
    this.accessPoint.cursor = "pointer";
    this.accessPoint.hitArea = { contains: (px: number, py: number) => px * px + py * py <= 30 * 30 };
    this.accessPoint.on("pointertap", (e: FederatedPointerEvent) => {
      e.stopPropagation();
      if (!this.drag?.moved) this.callbacks.onSelect("access");
    });
    this.world.addChild(this.probeRoute, this.accessPoint, this.probe, this.fx);
    this.fx.eventMode = "none";
    this.probe.circle(0, 0, 3).fill(0xffffff).circle(0, 0, 6).stroke({ width: 1, color: 0xf0d58a, alpha: 0.7 });
    this.probe.visible = false;
  }

  /** The gate ring around the access point: one arc per segment, solid when built, faint for the rest. */
  private updateGateRing(state: GameState | null): void {
    if (!state || !gateUnlocked(state, rules)) {
      if (this.gateKey !== "") this.gateRing.clear();
      this.gateKey = "";
      return;
    }
    const n = rules.gate.length;
    const progress = gateProgress(state, rules);
    const key = `${state.gate.segment}:${Math.floor(progress * 50)}`;
    if (key === this.gateKey) return;
    this.gateKey = key;
    const g = this.gateRing.clear();
    const r = 24;
    const gap = 0.12;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2 - Math.PI / 2 + gap / 2;
      const a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2 - gap / 2;
      g.moveTo(Math.cos(a0) * r, Math.sin(a0) * r).arc(0, 0, r, a0, a1).stroke({ width: 3, color: 0xc9a24a, alpha: i < state.gate.segment ? 0.95 : 0.18 });
    }
    // The arc in work fills up with the deliveries (M13); the finished gate gets a soft inner ring.
    const seg = rules.gate[state.gate.segment];
    if (seg) {
      const share = GATE_GOODS.reduce((a, k) => a + Math.min(1, state.gate.delivered[k] / Math.max(1, seg.need[k])), 0) / GATE_GOODS.length;
      if (share > 0.01) {
        const i = state.gate.segment;
        const a0 = (i / n) * Math.PI * 2 - Math.PI / 2 + gap / 2;
        const a1 = a0 + ((Math.PI * 2) / n - gap) * share;
        g.moveTo(Math.cos(a0) * r, Math.sin(a0) * r).arc(0, 0, r, a0, a1).stroke({ width: 3, color: 0xc9a24a, alpha: 0.6 });
      }
    } else {
      g.circle(0, 0, r - 5).stroke({ width: 2, color: 0x9cc4ff, alpha: 0.45 });
    }
  }

  private updateProbe(state: GameState | null, now: number, z: number): void {
    this.updateGateRing(state);
    if (this.accessLabel) {
      this.accessLabel.scale.set(1 / z);
      this.accessLabel.y = 16 / Math.max(z, 1);
    }
    this.accessPoint.children[1]!.rotation = Math.PI / 4 + (now / 60_000) * 0.5;
    const t01 = state ? probeProgress(state, now) : null;
    // The probe always leaves from the ship and comes back to it.
    const { x: sx, y: sy } = state ? this.geo.shipPosition(state, now).pos : this.system.start;
    const { x: ax, y: ay } = this.system.accessPoint;
    if (t01 === null) {
      if (this.probe.visible) this.probeRoute.clear();
      this.probe.visible = false;
      return;
    }
    this.probeRoute.clear();
    const ease = t01 * t01 * (3 - 2 * t01);
    this.probe.visible = true;
    this.probe.position.set(sx + (ax - sx) * ease, sy + (ay - sy) * ease);
    this.probe.scale.set(1 / Math.max(z, 0.5));
    this.probeRoute.moveTo(sx, sy).lineTo(ax, ay).stroke({ width: 1 / z, color: 0xc9a24a, alpha: 0.25 });
  }

  /**
   * Quiet 2.5 s effects (M13, Julian: dezent und abschaltbar): a soft ring opens at the ship and a short streak
   * leaves it, gold for the probe towards the access point, blue for the expedition ship towards the system edge.
   * Only a change the player made starts one: what the save already holds on load plays nothing.
   */
  private updateFx(state: GameState | null, now: number, z: number): void {
    if (!state) return;
    const probe = state.tech.probe?.departAt ?? null;
    const expedition = state.expedition.mission?.startAt ?? null;
    if (this.fxSeen && state.settings.animations) {
      if (probe !== null && probe !== this.fxSeen.probe) this.fxRuns.push({ kind: "probe", start: now });
      if (expedition !== null && expedition !== this.fxSeen.expedition) this.fxRuns.push({ kind: "expedition", start: now });
    }
    this.fxSeen = { probe, expedition };
    this.fxRuns = this.fxRuns.filter((r) => now - r.start < FX_MS);
    this.fx.clear();
    if (this.fxRuns.length === 0) return;
    const { x: sx, y: sy } = this.geo.shipPosition(state, now).pos;
    for (const r of this.fxRuns) {
      const t = (now - r.start) / FX_MS;
      const fade = 1 - t;
      const color = r.kind === "probe" ? 0xf0d58a : 0x9cc4ff;
      this.fx.circle(sx, sy, (10 + 40 * Math.sqrt(t)) / z).stroke({ width: 1.5 / z, color, alpha: 0.5 * fade });
      let dx: number, dy: number;
      if (r.kind === "probe") {
        dx = this.system.accessPoint.x - sx;
        dy = this.system.accessPoint.y - sy;
      } else {
        dx = sx;
        dy = sy;
      }
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const head = (12 + 90 * t * t) / z;
      const tail = Math.max(0, head - 40 / z);
      this.fx.moveTo(sx + ux * tail, sy + uy * tail).lineTo(sx + ux * head, sy + uy * head).stroke({ width: 2 / z, color, alpha: 0.7 * fade });
      this.fx.circle(sx + ux * head, sy + uy * head, 2.5 / z).fill({ color: 0xffffff, alpha: 0.8 * fade });
    }
  }

  /** Map position of a station mark: a space station by id, or "trade". */
  private stationMarkAt(state: GameState, id: string, now: number): { x: number; y: number } | undefined {
    if (id === "trade") return state.trade.at ? this.geo.stationMark(state.trade.at, "trade", now) : undefined;
    const st = state.stations.find((x) => x.id === id);
    return st && this.geo.stationMark(st.at, "station", now);
  }

  private updateStations(state: GameState | null, now: number, z: number): void {
    if (!state) return;
    const key = [
      ...state.stations.map((st) => `${st.id}@${st.at}:${st.containers.map((c) => c.kind[0]).join("")}:${storageFull(st, stationStacks(state, rules, st.id)) ? 1 : 0}`),
      `trade@${state.trade.at}:${tradeLevel(state)}`,
    ].join("|");
    if (key !== this.stationKey) {
      this.stationKey = key;
      this.rebuildStations(state);
    }
    // Stations turn with the belt and their planets: move them every frame.
    for (const c of this.stations.children) {
      const p = this.stationMarkAt(state, c.label, now);
      if (p) c.position.set(p.x, p.y);
      const ring = c.children[1];
      if (ring && c.label !== "trade") ring.rotation = (now / 60_000) * 0.6;
      const label = c.children[2];
      if (label) {
        label.scale.set(1 / z);
        label.y = -16 / Math.max(z, 1);
        label.visible = z > 0.35;
      }
    }
    for (const c of this.shuttles.children) c.visible = false;
    // Visitor ships: come in from the dark, dock at the trade station for a while, leave again.
    const home = this.stationMarkAt(state, "trade", now);
    const vph = visitorsPerSecond(state, rules) * 3600;
    if (!home || vph <= 0) return;
    const { x: sx, y: sy } = home;
    const n = Math.min(6, Math.max(1, Math.round(vph / 4)));
    for (let k = 0, i = 0; k < n; k++, i++) {
      const angle = Math.atan2(sy, sx) + (k * 2.399) % (Math.PI * 2);
      const far = { x: sx + Math.cos(angle) * 900, y: sy + Math.sin(angle) * 900 };
      const phase = (now / 1000 / 90 + k / n) % 1;
      // 0..0.4 approach, 0.4..0.6 docked, 0.6..1 leave.
      const tt = phase < 0.4 ? phase / 0.4 : phase < 0.6 ? 1 : 1 - (phase - 0.6) / 0.4;
      const ease = tt * tt * (3 - 2 * tt);
      let dot = this.shuttles.children[i] as Graphics | undefined;
      if (!dot) {
        dot = new Graphics().rect(-2.5, -1.5, 5, 3).fill(0xffffff);
        this.shuttles.addChild(dot);
      }
      dot.visible = true;
      dot.position.set(far.x + (sx - far.x) * ease, far.y + (sy - far.y) * ease);
      dot.rotation = Math.atan2(sy - far.y, sx - far.x);
      dot.scale.set(1.3 / Math.max(z, 0.6));
      dot.tint = k % 4 === 3 ? 0xd96a5a : 0xcfd6e3;
    }
  }

  private rebuildStations(state: GameState): void {
    this.stations.removeChildren().forEach((c) => c.destroy());
    const add = (id: string, glowColor: number, body: Graphics, ring: Graphics, text: string, warn: boolean) => {
      const c = new Container();
      c.label = id;
      const glow = new Sprite(radialTexture(64, [[0, `${hex(glowColor)}66`], [1, "rgba(0,0,0,0)"]]));
      glow.anchor.set(0.5);
      glow.width = glow.height = 50;
      glow.blendMode = "add";
      const label = new Text({ text, style: { fill: warn ? 0xe08a6a : glowColor, fontSize: 11, fontFamily: "Segoe UI, system-ui, sans-serif" } });
      label.anchor.set(0.5, 1);
      c.addChild(glow, ring, label, body);
      c.eventMode = "static";
      c.cursor = "pointer";
      c.hitArea = { contains: (x: number, y: number) => x * x + y * y <= 20 * 20 };
      c.on("pointertap", (e: FederatedPointerEvent) => {
        e.stopPropagation();
        if (!this.drag?.moved) {
          this.followObject(`station:${id}`);
          this.callbacks.onSelect(`station:${id}`);
        }
      });
      this.stations.addChild(c);
    };
    for (const st of state.stations) {
      // A space station: hub, one habitat ring, its containers as small crates below.
      const ring = new Graphics().circle(0, 0, 13).stroke({ width: 2.2, color: 0xc9a24a, alpha: 0.9 });
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        ring.rect(Math.cos(a) * 13 - 2.2, Math.sin(a) * 13 - 2.2, 4.4, 4.4).fill(0xdfe8f5);
      }
      const body = new Graphics().poly([0, -7, 6, -3.5, 6, 3.5, 0, 7, -6, 3.5, -6, -3.5]).fill(0x15203a).stroke({ width: 1.4, color: 0xc9a24a });
      st.containers.forEach((c, i) => body.rect(-9 + i * 5, 9, c.kind === "complex" ? 7 : 4, 4).fill(0x2a4a7a).stroke({ width: 0.8, color: 0xc9a24a }));
      const full = storageFull(st, stationStacks(state, rules, st.id));
      add(st.id, 0xd9c38a, body, ring, full ? `${t("station.short", { n: st.id.slice(1) })} · ${t("station.fullShort")}` : t("station.short", { n: st.id.slice(1) }), full);
    }
    if (state.trade.at && tradeLevel(state) > 0) {
      const color = 0x9fe3c0;
      const ring = new Graphics().poly([0, -11, 11, 0, 0, 11, -11, 0]).stroke({ width: 1.6, color });
      const body = new Graphics().rect(-14, -1, 28, 2).fill({ color, alpha: 0.8 }).circle(0, 0, 2.8).fill(0xffffff);
      add("trade", color, body, ring, t("trade.title"), false);
    }
  }

  private buildShip(): void {
    const ship = new Container();
    const glow = new Sprite(radialTexture(128, [[0, "rgba(120,200,255,0.55)"], [1, "rgba(0,0,0,0)"]]));
    glow.anchor.set(0.5);
    glow.width = glow.height = 46;
    glow.blendMode = "add";
    const hull = new Graphics().poly([10, 0, -7, -6, -4, 0, -7, 6]).fill(0xece8df).stroke({ width: 1.2, color: 0xc9a24a }).rect(-3, -0.8, 9, 1.6).fill(0x15203a);
    ship.addChild(glow, hull);
    ship.position.set(this.system.start.x, this.system.start.y); // moved every frame
    this.ship = ship;
    this.world.addChild(this.storageMarks, ship);
  }

  private updateShip(state: GameState | null, now: number, z: number): void {
    if (!state) return;
    const { pos, heading } = this.geo.shipPosition(state, now);
    this.ship.position.set(pos.x, pos.y);
    this.ship.rotation = heading;
    this.ship.scale.set(Math.max(1, 1.4 / z));
    // Storage stations at the fields: small crates, redrawn only when they change.
    const key = Object.entries(state.storages).map(([f, st]) => `${f}:${st.simple?.level ?? 0}:${st.complex?.level ?? 0}`).join("|");
    if (key !== this.storageKey) {
      this.storageKey = key;
      this.rebuildStorageMarks(state);
    }
    for (const g of this.storageMarks.children) {
      const def = this.fields.find((f) => f.id === g.label);
      const p = def && this.geo.storagePosition(def, now);
      if (p) g.position.set(p.x, p.y);
    }
  }

  private rebuildStorageMarks(state: GameState): void {
    this.storageMarks.removeChildren().forEach((c) => c.destroy());
    for (const [fieldId, st] of Object.entries(state.storages)) {
      const def = this.fields.find((f) => f.id === fieldId);
      if (!def) continue;
      const g = new Graphics();
      g.label = fieldId;
      if (st.simple) g.rect(-5, -5, 10, 10).fill(0x15203a).stroke({ width: 1.5, color: 0xc9a24a });
      if (st.complex) g.rect(4, -8, 16, 16).fill(0x15203a).stroke({ width: 1.5, color: 0xf0d58a }).rect(8, -4, 8, 8).stroke({ width: 1, color: 0xc9a24a });
      this.storageMarks.addChild(g);
    }
  }

  // ---------- per frame ----------

  private frame(): void {
    const now = Date.now();
    const { width, height } = this.app.screen;
    this.updateFollow(now);
    const z = this.cam.zoom;
    this.world.scale.set(z);
    this.world.position.set(width / 2 - this.cam.x * z, height / 2 - this.cam.y * z);
    for (const l of this.starLayers) l.c.position.set(width / 2 - this.cam.x * l.depth, height / 2 - this.cam.y * l.depth);

    this.belt.rotation = beltRotation(this.system, now);
    const state = this.getState();
    this.updateFields(state, now, z);
    this.updateShip(state, now, z);
    this.updateDrones(state, now, z);
    this.updateStations(state, now, z);
    this.updateProbe(state, now, z);
    this.updateFx(state, now, z);

    for (const p of this.planets) {
      this.updateColony(p, state, now);
      const pos = planetPosition(p.def, now);
      p.root.position.set(pos.x, pos.y);
      // Dark side faces away from the star.
      p.shadow.rotation = Math.atan2(pos.y, pos.x);
      for (const m of p.moons) {
        const a = m.phase + (now / 60_000) * m.speed * Math.PI * 2;
        m.g.position.set(Math.cos(a) * m.distance, Math.sin(a) * m.distance * 0.9);
      }
      // Labels keep a constant on-screen size and only show when there is room.
      p.label.scale.set(1 / z);
      p.label.y = p.def.radius + 6 / z;
      p.label.visible = z > 0.45 || p.def.id === this.selectedId;
    }

    const sel = this.planets.find((p) => p.def.id === this.selectedId);
    const selKey = sel ? `${sel.def.id}|${z.toFixed(3)}` : "";
    if (selKey !== this.selectionKey) {
      this.selectionKey = selKey;
      this.selection.clear();
      if (sel) this.selection.circle(0, 0, sel.def.radius + 8 / z).stroke({ width: 1.5 / z, color: 0xd9c38a, alpha: 0.8 });
    }
    if (sel) this.selection.position.set(sel.root.x, sel.root.y);
  }

  // ---------- input ----------

  private setupInput(): void {
    const stage = this.app.stage;
    stage.eventMode = "static";
    stage.hitArea = this.app.screen;
    stage.on("pointerdown", (e: FederatedPointerEvent) => {
      this.drag = { x: e.global.x, y: e.global.y, camX: this.cam.x, camY: this.cam.y, moved: false };
    });
    stage.on("pointermove", (e: FederatedPointerEvent) => {
      if (!this.drag) return;
      const dx = e.global.x - this.drag.x;
      const dy = e.global.y - this.drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) this.drag.moved = true;
      this.cam.x = this.drag.camX - dx / this.cam.zoom;
      this.cam.y = this.drag.camY - dy / this.cam.zoom;
      this.clampCamera();
    });
    const end = () => {
      setTimeout(() => (this.drag = null), 0);
    };
    stage.on("pointerup", end);
    stage.on("pointerupoutside", end);
    stage.on("pointertap", () => {
      if (!this.drag?.moved) this.callbacks.onSelect(null);
    });

    const canvas = this.app.canvas;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left - rect.width / 2;
      const sy = e.clientY - rect.top - rect.height / 2;
      const before = { x: this.cam.x + sx / this.cam.zoom, y: this.cam.y + sy / this.cam.zoom };
      if (this.cam.zoom >= MAX_ZOOM - 1e-6 && e.deltaY < 0) {
        this.wheelPastMax -= e.deltaY;
        if (this.wheelPastMax >= CLOSE_UP_WHEEL) {
          this.wheelPastMax = 0;
          const target = this.closeTargetAt(before.x, before.y);
          if (target) this.callbacks.onCloseUp?.(target);
        }
        return;
      }
      this.wheelPastMax = 0;
      this.cam.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, this.cam.zoom * Math.exp(-e.deltaY * 0.0015)));
      // Zoom around the cursor.
      this.cam.x = before.x - sx / this.cam.zoom;
      this.cam.y = before.y - sy / this.cam.zoom;
      this.clampCamera();
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    this.cleanups.push(() => canvas.removeEventListener("wheel", onWheel));
  }

  /** Nearest object under the cursor (world coordinates), or the ship if the cursor is near nothing. */
  private closeTargetAt(x: number, y: number): CloseTarget | null {
    const now = Date.now();
    const state = this.getState();
    const candidates: { target: CloseTarget; x: number; y: number; r: number }[] = [
      { target: { kind: "ship" }, ...(state ? this.geo.shipPosition(state, now).pos : this.system.start), r: 40 },
      { target: { kind: "access" }, ...this.system.accessPoint, r: 40 },
    ];
    for (const f of this.fields) {
      if (state?.fields.scouted.includes(f.id)) candidates.push({ target: { kind: "field", id: f.id }, ...this.fieldPosition(f, now), r: 45 });
    }
    for (const id of state ? [...state.stations.map((x) => x.id), "trade"] : []) {
      const site = this.stationMarkAt(state!, id, now);
      if (site) candidates.push({ target: { kind: "station", id }, ...site, r: 30 });
    }
    for (const p of this.system.planets) candidates.push({ target: { kind: "planet", id: p.id }, ...planetPosition(p, now), r: p.radius + 30 });
    let best: CloseTarget | null = null;
    let bestD = Infinity;
    for (const c of candidates) {
      const d = Math.hypot(c.x - x, c.y - y) - c.r;
      if (d < bestD) {
        bestD = d;
        best = c.target;
      }
    }
    return bestD <= 60 ? best : null;
  }

  private clampCamera(): void {
    const last = this.system.planets[this.system.planets.length - 1];
    const limit = (last?.orbitRadius ?? 1500) + 200;
    this.cam.x = Math.max(-limit, Math.min(limit, this.cam.x));
    this.cam.y = Math.max(-limit, Math.min(limit, this.cam.y));
  }

  private setupThrottling(): void {
    const update = () => this.applyMode();
    document.addEventListener("visibilitychange", update);
    window.addEventListener("focus", update);
    window.addEventListener("blur", update);
    this.cleanups.push(() => {
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("focus", update);
      window.removeEventListener("blur", update);
    });
    update();
  }
}

