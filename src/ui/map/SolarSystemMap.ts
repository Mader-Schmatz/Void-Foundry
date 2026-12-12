import { Application, Container, Graphics, Sprite, Text, type FederatedPointerEvent, type Texture } from "pixi.js";
import { beltRotation, createRng, planetPosition, type PlanetDef, type SystemDef } from "../../core";
import { hex, radialTexture, shade } from "./textures";

export interface MapCallbacks {
  onSelect: (planetId: string | null) => void;
}

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 3;
/** The map is calm: at most 30 fps, 10 fps while the window has no focus, paused while hidden. */
const FPS_FOCUSED = 30;
const FPS_BACKGROUND = 10;

interface PlanetView {
  def: PlanetDef;
  root: Container;
  shadow: Sprite;
  label: Text;
  moons: { g: Graphics; distance: number; speed: number; phase: number }[];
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
  private selection = new Graphics();
  private selectedId: string | null = null;
  private cam = { x: 0, y: 0, zoom: 0.8 };
  private drag: { x: number; y: number; camX: number; camY: number; moved: boolean } | null = null;
  private disposed = false;
  private cleanups: (() => void)[] = [];

  constructor(
    private system: SystemDef,
    private callbacks: MapCallbacks,
  ) {}

  async mount(host: HTMLElement): Promise<void> {
    await this.app.init({ resizeTo: host, background: 0x04060b, antialias: true, autoDensity: true, resolution: Math.min(window.devicePixelRatio, 2) });
    if (this.disposed) {
      this.app.destroy(true);
      return;
    }
    host.appendChild(this.app.canvas);
    this.app.ticker.maxFPS = FPS_FOCUSED;

    this.buildStars();
    this.app.stage.addChild(this.world);
    this.buildOrbits();
    this.buildBelt();
    this.buildStar();
    this.buildPlanets();
    this.buildShip();
    this.world.addChild(this.selection);

    this.cam.x = this.system.start.x * 0.5;
    this.cam.y = this.system.start.y * 0.5;
    this.setupInput();
    this.setupThrottling();
    this.app.ticker.add(() => this.frame());
    this.frame();
  }

  select(planetId: string | null): void {
    this.selectedId = planetId;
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
      this.planets.push({ def, root, shadow, label, moons });
    }
  }

  private buildShip(): void {
    const ship = new Container();
    const glow = new Sprite(radialTexture(128, [[0, "rgba(120,200,255,0.55)"], [1, "rgba(0,0,0,0)"]]));
    glow.anchor.set(0.5);
    glow.width = glow.height = 46;
    glow.blendMode = "add";
    const hull = new Graphics().poly([10, 0, -7, -6, -4, 0, -7, 6]).fill(0xdfe8f5).stroke({ width: 1, color: 0x7fa4d6 });
    ship.addChild(glow, hull);
    ship.position.set(this.system.start.x, this.system.start.y);
    ship.rotation = Math.atan2(-this.system.start.y, -this.system.start.x) + Math.PI / 2;
    this.world.addChild(ship);
  }

  // ---------- per frame ----------

  private frame(): void {
    const now = Date.now();
    const { width, height } = this.app.screen;
    const z = this.cam.zoom;
    this.world.scale.set(z);
    this.world.position.set(width / 2 - this.cam.x * z, height / 2 - this.cam.y * z);
    for (const l of this.starLayers) l.c.position.set(width / 2 - this.cam.x * l.depth, height / 2 - this.cam.y * l.depth);

    this.belt.rotation = beltRotation(this.system, now);

    for (const p of this.planets) {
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

    this.selection.clear();
    const sel = this.planets.find((p) => p.def.id === this.selectedId);
    if (sel) {
      this.selection.circle(sel.root.x, sel.root.y, sel.def.radius + 8 / z).stroke({ width: 1.5 / z, color: 0xd9c38a, alpha: 0.8 });
    }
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
      this.cam.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, this.cam.zoom * Math.exp(-e.deltaY * 0.0015)));
      // Zoom around the cursor.
      this.cam.x = before.x - sx / this.cam.zoom;
      this.cam.y = before.y - sy / this.cam.zoom;
      this.clampCamera();
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    this.cleanups.push(() => canvas.removeEventListener("wheel", onWheel));
  }

  private clampCamera(): void {
    const last = this.system.planets[this.system.planets.length - 1];
    const limit = (last?.orbitRadius ?? 1500) + 200;
    this.cam.x = Math.max(-limit, Math.min(limit, this.cam.x));
    this.cam.y = Math.max(-limit, Math.min(limit, this.cam.y));
  }

  private setupThrottling(): void {
    const update = () => {
      if (document.hidden) {
        this.app.ticker.stop();
        return;
      }
      this.app.ticker.maxFPS = document.hasFocus() ? FPS_FOCUSED : FPS_BACKGROUND;
      if (!this.app.ticker.started) this.app.ticker.start();
    };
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
