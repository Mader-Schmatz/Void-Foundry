import { parseLocation, planetPosition, travelProgress, type FieldDef, type GameState, type ShipLocation, type StructureDef, type SystemDef } from "../../core";

export interface Point {
  x: number;
  y: number;
}

/** Map positions shared by the 2D map, travel times and the panels. */
export class SystemGeometry {
  readonly startAngle: number;

  constructor(
    readonly system: SystemDef,
    readonly fields: readonly FieldDef[],
    readonly structures: readonly StructureDef[],
  ) {
    this.startAngle = Math.atan2(system.start.y, system.start.x);
  }

  fieldRadius(): number {
    return (this.system.belt.inner + this.system.belt.outer) / 2;
  }

  /** Fields are fixed zones of the belt (the rocks drift through them). */
  fieldPosition(def: FieldDef): Point {
    const a = this.startAngle + def.angleOffset;
    const d = this.fieldRadius();
    return { x: Math.cos(a) * d, y: Math.sin(a) * d };
  }

  /** Space sites in the order stations claim them. */
  stationSite(def: StructureDef): Point | undefined {
    // The Nexus stands where the ship arrived.
    if (def.site === "ship") return this.system.start;
    const spaceDefs = this.structures.filter((s) => s.site === "space");
    return this.system.spaceSites[spaceDefs.indexOf(def)];
  }

  /** Where a storage station of a field floats: a bit inwards from the field. */
  storagePosition(def: FieldDef): Point {
    const p = this.fieldPosition(def);
    const a = this.startAngle + def.angleOffset;
    return { x: p.x - Math.cos(a) * 46 + Math.sin(a) * 18, y: p.y - Math.sin(a) * 46 - Math.cos(a) * 18 };
  }

  /** Parking spot of the ship at a location (next to it, not on top). */
  locationPosition(loc: ShipLocation, now: number): Point | undefined {
    const p = parseLocation(loc);
    if (!p) return undefined;
    if (p.kind === "field") {
      const def = this.fields.find((f) => f.id === p.id);
      if (!def) return undefined;
      const f = this.fieldPosition(def);
      const a = this.startAngle + def.angleOffset;
      return { x: f.x - Math.cos(a) * 30, y: f.y - Math.sin(a) * 30 };
    }
    if (p.kind === "access") {
      // Parked a little inwards from the gate.
      const a = this.system.accessPoint;
      const len = Math.hypot(a.x, a.y) || 1;
      return { x: a.x - (a.x / len) * 40, y: a.y - (a.y / len) * 40 };
    }
    if (p.kind === "planet") {
      const def = this.system.planets.find((x) => x.id === p.id);
      if (!def) return undefined;
      const c = planetPosition(def, now);
      const len = Math.hypot(c.x, c.y) || 1;
      const off = def.radius + 14;
      return { x: c.x - (c.x / len) * off, y: c.y - (c.y / len) * off };
    }
    const def = this.structures.find((s) => s.id === p.id);
    const site = def && this.stationSite(def);
    if (!site) return undefined;
    // Docking port of the Nexus: at the end of its arm, towards the star.
    if (def.site === "ship") {
      const len = Math.hypot(site.x, site.y) || 1;
      return { x: site.x - (site.x / len) * 34, y: site.y - (site.y / len) * 34 };
    }
    return { x: site.x + 16, y: site.y + 10 };
  }

  /** Current ship position, also during a trip. */
  shipPosition(state: GameState, now: number): { pos: Point; heading: number } {
    const tr = state.ship.travel;
    if (!tr) {
      const pos = (state.ship.at && this.locationPosition(state.ship.at, now)) || this.system.start;
      return { pos, heading: Math.atan2(-pos.y, -pos.x) };
    }
    const a = this.locationPosition(tr.from, now) ?? this.system.start;
    const b = this.locationPosition(tr.to, now) ?? this.system.start;
    const t = travelProgress(state, now) ?? 1;
    const k = t * t * (3 - 2 * t);
    return { pos: { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }, heading: Math.atan2(b.y - a.y, b.x - a.x) };
  }

  distance(state: GameState, to: ShipLocation, now: number): number {
    const a = this.shipPosition(state, now).pos;
    const b = this.locationPosition(to, now);
    return b ? Math.hypot(b.x - a.x, b.y - a.y) : 0;
  }
}
