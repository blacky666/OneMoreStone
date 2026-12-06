import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAP } from '../config';
import { footprint, type Castle } from '../game/blueprint';
import { RIM, bridgePlacement, distToRiver, ponds, river } from './waterBodies';
import { propPlacements, sceneryPlacements } from './terrainMap';

const castle = JSON.parse(readFileSync('public/castle.json', 'utf8')) as Castle;
const A = MAP.castle;
const inside = (x: number, z: number, pad = 0): boolean => x > A.minX - pad && x < A.maxX + pad && z > A.minZ - pad && z < A.maxZ + pad;
// distance from a point to the castle rectangle (0 inside)
const toRect = (x: number, z: number): number => Math.hypot(Math.max(A.minX - x, 0, x - A.maxX), Math.max(A.minZ - z, 0, z - A.maxZ));

describe('castle area (map variant B)', () => {
  it('contains every building footprint with at least 5 m to spare', () => {
    for (const b of castle.buildings) {
      const f = footprint(b);
      expect(f.minX - A.minX, b.name).toBeGreaterThanOrEqual(5);
      expect(A.maxX - f.maxX, b.name).toBeGreaterThanOrEqual(5);
      expect(f.minZ - A.minZ, b.name).toBeGreaterThanOrEqual(5);
      expect(A.maxZ - f.maxZ, b.name).toBeGreaterThanOrEqual(5);
    }
  });

  it('has no pond inside (with its rim)', () => {
    for (const p of ponds()) expect(toRect(p.x, p.z), `pond ${p.x},${p.z}`).toBeGreaterThan(Math.max(p.rx, p.rz) + RIM);
  });

  it('keeps the river and its rim out', () => {
    const pts = river().points;
    for (let i = 0; i + 1 < pts.length; i++)
      for (let t = 0; t <= 1; t += 0.1) {
        const x = pts[i].x + (pts[i + 1].x - pts[i].x) * t, z = pts[i].z + (pts[i + 1].z - pts[i].z) * t;
        expect(toRect(x, z)).toBeGreaterThan(river().width / 2 + RIM);
      }
  });

  it('puts the bridge on the river', () => {
    const b = bridgePlacement();
    expect(distToRiver(b.x, b.z)).toBeLessThan(0.5);
  });

  it('starts outside the castle area, south of the Feldsteinmauer', () => {
    expect(inside(MAP.start.x, MAP.start.z)).toBe(false);
    expect(MAP.start.z).toBeGreaterThan(footprint(castle.buildings[0]).maxZ);
  });

  it('places lanterns, benches, fences and pole lights outside the castle area', () => {
    const p = propPlacements();
    for (const s of [...p.lanterns, ...p.benches, ...p.fences, ...sceneryPlacements().poleLights]) expect(inside(s.x, s.z), `${s.x},${s.z}`).toBe(false);
  });
});
