import { describe, expect, it } from 'vitest';
import * as THREE from 'three/webgpu';
import { AIM, STRAFE, aimCursor, headTilt, pitchByMouse, recapture, strafeMove, turnByMouse, turnToward } from './strafe';

describe('strafe controls', () => {
  it('mouse right turns the view right', () => {
    const yaw = turnByMouse(0, 100); // yaw 0 looks along -z
    expect(yaw).toBeCloseTo(-100 * STRAFE.sensitivity);
    expect(-Math.sin(yaw)).toBeGreaterThan(0); // forward turned towards +x = right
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

describe('mouse captured again after a window (user 07.12.)', () => {
  const play = { started: true, paused: false, windowOpen: false, altFree: false, locked: false };
  it('any key or click in the running game captures the mouse again', () => {
    expect(recapture(play, 'KeyW')).toBe(true);
    expect(recapture(play, 'mouse')).toBe(true);
  });
  it('not while a window, the pause or the title screen is open, nor when already captured', () => {
    expect(recapture({ ...play, windowOpen: true }, 'KeyW')).toBe(false);
    expect(recapture({ ...play, paused: true }, 'KeyW')).toBe(false);
    expect(recapture({ ...play, started: false }, 'KeyW')).toBe(false);
    expect(recapture({ ...play, locked: true }, 'KeyW')).toBe(false);
  });
  it('not with Alt (frees the mouse on purpose) and not with Esc (opens the pause)', () => {
    expect(recapture(play, 'AltLeft')).toBe(false);
    expect(recapture({ ...play, altFree: true }, 'KeyW')).toBe(false);
    expect(recapture(play, 'Escape')).toBe(false);
  });
});

describe('aiming with the head (user 07.12.: mouse up and down moves the head, not the camera)', () => {
  it('mouse up raises the aim, mouse down lowers it', () => {
    expect(pitchByMouse(0, -10)).toBeGreaterThan(0);
    expect(pitchByMouse(0, 10)).toBeLessThan(0);
  });
  it('the head stops at its limits', () => {
    expect(pitchByMouse(0, -1e6)).toBe(AIM.up);
    expect(pitchByMouse(0, 1e6)).toBe(AIM.down);
  });
  it('the ring moves up the screen evenly with the aim, also at a steep camera (user 07.12.)', () => {
    const base = { x: 0.1, y: -0.2 }; // the old fixed aim point ahead of the chest, on screen
    expect(aimCursor(base, 0)).toEqual(base);
    const a = aimCursor(base, 0.3), b = aimCursor(base, 0.6), c = aimCursor(base, AIM.up);
    expect(a.x).toBe(base.x);
    expect(b.y - a.y).toBeCloseTo(a.y - base.y);
    expect(c.y).toBeGreaterThan(b.y);
    expect(c.y).toBeLessThanOrEqual(0.95); // stays on screen
    expect(aimCursor(base, AIM.down).y).toBeLessThan(base.y);
  });
});

describe('the head follows the aim', () => {
  it('tilts back when aiming up and forward when aiming down, within its limits', () => {
    expect(headTilt(0)).toBeCloseTo(0);
    expect(headTilt(0.4)).toBeLessThan(0); // rotation about x: negative = face up (+Z forward)
    expect(headTilt(-0.3)).toBeGreaterThan(0);
    expect(headTilt(AIM.up)).toBeCloseTo(-AIM.headUp);
    expect(headTilt(AIM.down)).toBeCloseTo(AIM.headDown);
  });
});
