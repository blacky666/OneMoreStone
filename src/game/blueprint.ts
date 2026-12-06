// The concept's blueprints (public/castle.json, written by tools/blueprints from the "Stein für Stein – Baupläne"
// generator): 13 buildings, each an ordered list of blocks (order = building order) cut into equal sections.
// Block coordinates are in blocks; the origin is the courtyard centre, +z points south, rotations are YXZ radians.
import * as THREE from 'three/webgpu';
import { BLOCK } from '../config';

export type MaterialId =
  | 'stein' | 'stein_d' | 'holz' | 'brett' | 'balken' | 'lehm' | 'feuer' | 'ziegel' | 'quader'
  | 'eisen' | 'glas' | 'schiefer' | 'grossquader' | 'zierstein' | 'eiche' | 'banner' | 'gold';

export interface Block {
  m: MaterialId;
  p: [number, number, number]; // centre
  s: [number, number, number]; // size
  r: [number, number, number]; // rotation, order YXZ
  c: string; // colour
  b?: number; // edge rounding
  g?: number; // glows
}

export interface Section {
  name: string;
  from: number;
  to: number; // inclusive
}

export interface BuildingPlan {
  id: string;
  number: number;
  name: string;
  target: unknown;
  sections: Section[];
  blocks: Block[];
}

export interface Castle {
  unit: number;
  figureHeight: number;
  rotationOrder: 'YXZ';
  layout: Record<string, unknown>;
  buildings: BuildingPlan[];
}

export type CarryKind = 'stone' | 'log' | 'plank' | 'other';

// Weight in carry units (concept table "Gewicht und Abbauorte", TESTWERT (Konzept rev 171)).
export const MATERIAL: Record<MaterialId, { name: string; weight: number; kind: CarryKind }> = {
  stein: { name: 'Bruchstein', weight: 1, kind: 'stone' },
  stein_d: { name: 'Bruchstein', weight: 1, kind: 'stone' },
  holz: { name: 'Holz', weight: 1.5, kind: 'log' }, // Konzept rev 203: 2 logs fit the start hands (3 TE)
  balken: { name: 'Balken', weight: 1.5, kind: 'log' },
  brett: { name: 'Bretter', weight: 1, kind: 'plank' },
  lehm: { name: 'Lehm', weight: 1, kind: 'other' },
  feuer: { name: 'Glut', weight: 0, kind: 'other' },
  ziegel: { name: 'Lehmziegel', weight: 1, kind: 'other' },
  quader: { name: 'Quaderstein', weight: 2, kind: 'stone' },
  eisen: { name: 'Eisen', weight: 1, kind: 'other' },
  glas: { name: 'Buntglas', weight: 1, kind: 'other' },
  schiefer: { name: 'Schiefer', weight: 1, kind: 'other' },
  grossquader: { name: 'Großquader', weight: 4, kind: 'stone' },
  zierstein: { name: 'Zierstein', weight: 2, kind: 'stone' },
  eiche: { name: 'Eichenbohlen', weight: 3, kind: 'log' },
  banner: { name: 'Banner', weight: 0, kind: 'other' },
  gold: { name: 'Vergoldung', weight: 0, kind: 'other' },
};

// What the player carries for a block: the dark stone is Bruchstein too, beams come from the same trees as logs.
export const CARRY_AS: Partial<Record<MaterialId, MaterialId>> = { stein_d: 'stein', balken: 'holz' };
export const carryAs = (m: MaterialId): MaterialId => CARRY_AS[m] ?? m;

// The material each building brings (gold factor F_m = 2 in that building). The Wachturm's new material is mortar,
// which is no block.
export const NEW_MATERIALS: Record<number, MaterialId[]> = {
  1: ['stein', 'stein_d'],
  2: ['holz', 'balken', 'brett'],
  3: ['lehm'],
  4: ['ziegel'],
  5: [],
  6: ['quader'],
  7: ['eisen'],
  8: ['glas'],
  9: ['schiefer'],
  10: ['grossquader'],
  11: ['zierstein'],
  12: ['eiche'],
  13: ['gold', 'banner'],
};

const euler = new THREE.Euler(0, 0, 0, 'YXZ');
const quat = new THREE.Quaternion();
const pos = new THREE.Vector3();
const size = new THREE.Vector3();

export function blockMatrix(b: Block, out = new THREE.Matrix4()): THREE.Matrix4 {
  euler.set(b.r[0], b.r[1], b.r[2], 'YXZ');
  quat.setFromEuler(euler);
  pos.set(b.p[0] * BLOCK, b.p[1] * BLOCK, b.p[2] * BLOCK);
  size.set(b.s[0] * BLOCK, b.s[1] * BLOCK, b.s[2] * BLOCK);
  return out.compose(pos, quat, size);
}

export function blockCenter(b: Block): { x: number; y: number; z: number } {
  return { x: b.p[0] * BLOCK, y: b.p[1] * BLOCK, z: b.p[2] * BLOCK };
}

export interface Rect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

// Ground rectangle of a building in metres (block centres ± half size; rotation ignored, blocks are small).
export function footprint(plan: BuildingPlan): Rect {
  const r: Rect = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  for (const b of plan.blocks) {
    r.minX = Math.min(r.minX, (b.p[0] - b.s[0] / 2) * BLOCK);
    r.maxX = Math.max(r.maxX, (b.p[0] + b.s[0] / 2) * BLOCK);
    r.minZ = Math.min(r.minZ, (b.p[2] - b.s[2] / 2) * BLOCK);
    r.maxZ = Math.max(r.maxZ, (b.p[2] + b.s[2] / 2) * BLOCK);
  }
  return r;
}

export async function loadCastle(url = './castle.json'): Promise<Castle> {
  return (await (await fetch(url)).json()) as Castle;
}
