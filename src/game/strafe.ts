// Strafe control (user 05.12., test; the previous control is git tag steuerung-v1, still reachable with ?steuerung=alt):
// the figure always looks along the camera's horizontal view direction, turning the view turns the figure with it,
// WASD move relative to the camera without turning the figure (A/D sideways, S backwards facing forward).
// The camera stays folio's fixed view with his scroll zoom and the middle mouse turning (user 05.12.: a shoulder camera
// shows the unfinished background; no pointer lock, the normal mouse pointer as before).
import * as THREE from 'three/webgpu';

// All numbers of the control (user's spec 05.12.).
export const STRAFE = {
  forwardSpeed: 5.2, // m/s
  sideFactor: 0.85,
  backFactor: 0.65,
  turnRate: 22, // 1/s, the figure follows the camera yaw
};

// yaw: camera yaw, forward = (-sin, 0, -cos); the same convention as folio's view theta.
// Input axes -1..1 to a horizontal move vector of length <= 1 (times the forward speed gives m/s).
export function strafeMove(input: { forward: number; side: number }, yaw: number): THREE.Vector3 {
  const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const f = input.forward * (input.forward < 0 ? STRAFE.backFactor : 1);
  const v = fwd.multiplyScalar(f).addScaledVector(right, input.side * STRAFE.sideFactor);
  return v.lengthSq() > 1 ? v.normalize() : v;
}

export function turnToward(from: number, to: number, dt: number): number {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + d * Math.min(1, dt * STRAFE.turnRate);
}
