import { describe, expect, it } from 'vitest';
import { MAP } from '../config';
import { clearOfProps, sceneryPlacements } from './terrainMap';

// inside the pond ellipse including its sandy rim (1.8 m)?
const inPond = (x: number, z: number): boolean => {
  const p = MAP.pond;
  const dx = x - p.x, dz = z - p.z;
  const c = Math.cos(-p.angle), s = Math.sin(-p.angle);
  const u = dx * c - dz * s, v = dx * s + dz * c;
  return (u / (p.rx + 1.8)) ** 2 + (v / (p.rz + 1.8 * (p.rz / p.rx))) ** 2 < 1;
};

describe('scenery from his kit', () => {
  const s = sceneryPlacements();

  it('places pole lights and basalt rocks, none of them in the pond', () => {
    expect(s.poleLights.length).toBeGreaterThan(0);
    expect(s.rocks.length).toBeGreaterThan(0);
    for (const p of [...s.poleLights, ...s.rocks]) expect(inPond(p.x, p.z)).toBe(false);
  });

  it('keeps trees off the spots of the new props', () => {
    for (const p of [...s.poleLights, ...s.rocks]) expect(clearOfProps(p.x, p.z, 0.5)).toBe(false);
    expect(clearOfProps(-60, 60, 0.5)).toBe(true);
  });
});
