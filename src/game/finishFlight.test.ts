import { describe, expect, it } from 'vitest';
import { FINISH } from '../config';
import { FinishFlight, buildingCentre } from './finishFlight';
import type { BuildingPlan } from './blueprint';

const step = (f: FinishFlight, seconds: number, dt = 1 / 60): number => {
  let rockets = 0;
  for (let t = 0; t < seconds - 1e-9; t += dt) rockets += f.update(dt);
  return rockets;
};

describe('finish flight', () => {
  it('takes the values of concept rev 239', () => {
    expect(FINISH.duration).toBe(8);
    expect(FINISH.fireworksFrom).toBe(2);
    expect(FINISH.skipAfter).toBe(1);
  });

  it('turns the camera once all the way round, from the current view', () => {
    const f = new FinishFlight(1, 0.7);
    expect(f.theta).toBeCloseTo(0.7);
    step(f, 4);
    expect(f.theta).toBeCloseTo(0.7 + Math.PI, 1); // half way at half time
    step(f, 4.1);
    expect(f.done).toBe(true);
    expect(f.theta).toBeCloseTo(0.7 + Math.PI * 2);
  });

  it('can be skipped only after 1 s', () => {
    const f = new FinishFlight(1, 0);
    step(f, 0.9);
    expect(f.canSkip).toBe(false);
    step(f, 0.2);
    expect(f.canSkip).toBe(true);
    expect(f.done).toBe(false);
  });

  it('launches no rocket before second 2, then rockets until the end', () => {
    const f = new FinishFlight(1, 0);
    expect(step(f, 1.95)).toBe(0);
    const later = step(f, 6.1);
    expect(later).toBe(Math.ceil((FINISH.duration - FINISH.fireworksFrom) / FINISH.rocketGap));
    expect(f.update(1)).toBe(0); // nothing after the end
  });

  it('aims at the middle of the building, half way up', () => {
    const plan = { blocks: [
      { p: [0, 0.5, 0], s: [2, 1, 2] },
      { p: [10, 3, 4], s: [2, 2, 2] },
    ] } as unknown as BuildingPlan;
    const c = buildingCentre(plan, 0.5);
    expect(c.x).toBeCloseTo((-1 + 11) / 2 * 0.5);
    expect(c.z).toBeCloseTo((-1 + 5) / 2 * 0.5);
    expect(c.y).toBeCloseTo(4 / 2 * 0.5); // top of the highest block is 4 units
  });
});
