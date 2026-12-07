import { describe, expect, it } from 'vitest';
import * as THREE from 'three/webgpu';
import { AIM, STRAFE, headTilt, ringShown, headTurn, moveRing, recapture, strafeMove, turnByMouse, turnToward } from './strafe';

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

describe('aiming with a free ring (user 07.12.)', () => {
  it('the mouse moves the ring freely on screen (user 07.12.)', () => {
    const r = moveRing({ x: 0, y: 0 }, 10, -10);
    expect(r.ring.x).toBeGreaterThan(0); // right
    expect(r.ring.y).toBeGreaterThan(0); // mouse up = ring up
    expect(r.turn).toBe(0); // the figure does not turn inside the free zone
  });
  it('the ring turns figure and camera after half the old way sideways (user 07.12.)', () => {
    expect(AIM.edge).toBe(0.3);
  });

  it('at the edge zone the rest of the movement turns figure and camera', () => {
    const r = moveRing({ x: AIM.edge - 0.01, y: 0 }, 100, 0);
    expect(r.ring.x).toBe(AIM.edge);
    expect(r.turn).toBeGreaterThan(0); // pixels left over for turnByMouse
    expect(r.turn).toBeLessThan(100);
    const l = moveRing({ x: -AIM.edge, y: 0 }, -50, 0);
    expect(l.ring.x).toBe(-AIM.edge);
    expect(l.turn).toBeCloseTo(-50);
  });
  it('the ring is always shown while playing with the mouse captured, not only while carrying (user 07.12.)', () => {
    expect(ringShown({ started: true, locked: true, windowOpen: false })).toBe(true);
    expect(ringShown({ started: true, locked: false, windowOpen: false })).toBe(false); // the own mouse pointer shows
    expect(ringShown({ started: true, locked: true, windowOpen: true })).toBe(false);
    expect(ringShown({ started: false, locked: true, windowOpen: false })).toBe(false);
  });

  it('up and down stop at the screen limits, without turning', () => {
    const r = moveRing({ x: 0, y: 0.5 }, 0, -1e5);
    expect(r.ring.y).toBe(AIM.top);
    expect(r.turn).toBe(0);
    expect(moveRing({ x: 0, y: 0 }, 0, 1e5).ring.y).toBe(-AIM.top);
  });
});

describe('the head follows the ring', () => {
  it('tilts back when the ring is above the figure aim height and forward below it, within limits', () => {
    expect(headTilt(0)).toBeCloseTo(0);
    expect(headTilt(0.3)).toBeLessThan(0); // rotation about x: negative = face up (+Z forward)
    expect(headTilt(-0.3)).toBeGreaterThan(0);
    expect(headTilt(5)).toBeCloseTo(-AIM.headUp);
    expect(headTilt(-5)).toBeCloseTo(AIM.headDown);
  });
  it('turns towards the ring left and right, within limits', () => {
    expect(headTurn(0)).toBeCloseTo(0);
    expect(headTurn(0.3)).toBeLessThan(0); // ring right = head turns right (rotation about y, negative)
    expect(headTurn(-0.3)).toBeGreaterThan(0);
    expect(headTurn(AIM.edge)).toBeCloseTo(-AIM.headSide);
  });
});
