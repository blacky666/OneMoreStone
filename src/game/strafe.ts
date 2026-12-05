// Strafe control (user 05.12., test; the previous control is git tag steuerung-v1, still reachable with ?steuerung=alt):
// with folio's fixed camera the figure always looks exactly at the mouse pointer (the ground point under it, no button;
// user 05.12.: turning by mouse movement turned less than the pointer moved and ran out of screen). W walks towards the
// pointer, A/D sideways around it, S backwards; walking never turns the figure. The view turns with the middle mouse button.
// The camera stays folio's fixed view with his scroll zoom and the middle mouse turning (user 05.12.: a shoulder camera
// shows the unfinished background; no pointer lock, the normal mouse pointer as before).
import * as THREE from 'three/webgpu';

// All numbers of the control (user's spec 05.12.).
export const STRAFE = {
  forwardSpeed: 5.2, // m/s
  sideFactor: 0.85,
  backFactor: 0.65,
  turnRate: 22, // 1/s, the figure turns to the pointer
};

// Input axes -1..1 along the figure's forward/right (unit, horizontal) to a move vector of length <= 1 (times the
// forward speed gives m/s).
export function strafeMove(input: { forward: number; side: number }, forward: THREE.Vector3, right: THREE.Vector3): THREE.Vector3 {
  const fwd = forward.clone();
  const f = input.forward * (input.forward < 0 ? STRAFE.backFactor : 1);
  const v = fwd.multiplyScalar(f).addScaledVector(right, input.side * STRAFE.sideFactor);
  return v.lengthSq() > 1 ? v.normalize() : v;
}

export function turnToward(from: number, to: number, dt: number): number {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + d * Math.min(1, dt * STRAFE.turnRate);
}
