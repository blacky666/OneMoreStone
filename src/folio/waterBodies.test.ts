import { describe, expect, it } from 'vitest';
import { MAP } from '../config';
import { BRIDGE_LENGTH, RIM, bridgePlacement, distToRiver, ponds, river, waterPatches } from './waterBodies';

const inPond = (x: number, z: number, extra: number): boolean =>
  ponds().some((p) => {
    const dx = x - p.x, dz = z - p.z;
    const u = dx * Math.cos(p.angle) + dz * Math.sin(p.angle), v = -dx * Math.sin(p.angle) + dz * Math.cos(p.angle);
    return (u / (p.rx + RIM + extra)) ** 2 + (v / (p.rz + RIM + extra)) ** 2 < 1;
  });

describe('water bodies', () => {
  it('has several ponds and a river', () => {
    expect(ponds().length).toBeGreaterThanOrEqual(4);
    expect(river().points.length).toBeGreaterThanOrEqual(4);
  });

  it('keeps water away from the start', () => {
    const half = river().width / 2 + RIM;
    expect(distToRiver(MAP.start.x, MAP.start.z)).toBeGreaterThan(half + 4);
    expect(inPond(MAP.start.x, MAP.start.z, 4)).toBe(false);
  });

  it('puts the bridge across the river, with both ends on dry land, on the road from the start', () => {
    const b = bridgePlacement();
    expect(distToRiver(b.x, b.z)).toBeLessThan(0.5);
    const along = { x: Math.sin(b.yaw), z: Math.cos(b.yaw) };
    for (const s of [-1, 1]) {
      const ex = b.x + along.x * s * (BRIDGE_LENGTH / 2 - 0.5), ez = b.z + along.z * s * (BRIDGE_LENGTH / 2 - 0.5);
      expect(distToRiver(ex, ez)).toBeGreaterThan(river().width / 2 + RIM);
    }
    // the road from the start points along the bridge
    const d = { x: b.x - MAP.start.x, z: b.z - MAP.start.z };
    const cross = along.x * d.z - along.z * d.x;
    expect(Math.abs(cross) / Math.hypot(d.x, d.z)).toBeLessThan(0.15);
  });

  it('covers every pond and every river segment with a water surface patch', () => {
    const patches = waterPatches();
    const inside = (x: number, z: number): boolean =>
      patches.some((p) => {
        const dx = x - p.x, dz = z - p.z;
        const u = dx * Math.cos(p.angle) + dz * Math.sin(p.angle), v = -dx * Math.sin(p.angle) + dz * Math.cos(p.angle);
        return Math.abs(u) <= p.w / 2 && Math.abs(v) <= p.d / 2;
      });
    for (const p of ponds()) expect(inside(p.x, p.z)).toBe(true);
    const pts = river().points;
    for (let i = 0; i + 1 < pts.length; i++) expect(inside((pts[i].x + pts[i + 1].x) / 2, (pts[i].z + pts[i + 1].z) / 2)).toBe(true);
  });
});
