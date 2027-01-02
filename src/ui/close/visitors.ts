import { BoxGeometry, CapsuleGeometry, Color, CylinderGeometry, Group, Mesh, MeshStandardMaterial, type BufferGeometry } from "three";
import type { CharacterDef } from "../../core";
import { glowSprite } from "./models";

/**
 * Small ships of the people (M13). Each person has a silhouette of their own, painted in the colours of their
 * portrait, so a ship at the station says who is waiting with an offer. Nose points along +x, about 6-10 units long.
 */
type Style = "trader" | "broker" | "hauler" | "courier" | "patrol" | "helion";

const STYLE: Record<string, Style> = { mara: "trader", ilias: "broker", henrik: "hauler", juna: "courier", okoro: "patrol", vera: "helion" };

const mat = (color: Color | number, metalness = 0.45, roughness = 0.45) => new MeshStandardMaterial({ color, metalness, roughness });

function part(g: Group, geo: BufferGeometry, m: MeshStandardMaterial, x = 0, y = 0, z = 0, rz = 0, rx = 0): Mesh {
  const mesh = new Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, 0, rz);
  g.add(mesh);
  return mesh;
}

/** Hull colour: the suit, lightened a bit so it reads in the dark; accent stays as it is. */
function colours(def: CharacterDef) {
  const suit = new Color(def.portrait.suit);
  const hull = suit.clone().lerp(new Color(0xd8d4cc), 0.45);
  return { hull: mat(hull), dark: mat(suit.clone().multiplyScalar(0.6), 0.5, 0.5), accent: mat(new Color(def.portrait.accent), 0.7, 0.3) };
}

export function buildCharacterShip(def: CharacterDef): Group {
  const g = new Group();
  const { hull, dark, accent } = colours(def);
  const along = -Math.PI / 2; // cylinders and capsules stand on y; turn them onto x
  const engine = (x: number, y: number, z: number, size = 1.4) => {
    part(g, new CylinderGeometry(0.35, 0.5, 0.8, 10), dark, x, y, z, along);
    const l = glowSprite(0x7fc4ff, size, 0.75);
    l.position.set(x - 0.6, y, z);
    g.add(l);
  };
  switch (STYLE[def.id] ?? "trader") {
    case "trader": // Mara: rounded hull with a cargo ring, two engines
      part(g, new CapsuleGeometry(1.1, 4.2, 6, 14), hull, 0, 0, 0, along);
      part(g, new CylinderGeometry(1.6, 1.6, 0.9, 16, 1, true), accent, -0.6, 0, 0, along);
      part(g, new BoxGeometry(2.2, 0.25, 4.2), dark, -1.2, 0, 0);
      engine(-3.2, 0, 1.6);
      engine(-3.2, 0, -1.6);
      break;
    case "broker": // Ilias: long and slim, swept fins, one engine
      part(g, new CapsuleGeometry(0.7, 6, 6, 12), hull, 0, 0, 0, along);
      part(g, new BoxGeometry(2.6, 0.15, 3.6), accent, -1.6, 0, 0).rotation.y = 0.0;
      part(g, new BoxGeometry(1.8, 1.6, 0.15), dark, -2.4, 0.8, 0);
      engine(-4.2, 0, 0, 1.8);
      break;
    case "hauler": // Henrik: blocky freighter, cargo pods on a spine
      part(g, new BoxGeometry(2.4, 2.0, 2.2), hull, 3.2, 0, 0);
      part(g, new BoxGeometry(6.5, 0.5, 0.5), dark, -0.6, 0, 0);
      for (const x of [1.2, -0.8, -2.8]) for (const z of [0.9, -0.9]) part(g, new BoxGeometry(1.7, 1.5, 1.4), x === -0.8 ? accent : dark, x, 0, z);
      engine(-4.4, 0.5, 0);
      engine(-4.4, -0.5, 0);
      break;
    case "courier": // Juna: small and fast, delta wing
      part(g, new CapsuleGeometry(0.6, 3, 5, 12), hull, 0, 0, 0, along);
      part(g, new CylinderGeometry(0, 2.4, 0.18, 3), accent, -0.8, -0.2, 0, 0, 0).rotation.set(0, Math.PI / 2, 0);
      engine(-2.4, 0, 0, 1.2);
      break;
    case "patrol": // Okoro: Aurex inspector, ivory with gold band, twin hulls
      for (const z of [1.1, -1.1]) {
        part(g, new CapsuleGeometry(0.6, 4.6, 6, 12), hull, 0, 0, z, along);
        engine(-3.2, 0, z, 1.2);
      }
      part(g, new BoxGeometry(2.6, 0.5, 2.2), accent, 0.4, 0, 0);
      part(g, new BoxGeometry(1.4, 0.8, 1.0), dark, 1.6, 0.5, 0);
      break;
    case "helion": // Vera: angular Helion craft, dark with a red keel
      part(g, new CylinderGeometry(0, 1.4, 6.5, 4), dark, 0.4, 0, 0, along).rotation.x = Math.PI / 4;
      part(g, new BoxGeometry(3.4, 0.2, 4.6), hull, -1.6, 0, 0);
      part(g, new BoxGeometry(4.0, 0.9, 0.2), accent, -0.6, -0.6, 0);
      engine(-3.2, 0, 1.4);
      engine(-3.2, 0, -1.4);
      break;
  }
  // A quiet position lamp in the person's colour (steady, rule 5).
  const lamp = glowSprite(new Color(def.portrait.accent).getHex(), 1.2, 0.7);
  lamp.position.set(0.5, 1.4, 0);
  g.add(lamp);
  return g;
}
