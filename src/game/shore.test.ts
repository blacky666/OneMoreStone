import { describe, expect, it } from 'vitest';
import { groundAtDepth, canWade, WATER_SURFACE, WATER_DEPTH } from './shore';

describe('shore', () => {
  it('the ground sinks with the painted depth like his floor (B x -1.5 m)', () => {
    expect(WATER_DEPTH).toBe(-1.5);
    expect(groundAtDepth(0)).toBe(0);
    expect(groundAtDepth(1)).toBe(-1.5);
    expect(groundAtDepth(0.1)).toBeCloseTo(-0.15);
  });

  it('the figure walks down to the water line but not into the water (surface -0.3 m)', () => {
    expect(WATER_SURFACE).toBe(-0.3);
    expect(canWade(0.1)).toBe(true); // ground -0.15, still dry
    expect(canWade(0.25)).toBe(false); // ground -0.375, under water
  });
});
