import { describe, expect, it } from 'vitest';
import * as THREE from 'three/webgpu';
import { steerWish, STEER_STOP } from './player';

describe('mouse steering', () => {
  it('walks towards the ground point under the cursor', () => {
    const w = steerWish(new THREE.Vector3(1, 0, 1), new THREE.Vector3(4, 0, 5))!;
    expect(w.x).toBeCloseTo(0.6);
    expect(w.z).toBeCloseTo(0.8);
    expect(w.y).toBe(0);
  });

  it('stops close to the cursor so the figure does not spin on the spot', () => {
    expect(steerWish(new THREE.Vector3(0, 0, 0), new THREE.Vector3(STEER_STOP * 0.9, 0, 0))).toBeNull();
  });

  it('ignores the height difference (walking on a wall top)', () => {
    const w = steerWish(new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, 0, 3))!;
    expect(w.toArray()).toEqual([0, 0, 1]);
  });
});
