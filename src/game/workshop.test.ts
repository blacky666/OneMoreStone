import { describe, expect, it } from 'vitest';
import { WORKSHOP_COLLIDERS } from './workshop';

describe('workshop colliders', () => {
  it('leave the open front (Blender -y) free between the corner posts, so you can walk in under the eave', () => {
    // model: posts at x ±1.8, y ±1.3; back wall boards at y = +1.3; bench at y = +0.65 (tools/blender/build_models.py)
    const blocking = WORKSHOP_COLLIDERS.filter(([x, y]) => y < 0 && Math.abs(x) < 1.6);
    expect(blocking).toEqual([]);
  });

  it('close the plank back wall', () => {
    const wall = WORKSHOP_COLLIDERS.filter(([x, y]) => y > 1.2 && Math.abs(x) < 1.6);
    expect(wall.length).toBeGreaterThanOrEqual(5);
  });
});
