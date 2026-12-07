import { describe, expect, it } from 'vitest';
import { WORKSHOP_VIEW } from '../config';
import { approachShare, blueprintLayout, sectionBlues, ACTIVE_PINK } from './workshopView';
import type { BuildingPlan } from './blueprint';

describe('approach to the Bauhütte', () => {
  it('takes the distances the user gave', () => {
    expect(WORKSHOP_VIEW.from).toBe(6);
    expect(WORKSHOP_VIEW.inside).toBe(2);
  });

  it('starts zooming in at 6 m and is fully inside at 2 m, coupled to the distance', () => {
    expect(approachShare(8, true)).toBe(0);
    expect(approachShare(6, true)).toBe(0);
    expect(approachShare(4, true)).toBeCloseTo(0.5);
    expect(approachShare(2, true)).toBe(1);
    expect(approachShare(0.5, true)).toBe(1);
    expect(approachShare(5, true)).toBeLessThan(approachShare(4.5, true)); // closer = further in
  });

  it('does nothing behind the back wall', () => {
    expect(approachShare(3, false)).toBe(0);
  });
});

describe('blueprint on the work bench', () => {
  const plan = {
    sections: [{ name: 'a', from: 0, to: 1 }, { name: 'b', from: 2, to: 3 }],
    blocks: [
      { p: [0, 0.5, 0], s: [2, 1, 1], r: [0, 0, 0] },
      { p: [2, 0.5, 0], s: [2, 1, 1], r: [0, 0, 0] },
      { p: [0, 1.5, 0], s: [2, 1, 1], r: [0, 0, 0] },
      { p: [2, 1.5, 0], s: [2, 1, 1], r: [0, 0, 0] },
    ],
  } as unknown as BuildingPlan;

  it('fits the model into the given size, centred, standing on the bench', () => {
    const l = blueprintLayout(plan, [true, true, true, false], 1, 1.0);
    const xs = l.flatMap((b) => [b.pos[0] - b.size[0] / 2, b.pos[0] + b.size[0] / 2]);
    const ys = l.flatMap((b) => [b.pos[1] - b.size[1] / 2, b.pos[1] + b.size[1] / 2]);
    expect(Math.min(...xs)).toBeCloseTo(-0.5);
    expect(Math.max(...xs)).toBeCloseTo(0.5);
    expect(Math.min(...ys)).toBeCloseTo(0);
  });

  it('shows done sections in blue steps, the active one in pink, open blocks as ghosts', () => {
    const l = blueprintLayout(plan, [true, true, true, false], 1, 1.0);
    const blues = sectionBlues(2);
    expect(l[0]).toMatchObject({ colour: blues[0], ghost: false });
    expect(l[2]).toMatchObject({ colour: ACTIVE_PINK, ghost: false });
    expect(l[3]).toMatchObject({ colour: ACTIVE_PINK, ghost: true });
  });

  it('has one blue per section, light to dark', () => {
    const b = sectionBlues(4);
    expect(new Set(b).size).toBe(4);
    const lum = (h: string) => parseInt(h.slice(1, 3), 16) + parseInt(h.slice(3, 5), 16) + parseInt(h.slice(5, 7), 16);
    expect(lum(b[0])).toBeGreaterThan(lum(b[3]));
    expect(sectionBlues(1)).toHaveLength(1);
  });
});
