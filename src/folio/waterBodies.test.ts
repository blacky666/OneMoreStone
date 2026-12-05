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

  it('keeps water away from the smithy, the quarry, the workshop and the start', () => {
    const half = river().width / 2 + RIM;
    for (const [spot, free] of [[MAP.site, 10], [MAP.quarry, 8], [MAP.workshop, 6], [MAP.start, 4]] as const) {
      expect(distToRiver(spot.x, spot.z)).toBeGreaterThan(half + free);
      expect(inPond(spot.x, spot.z, free)).toBe(false);
    }
  });

  it('puts the bridge on the path to the quarry, across the river, with both ends on dry land', () => {
    const b = bridgePlacement();
    expect(distToRiver(b.x, b.z)).toBeLessThan(0.5);
    const along = { x: Math.sin(b.yaw), z: Math.cos(b.yaw) };
    for (const s of [-1, 1]) {
      const ex = b.x + along.x * s * (BRIDGE_LENGTH / 2 - 0.5), ez = b.z + along.z * s * (BRIDGE_LENGTH / 2 - 0.5);
      expect(distToRiver(ex, ez)).toBeGreaterThan(river().width / 2 + RIM);
    }
    // on the straight line smithy -> quarry
    const d = { x: MAP.quarry.x - MAP.site.x, z: MAP.quarry.z - MAP.site.z };
    const cross = (b.x - MAP.site.x) * d.z - (b.z - MAP.site.z) * d.x;
    expect(Math.abs(cross) / Math.hypot(d.x, d.z)).toBeLessThan(0.5);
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
