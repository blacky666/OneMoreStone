import { describe, expect, it } from 'vitest';
import { groundAtDepth, canWade, surfaceAt, walkable, WATER_SURFACE, WATER_DEPTH } from './shore';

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

describe('bridge', () => {
  it('the figure walks on the bridge over the water, but does not climb onto it from far below', () => {
    expect(surfaceAt(0.6, null, 0)).toBeCloseTo(-0.9); // deep water, no bridge: the floor (blocked elsewhere)
    expect(walkable(0.6, null, 0)).toBe(false);
    expect(walkable(0.6, 0.5, 0.4)).toBe(true); // over water on the deck
    expect(surfaceAt(0.6, 0.5, 0.4)).toBe(0.5);
    expect(walkable(0.6, 1.2, -0.2)).toBe(false); // deck too high above the feet (under the bridge / on a rail)
    expect(surfaceAt(0, 0.1, 0)).toBe(0.1); // bridge end on dry ground
  });
});
