// Ponds, the river and the bridge on our map (data in MAP). Painted as depth into the terrain map (terrainMap.ts),
// shown by WaterSurface patches (water.ts); the figure crosses the river on folio's bridge from scenery.glb.
import { MAP } from '../config';

export const RIM = 1.8; // m of sandy shore around the water
export const BRIDGE_LENGTH = 10.18; // his bridge model, measured
const STRAIGHT = 10; // m of straight river on each side of the bridge

export interface Pond { x: number; z: number; rx: number; rz: number; angle: number }
export interface Point { x: number; z: number }
// a rectangle of water surface: centre, size along its local u (w) and v (d), u axis = (cos angle, sin angle)
export interface Patch { x: number; z: number; w: number; d: number; angle: number }

export const ponds = (): Pond[] => MAP.ponds.map((p) => ({ ...p }));

const pathDir = (): Point => {
  const dx = MAP.quarry.x - MAP.site.x, dz = MAP.quarry.z - MAP.site.z, l = Math.hypot(dx, dz);
  return { x: dx / l, z: dz / l };
};

export function bridgePlacement(): Point & { yaw: number } {
  const d = pathDir();
  const t = MAP.river.bridgeAt;
  return { x: MAP.site.x + d.x * t, z: MAP.site.z + d.z * t, yaw: Math.atan2(d.x, d.z) };
}

export function river(): { points: Point[]; width: number } {
  const b = bridgePlacement();
  const d = pathDir();
  const across = { x: -d.z, z: d.x }; // the river runs across the path
  const up = [...MAP.river.upstream].reverse();
  const points = [
    ...up.map((p) => ({ ...p })),
    { x: b.x - across.x * STRAIGHT, z: b.z - across.z * STRAIGHT },
    { x: b.x, z: b.z },
    { x: b.x + across.x * STRAIGHT, z: b.z + across.z * STRAIGHT },
    ...MAP.river.downstream.map((p) => ({ ...p })),
  ];
  return { points, width: MAP.river.width };
}

export function distToRiver(x: number, z: number): number {
  const pts = river().points;
  let best = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1];
    const abx = b.x - a.x, abz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / (abx * abx + abz * abz)));
    best = Math.min(best, Math.hypot(x - a.x - abx * t, z - a.z - abz * t));
  }
  return best;
}

// One surface patch per pond and per river segment (so a patch out of view is not drawn at all).
export function waterPatches(): Patch[] {
  const patches: Patch[] = ponds().map((p) => ({ x: p.x, z: p.z, w: 2 * (p.rx + RIM), d: 2 * (p.rz + RIM), angle: p.angle }));
  const { points, width } = river();
  const half = width / 2 + RIM;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i], b = points[i + 1];
    patches.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, w: Math.hypot(b.x - a.x, b.z - a.z) + 2 * half, d: 2 * half, angle: Math.atan2(b.z - a.z, b.x - a.x) });
  }
  return patches;
}
