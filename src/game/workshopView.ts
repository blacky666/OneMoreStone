// The Bauhütte from inside (concept rev 239, user 07.12.): walking up to the open front the camera glides in, coupled to
// the distance (WORKSHOP_VIEW.from m: nothing, WORKSHOP_VIEW.inside m: inside view); walking away it glides out again.
// Inside, the blueprint of the current building stands on the work bench. Pure maths here; main.ts draws it.
import { WORKSHOP_VIEW } from '../config';
import type { BuildingPlan } from './blueprint';

// 0 = normal view, 1 = inside; smooth in between. Behind the back wall nothing happens.
export function approachShare(distance: number, openSide: boolean): number {
  if (!openSide) return 0;
  const k = Math.min(1, Math.max(0, (WORKSHOP_VIEW.from - distance) / (WORKSHOP_VIEW.from - WORKSHOP_VIEW.inside)));
  return k * k * (3 - 2 * k);
}

// Blueprint colours (user 07.12.: "Blauton-Stufen"): one blue per section, light to dark; the section being built in the
// pink accent of menu design P. Endpoints TESTWERT (own choice).
export const ACTIVE_PINK = '#e0708e';
const BLUE_LIGHT = [0xbc, 0xd3, 0xf5];
const BLUE_DARK = [0x4f, 0x6f, 0xc4];

export function sectionBlues(n: number): string[] {
  return Array.from({ length: n }, (_, i) => {
    const k = n === 1 ? 0 : i / (n - 1);
    return '#' + BLUE_LIGHT.map((c, j) => Math.round(c + (BLUE_DARK[j] - c) * k).toString(16).padStart(2, '0')).join('');
  });
}

export interface BlueprintBlock {
  pos: [number, number, number]; // m, model centred on the footprint, standing on y = 0
  size: [number, number, number];
  rot: [number, number, number]; // YXZ as in the plan
  colour: string;
  ghost: boolean; // not placed yet
}

// The plan shrunk so its longest side is `size` m.
export function blueprintLayout(plan: BuildingPlan, placed: boolean[], active: number, size = WORKSHOP_VIEW.blueprintSize): BlueprintBlock[] {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, minY = Infinity;
  for (const b of plan.blocks) {
    minX = Math.min(minX, b.p[0] - b.s[0] / 2);
    maxX = Math.max(maxX, b.p[0] + b.s[0] / 2);
    minZ = Math.min(minZ, b.p[2] - b.s[2] / 2);
    maxZ = Math.max(maxZ, b.p[2] + b.s[2] / 2);
    minY = Math.min(minY, b.p[1] - b.s[1] / 2);
  }
  const k = size / Math.max(maxX - minX, maxZ - minZ, 1e-6);
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const blues = sectionBlues(plan.sections.length);
  const sectionOf = (i: number): number => Math.max(0, plan.sections.findIndex((s) => i >= s.from && i <= s.to));
  return plan.blocks.map((b, i) => {
    const sec = sectionOf(i);
    return {
      pos: [(b.p[0] - cx) * k, (b.p[1] - minY) * k, (b.p[2] - cz) * k],
      size: [b.s[0] * k, b.s[1] * k, b.s[2] * k],
      rot: [...b.r] as [number, number, number],
      colour: sec === active ? ACTIVE_PINK : blues[sec],
      ghost: !placed[i],
    };
  });
}
