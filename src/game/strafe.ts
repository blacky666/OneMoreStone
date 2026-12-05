// Strafe control (user 05.12., test; the previous control is git tag steuerung-v1, still reachable with ?steuerung=alt):
// the mouse movement turns folio's fixed camera and the figure with it, as with a captured mouse, but the pointer stays
// free and visible (user 05.12.: no pointer lock). One screen width of mouse travel is one full turn, so a 360° turn
// always fits on the screen (user 05.12.: the figure turned less than the pointer moved). The figure always looks along the view, W walks away from the camera,
// A/D sideways, S backwards; walking never turns the figure.
// The camera stays folio's fixed view with his scroll zoom and the middle mouse turning (user 05.12.: a shoulder camera
// shows the unfinished background; no pointer lock, the normal mouse pointer as before).
import * as THREE from 'three/webgpu';

// All numbers of the control (user's spec 05.12.).
export const STRAFE = {
  pixelsPerTurn: (): number => innerWidth, // mouse travel for 360°
  forwardSpeed: 5.2, // m/s
  sideFactor: 0.85,
  backFactor: 0.65,
  turnRate: 22, // 1/s, the figure follows the view
};

// yaw = folio's view theta (camera forward = -(sin, 0, cos)); mouse right turns right.
export const turnByMouse = (yaw: number, dx: number, pixelsPerTurn = STRAFE.pixelsPerTurn()): number => yaw - (dx / pixelsPerTurn) * Math.PI * 2;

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
