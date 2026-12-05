import { describe, expect, it } from 'vitest';
import * as THREE from 'three/webgpu';
import { aimAxes, AIM_MIN } from './player';

describe('mouse aiming', () => {
  it('W points from the figure to the ground point under the cursor, D to its right', () => {
    const { fwd, right } = aimAxes(new THREE.Vector3(1, 0, 1), new THREE.Vector3(4, 0, 5), 0);
    expect(fwd.x).toBeCloseTo(0.6);
    expect(fwd.z).toBeCloseTo(0.8);
    // right of a figure looking along +z is -x (three.js: +y up, right = forward x up)
    const r0 = aimAxes(new THREE.Vector3(), new THREE.Vector3(0, 0, 5), 0).right;
    expect(r0.x).toBeCloseTo(-1);
    expect(right.dot(fwd)).toBeCloseTo(0);
  });

  it('keeps the current facing when the cursor is on the figure (no spinning on the spot)', () => {
    const yaw = Math.PI / 2; // facing +x
    const { fwd } = aimAxes(new THREE.Vector3(), new THREE.Vector3(AIM_MIN * 0.5, 0, 0.1), yaw);
    expect(fwd.x).toBeCloseTo(1);
    expect(fwd.z).toBeCloseTo(0);
  });

  it('ignores the height difference (standing on a wall top)', () => {
    const { fwd } = aimAxes(new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, 0, 3), 0);
    expect(fwd.toArray().map((v) => +v.toFixed(6))).toEqual([0, 0, 1]);
  });
});
