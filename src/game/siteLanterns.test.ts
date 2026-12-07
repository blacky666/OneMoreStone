import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { BLOCK, TUNING } from '../config';
import { footprint, type Castle } from './blueprint';
import { siteBlocked } from './gameState';
import { Resources } from './resources';
import { clearOfBlocks, siteLanternSpots } from './siteLanterns';

const castle = JSON.parse(readFileSync('public/castle.json', 'utf8')) as Castle;

test('four lanterns, one off each corner of the current building, 1.5 m outside (TESTWERT)', () => {
  const plan = castle.buildings[0];
  const r = footprint(plan);
  const spots = siteLanternSpots(plan);
  expect(TUNING.siteLanternGap).toBe(1.5);
  expect(spots).toHaveLength(4);
  const d = 1.5 / Math.SQRT2;
  expect(spots).toContainEqual({ x: r.minX - d, z: r.minZ - d });
  expect(spots).toContainEqual({ x: r.maxX + d, z: r.maxZ + d });
});

test('for every building the site lanterns stand clear of all blocks so far and of rocks, trees, piles and the Bauhütte', () => {
  for (let b = 1; b <= castle.buildings.length; b++) {
    const res = new Resources(castle);
    res.layout(b, siteBlocked(castle, b));
    const things = [...res.nodes, ...res.piles, ...(res.sawHorse ? [res.sawHorse] : [])];
    const blocks = clearOfBlocks(castle, b, 0.6);
    const away = (x: number, z: number): boolean => things.every((t) => Math.hypot(x - t.x, z - t.z) > 1.6)
      && Math.hypot(x - res.workshop.x, z - res.workshop.z) > TUNING.workshopHalf * Math.SQRT2 + 0.6;
    for (const s of siteLanternSpots(castle.buildings[b - 1], (x, z) => blocks(x, z) && away(x, z))) {
      // nearest block of all buildings so far (one expect per lantern: thousands of expects timed out on CI)
      let nearest = Infinity;
      let near = '';
      for (const plan of castle.buildings.slice(0, b)) {
        for (const k of plan.blocks) {
          const dx = Math.abs(s.x - k.p[0] * BLOCK) - (k.s[0] * BLOCK) / 2;
          const dz = Math.abs(s.z - k.p[2] * BLOCK) - (k.s[2] * BLOCK) / 2;
          if (Math.max(dx, dz) < nearest) [nearest, near] = [Math.max(dx, dz), plan.name];
        }
      }
      expect(nearest, `building ${b}: lantern in a block of ${near}`).toBeGreaterThan(0.4);
      for (const t of things) expect(Math.hypot(s.x - t.x, s.z - t.z), `building ${b}`).toBeGreaterThan(1.5);
      expect(Math.hypot(s.x - res.workshop.x, s.z - res.workshop.z), `building ${b}: Bauhütte`).toBeGreaterThan(TUNING.workshopHalf * Math.SQRT2 + 0.5);
      const f = footprint(castle.buildings[b - 1]);
      const toRect = Math.hypot(Math.max(f.minX - s.x, 0, s.x - f.maxX), Math.max(f.minZ - s.z, 0, s.z - f.maxZ));
      expect(toRect, `building ${b}: lantern still at its site`).toBeLessThan(TUNING.siteLanternGap + 7);
    }
  }
});

test('a taken corner moves away from the taken spot', () => {
  const plan = castle.buildings[0];
  const [first] = siteLanternSpots(plan);
  const [moved] = siteLanternSpots(plan, (x, z) => Math.hypot(x - first.x, z - first.z) > 1);
  expect(Math.hypot(moved.x - first.x, moved.z - first.z)).toBeGreaterThan(1);
  expect(Math.hypot(moved.x - first.x, moved.z - first.z)).toBeLessThan(3);
});
