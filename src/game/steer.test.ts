import { describe, expect, it } from 'vitest';
import * as THREE from 'three/webgpu';
import { AimMemory, aimAxes, AIM_MIN } from './player';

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

describe('aim memory', () => {
  const axes = (x: number, z: number) => ({ fwd: new THREE.Vector3(x, 0, z), right: new THREE.Vector3(-z, 0, x) });

  it('keeps walking in the aimed direction after the button is released, while a move key stays held', () => {
    const m = new AimMemory();
    expect(m.frame(axes(1, 0), true)?.fwd.x).toBe(1); // aiming east while walking
    expect(m.frame(null, true)?.fwd.x).toBe(1); // released, W still held: still east
    expect(m.frame(null, true)?.fwd.x).toBe(1);
  });

  it('goes back to camera-relative WASD once all move keys are released', () => {
    const m = new AimMemory();
    m.frame(axes(1, 0), true);
    expect(m.frame(null, false)).toBeNull();
    expect(m.frame(null, true)).toBeNull(); // new walk: camera-relative again
  });

  it('a button release while standing does not keep the direction', () => {
    const m = new AimMemory();
    m.frame(axes(0, 1), false);
    expect(m.frame(null, true)).toBeNull();
  });
});
