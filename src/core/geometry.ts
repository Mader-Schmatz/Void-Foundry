import { fieldRadius } from "./sun";
import { onBelt, planetPosition, type SystemDef } from "./system/generate";
import { parseLocation, travelProgress } from "./ship";
import type { FieldDef, GameState, ShipLocation, StructureDef } from "./types";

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

  fieldRadius(def: FieldDef): number {
    return fieldRadius(this.system, def);
  }

  /** Fields are zones of the belt and turn with it. */
  fieldPosition(def: FieldDef, now: number): Point {
    const a = this.startAngle + def.angleOffset;
    const d = this.fieldRadius(def);
    return onBelt(this.system, { x: Math.cos(a) * d, y: Math.sin(a) * d }, now);
  }

  /**
   * Where a station floats at its place: a space station a bit inwards of the field (or beside the planet),
   * the trade station on the other side.
   */
  stationMark(loc: ShipLocation, kind: "station" | "trade", now: number): Point | undefined {
    const c = this.anchorPosition(loc, now);
    if (!c) return undefined;
    const len = Math.hypot(c.x, c.y) || 1;
    const ux = c.x / len;
    const uy = c.y / len;
    const p = parseLocation(loc);
    const planet = p?.kind === "planet" ? this.system.planets.find((x) => x.id === p.id) : undefined;
    const out = planet ? planet.radius + 26 : 46;
    const side = kind === "station" ? 1 : -1;
    // Inwards (towards the star) and a little to the side; the trade station mirrored.
    return { x: c.x - ux * out * 0.8 * side + -uy * 22 * side, y: c.y - uy * out * 0.8 * side + ux * 22 * side };
  }

  /** Where the system start (the old Nexus place) is now. */
  nexusPosition(now: number): Point {
    return onBelt(this.system, this.system.start, now);
  }

  /** Where a storage station of a field floats: a bit inwards from the field. */
  storagePosition(def: FieldDef, now: number): Point {
    const a = this.startAngle + def.angleOffset;
    const d = this.fieldRadius(def);
    const p = { x: Math.cos(a) * d, y: Math.sin(a) * d };
    return onBelt(this.system, { x: p.x - Math.cos(a) * 46 + Math.sin(a) * 18, y: p.y - Math.sin(a) * 46 - Math.cos(a) * 18 }, now);
  }

  /** Parking spot of the ship at a location (next to it, not on top). */
  locationPosition(loc: ShipLocation, now: number): Point | undefined {
    const p = parseLocation(loc);
    if (!p) return undefined;
    if (p.kind === "field") {
      const def = this.fields.find((f) => f.id === p.id);
      if (!def) return undefined;
      // Parked on the sunward side of the field.
      const f = this.fieldPosition(def, now);
      const len = Math.hypot(f.x, f.y) || 1;
      return { x: f.x - (f.x / len) * 30, y: f.y - (f.y / len) * 30 };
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
    // "station:..." only in saves from before space stations, until they are adopted.
    return undefined;
  }

  /** Current ship position, also during a trip. */
  shipPosition(state: GameState, now: number): { pos: Point; heading: number } {
    const tr = state.ship.travel;
    if (!tr) {
      const pos = (state.ship.at && this.locationPosition(state.ship.at, now)) || this.nexusPosition(now);
      return { pos, heading: Math.atan2(-pos.y, -pos.x) };
    }
    // The flight time was fixed at departure; on the way the ship steers towards where its target is now,
    // and the start point drifts along with the place it left, so the line stays smooth.
    const a = this.locationPosition(tr.from, now) ?? this.nexusPosition(now);
    const b = this.locationPosition(tr.to, now) ?? this.nexusPosition(now);
    const t = travelProgress(state, now) ?? 1;
    const k = t * t * (3 - 2 * t);
    return { pos: { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }, heading: Math.atan2(b.y - a.y, b.x - a.x) };
  }

  /** Position of a selectable object by its map id (planet id, field:x, station:s1/trade, ship), for the camera to follow. */
  objectPosition(id: string, state: GameState | null, now: number): Point | undefined {
    if (id === "ship") return state ? this.shipPosition(state, now).pos : undefined;
    if (id.startsWith("station:")) {
      const sid = id.slice(8);
      if (!state) return undefined;
      if (sid === "trade") return state.trade.at ? this.stationMark(state.trade.at, "trade", now) : undefined;
      const st = state.stations.find((x) => x.id === sid);
      return st && this.stationMark(st.at, "station", now);
    }
    if (id.includes(":")) return this.anchorPosition(id as ShipLocation, now);
    const planet = this.system.planets.find((p) => p.id === id);
    return planet && planetPosition(planet, now);
  }

  /** Centre of a location (not the ship's parking spot next to it). */
  anchorPosition(loc: ShipLocation, now: number): Point | undefined {
    const p = parseLocation(loc);
    if (!p) return undefined;
    if (p.kind === "field") {
      const def = this.fields.find((f) => f.id === p.id);
      return def && this.fieldPosition(def, now);
    }
    if (p.kind === "access") return this.system.accessPoint;
    if (p.kind === "planet") {
      const def = this.system.planets.find((x) => x.id === p.id);
      return def && planetPosition(def, now);
    }
    return undefined;
  }

  distance(state: GameState, to: ShipLocation, now: number): number {
    const a = this.shipPosition(state, now).pos;
    const b = this.locationPosition(to, now);
    return b ? Math.hypot(b.x - a.x, b.y - a.y) : 0;
  }
}
