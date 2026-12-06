import { describe, expect, it } from 'vitest';
import { distanceGain, leavesLevel, pickVariant, stepCrossed, surface } from './sfxLogic';

describe('sfx logic', () => {
  it('never plays the same variant twice in a row', () => {
    let last = -1;
    const seq = [0, 0.1, 0.1, 0.9, 0.5, 0.5, 0.2, 0.2];
    for (const r of seq) {
      const v = pickVariant(5, last, () => r);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(5);
      expect(v).not.toBe(last);
      last = v;
    }
    expect(pickVariant(1, 0, () => 0.7)).toBe(0);
  });

  it('counts a step each time the walk phase passes a multiple of pi', () => {
    expect(stepCrossed(0.1, 0.5)).toBe(false);
    expect(stepCrossed(3.0, 3.3)).toBe(true); // passes pi
    expect(stepCrossed(6.2, 6.4)).toBe(true); // passes 2 pi
    expect(stepCrossed(0.5, 0.5)).toBe(false);
  });

  it('fades with distance between near and far', () => {
    expect(distanceGain(1, 3, 23)).toBe(1);
    expect(distanceGain(13, 3, 23)).toBeCloseTo(0.5);
    expect(distanceGain(40, 3, 23)).toBe(0);
  });

  it('walks on dirt on paved ground and bare patches, else on grass', () => {
    expect(surface(1, 0)).toBe('grass');
    expect(surface(1, 0.8)).toBe('dirt');
    expect(surface(0.2, 0)).toBe('dirt');
  });

  it('hears the leaves of the nearest tree', () => {
    const trees = [{ x: 0, z: 0 }, { x: 30, z: 0 }];
    expect(leavesLevel(1, 0, trees, 3, 23)).toBe(1);
    expect(leavesLevel(15, 0, trees, 3, 23)).toBeCloseTo(0.4);
    expect(leavesLevel(100, 100, trees, 3, 23)).toBe(0);
  });
});
