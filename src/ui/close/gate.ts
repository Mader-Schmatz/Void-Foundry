import { AdditiveBlending, CircleGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, TorusGeometry, type Material } from "three";
import { AUREX, glowSprite } from "./models";

/**
 * The jump gate under construction (M13): a ring of `segments` arcs. Finished arcs are solid hull, the arc in
 * work shows its frame and grows with what has been delivered, the rest is a faint outline. Once all are done
 * a soft field fills the ring and breathes slowly (rule 5: no blinking).
 */
export class JumpGateView {
  readonly root = new Group();
  private arcs: Mesh[] = [];
  private partial: Mesh | null = null;
  private field: Mesh;
  private lamps: ReturnType<typeof glowSprite>[] = [];
  private key = "";
  private readonly hull = new MeshStandardMaterial({ color: AUREX.ivory, metalness: 0.5, roughness: 0.4 });
  private readonly trim = new MeshStandardMaterial({ color: AUREX.gold, metalness: 0.9, roughness: 0.25, emissive: 0x2a1e06 });
  private readonly frame = new MeshBasicMaterial({ color: 0x8fa6c8, wireframe: true, transparent: true, opacity: 0.35 });
  private readonly ghost = new MeshBasicMaterial({ color: 0x8fa6c8, transparent: true, opacity: 0.08, depthWrite: false });

  constructor(
    private segments: number,
    private radius = 16,
  ) {
    const gap = 0.05;
    for (let i = 0; i < segments; i++) {
      const arc = (Math.PI * 2) / segments - gap;
      const m = new Mesh(new TorusGeometry(radius, 1.4, 10, 36, arc), this.ghost);
      m.rotation.z = (i / segments) * Math.PI * 2 + gap / 2;
      this.arcs.push(m);
      this.root.add(m);
      // A joint with a lamp between two arcs.
      const joint = new Mesh(new TorusGeometry(2, 0.6, 8, 16), this.trim);
      const a = (i / segments) * Math.PI * 2;
      joint.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
      joint.rotation.y = Math.PI / 2;
      this.root.add(joint);
      const lamp = glowSprite(AUREX.light, 3, 0.0);
      lamp.position.copy(joint.position);
      this.lamps.push(lamp);
      this.root.add(lamp);
    }
    this.field = new Mesh(
      new CircleGeometry(radius - 1, 48),
      new MeshBasicMaterial({ color: 0x9cc4ff, transparent: true, opacity: 0, side: DoubleSide, blending: AdditiveBlending, depthWrite: false }),
    );
    this.field.visible = false;
    this.root.add(this.field);
  }

  /** `done` finished arcs, `share` of the arc in work (0..1). Rebuilds only what changed. */
  set(done: number, share: number): void {
    const key = `${done}:${Math.round(share * 40)}`;
    if (key === this.key) return;
    this.key = key;
    this.arcs.forEach((m, i) => (m.material = i < done ? this.hull : i === done ? this.frame : this.ghost));
    this.lamps.forEach((l, i) => ((l.material as Material & { opacity: number }).opacity = i < done || done >= this.segments ? 0.55 : 0));
    if (this.partial) {
      this.root.remove(this.partial);
      this.partial.geometry.dispose();
      this.partial = null;
    }
    if (done < this.segments && share > 0.01) {
      const gap = 0.05;
      const arc = ((Math.PI * 2) / this.segments - gap) * Math.min(1, share);
      this.partial = new Mesh(new TorusGeometry(this.radius, 1.45, 10, Math.max(4, Math.round(36 * share)), arc), this.hull);
      this.partial.rotation.z = (done / this.segments) * Math.PI * 2 + gap / 2;
      this.root.add(this.partial);
    }
    this.field.visible = done >= this.segments;
  }

  /** Slow breathing of the finished field. */
  update(t: number): void {
    if (this.field.visible) (this.field.material as MeshBasicMaterial).opacity = 0.16 + Math.sin(t * 0.6) * 0.05;
  }
}
