import { describe, expect, it } from 'vitest';
import { strikePose } from './player';

describe('strikePose', () => {
  it('starts and ends at rest', () => {
    for (const v of Object.values(strikePose(0))) expect(v).toBeCloseTo(0);
    const end = strikePose(1);
    expect(end.arm).toBeCloseTo(0);
    expect(end.wrist).toBeCloseTo(0);
  });

  it('has no jumps between phases', () => {
    for (let t = 0; t < 1; t += 0.001) {
      const a = strikePose(t), b = strikePose(t + 0.001);
      expect(Math.abs(b.arm - a.arm)).toBeLessThan(0.1);
      expect(Math.abs(b.wrist - a.wrist)).toBeLessThan(0.1);
      expect(Math.abs(b.lean - a.lean)).toBeLessThan(0.02);
    }
  });

  it('raises the pick over the head before the strike and leans in at the hit', () => {
    expect(strikePose(0.45).arm).toBeLessThan(-2.5);
    expect(strikePose(0.66).lean).toBeGreaterThan(0.1);
  });
});
