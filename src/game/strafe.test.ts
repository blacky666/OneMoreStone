import { describe, expect, it } from 'vitest';
import * as THREE from 'three/webgpu';
import { STRAFE, applyMouse, cameraPose, strafeMove, turnToward } from './strafe';

const deg = (d: number): number => (d * Math.PI) / 180;

describe('strafe controls', () => {
  it('mouse right turns right, mouse up looks up, pitch clamped to -9..69 deg', () => {
    // yaw 0 looks along -z; turning right means looking towards +x
    const a = applyMouse({ yaw: 0, pitch: 0 }, 100, 0);
    expect(a.yaw).toBeCloseTo(-100 * STRAFE.sensitivity);
    expect(-Math.sin(a.yaw)).toBeGreaterThan(0); // forward.x > 0
    const up = applyMouse({ yaw: 0, pitch: deg(20) }, 0, -10); // mouse up = negative movementY
    expect(up.pitch).toBeLessThan(deg(20)); // camera lower behind = looking up
    expect(applyMouse({ yaw: 0, pitch: 0 }, 0, -100000).pitch).toBeCloseTo(deg(-9));
    expect(applyMouse({ yaw: 0, pitch: 0 }, 0, 100000).pitch).toBeCloseTo(deg(69));
  });

  it('W walks along the camera forward, S back at 65 %, A/D sideways at 85 %', () => {
    const yaw = 0.7;
    const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const w = strafeMove({ forward: 1, side: 0 }, yaw);
    expect(w.distanceTo(fwd)).toBeCloseTo(0);
    expect(strafeMove({ forward: -1, side: 0 }, yaw).distanceTo(fwd.clone().multiplyScalar(-0.65))).toBeCloseTo(0);
    expect(strafeMove({ forward: 0, side: 1 }, yaw).distanceTo(right.clone().multiplyScalar(0.85))).toBeCloseTo(0);
  });

  it('W+D is not faster than W alone', () => {
    expect(strafeMove({ forward: 1, side: 1 }, 0).length()).toBeCloseTo(1);
    expect(strafeMove({ forward: -1, side: -1 }, 0).length()).toBeLessThanOrEqual(1);
  });

  it('the figure turns to the target over the shortest angle, 22/s', () => {
    // from just below +pi to just above -pi: a short step across the wrap, not a full turn back
    const y = turnToward(Math.PI - 0.1, -Math.PI + 0.1, 1 / 60);
    const d = Math.atan2(Math.sin(y - (Math.PI - 0.1)), Math.cos(y - (Math.PI - 0.1)));
    expect(d).toBeGreaterThan(0);
    expect(d).toBeCloseTo(0.2 * (22 / 60));
    expect(turnToward(0, 1, 1)).toBeCloseTo(1); // never overshoots
  });

  it('camera sits 3.8 m behind the pivot (figure + 1.6 m, 0.55 m right) and looks at it', () => {
    const feet = new THREE.Vector3(2, 0, 3);
    const { position, pivot } = cameraPose(feet, 0, 0);
    expect(pivot.x).toBeCloseTo(2 + 0.55);
    expect(pivot.y).toBeCloseTo(1.6);
    expect(position.distanceTo(pivot)).toBeCloseTo(3.8);
    expect(position.z).toBeCloseTo(3 + 3.8); // yaw 0 looks along -z, so the camera is at +z
    const high = cameraPose(feet, 0, deg(30));
    expect(high.position.y).toBeCloseTo(1.6 + 3.8 * Math.sin(deg(30)));
  });
});
