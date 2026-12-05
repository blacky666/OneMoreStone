import { describe, expect, it } from 'vitest';
import * as THREE from 'three/webgpu';
import { strafeMove, turnByMouse, turnToward } from './strafe';

describe('strafe controls', () => {
  it('mouse right turns the view right', () => {
    const yaw = turnByMouse(0, 100, 1000); // yaw 0 looks along -z
    expect(yaw).toBeCloseTo(-0.1 * Math.PI * 2);
    expect(-Math.sin(yaw)).toBeGreaterThan(0); // forward turned towards +x = right
  });

  it('one screen width of mouse travel is a full turn', () => {
    expect(turnByMouse(1, 1920, 1920)).toBeCloseTo(1 - Math.PI * 2);
  });

  it('W walks along the view,  S back at 65 %, A/D sideways at 85 %', () => {
    const yaw = 0.7;
    const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const w = strafeMove({ forward: 1, side: 0 }, fwd, right);
    expect(w.distanceTo(fwd)).toBeCloseTo(0);
    expect(strafeMove({ forward: -1, side: 0 }, fwd, right).distanceTo(fwd.clone().multiplyScalar(-0.65))).toBeCloseTo(0);
    expect(strafeMove({ forward: 0, side: 1 }, fwd, right).distanceTo(right.clone().multiplyScalar(0.85))).toBeCloseTo(0);
  });

  it('W+D is not faster than W alone', () => {
    expect(strafeMove({ forward: 1, side: 1 }, new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0)).length()).toBeCloseTo(1);
    expect(strafeMove({ forward: -1, side: -1 }, new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0)).length()).toBeLessThanOrEqual(1);
  });

  it('the figure turns to the target over the shortest angle, 22/s', () => {
    // from just below +pi to just above -pi: a short step across the wrap, not a full turn back
    const y = turnToward(Math.PI - 0.1, -Math.PI + 0.1, 1 / 60);
    const d = Math.atan2(Math.sin(y - (Math.PI - 0.1)), Math.cos(y - (Math.PI - 0.1)));
    expect(d).toBeGreaterThan(0);
    expect(d).toBeCloseTo(0.2 * (22 / 60));
    expect(turnToward(0, 1, 1)).toBeCloseTo(1); // never overshoots
  });

});
