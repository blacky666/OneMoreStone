// Lanterns at the building site (concept rev 239: "Nachts brennen Laternen am Bauplatz"): one off each corner of the
// current building, on the diagonal, TUNING.siteLanternGap outside. They wander with the site to each new building.
// A corner whose spot is taken (an earlier building, a rock, a pile, the Bauhütte) moves further out or along the edges.
import { BLOCK, TUNING } from '../config';
import { footprint, type BuildingPlan, type Castle } from './blueprint';

export type Spot = { x: number; z: number };

// true where a lantern may stand: at least `margin` m outside every block of buildings 1..upTo
export function clearOfBlocks(castle: Castle, upTo: number, margin: number): (x: number, z: number) => boolean {
  const boxes = castle.buildings.slice(0, upTo).flatMap((p) => p.blocks.map((k) => ({ x: k.p[0] * BLOCK, z: k.p[2] * BLOCK, hx: (k.s[0] * BLOCK) / 2, hz: (k.s[2] * BLOCK) / 2 })));
  return (x, z) => boxes.every((b) => Math.max(Math.abs(x - b.x) - b.hx, Math.abs(z - b.z) - b.hz) > margin);
}

export function siteLanternSpots(plan: BuildingPlan, free: (x: number, z: number) => boolean = () => true): Spot[] {
  const r = footprint(plan);
  const corners: [number, number, number, number][] = [
    [r.minX, r.minZ, -1, -1],
    [r.maxX, r.minZ, 1, -1],
    [r.maxX, r.maxZ, 1, 1],
    [r.minX, r.maxZ, -1, 1],
  ];
  return corners.map(([cx, cz, sx, sz]) => {
    const d = TUNING.siteLanternGap / Math.SQRT2;
    const first = { x: cx + sx * d, z: cz + sz * d };
    for (let step = 0; step <= 12; step++) {
      const e = step * 0.5;
      // further out on the diagonal, then sideways along each edge
      const tries = [
        { x: first.x + sx * e, z: first.z + sz * e },
        { x: first.x - sx * e, z: first.z + sz * d * 2 },
        { x: first.x + sx * d * 2, z: first.z - sz * e },
      ];
      const ok = tries.find((t) => free(t.x, t.z));
      if (ok) return ok;
    }
    return first;
  });
}
