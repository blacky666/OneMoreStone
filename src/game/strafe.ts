// Strafe control (user 05.12., test; the previous control is git tag steuerung-v1, still reachable with ?steuerung=alt):
// the mouse is captured (pointer lock) from the click on the start screen on; its movement turns folio's fixed camera
// (with his scroll zoom) and the figure with it. The figure looks along its look yaw, W walks that way, A/D sideways,
// S backwards; walking never turns the figure. Dragging with the middle button turns only the camera around the figure
// (user 05.12.), the figure keeps its direction. Esc releases the mouse (browser rule), a click into the
// game captures it again; open windows release it.
import * as THREE from 'three/webgpu';

// All numbers of the control (user's spec 05.12.).
export const STRAFE = {
  sensitivity: 0.0028, // rad per pixel of mouse movement (user's spec, first version)
  forwardSpeed: 5.2, // m/s
  sideFactor: 0.85,
  backFactor: 0.65,
  turnRate: 22, // 1/s, the figure follows the view
};

// yaw = folio's view theta (camera forward = -(sin, 0, cos)); mouse right turns right.
export const turnByMouse = (yaw: number, dx: number): number => yaw - dx * STRAFE.sensitivity;

// Aiming with the head (user 07.12.): mouse up and down tilts the head, the camera stays. The ring starts at the old
// fixed aim (AIM.distance ahead of the chest) and moves up the screen evenly with the pitch: a point tilting up in front
// of the chest would stall on screen under the steep folio camera. Limits and rates TESTWERT.
export const AIM = { up: 1.15, down: -0.6, distance: 1.2, screen: 0.75, headUp: 0.5, headDown: 0.35 }; // rad, rad, m, NDC per rad, rad, rad
export const pitchByMouse = (pitch: number, dy: number): number => Math.min(AIM.up, Math.max(AIM.down, pitch - dy * STRAFE.sensitivity));
// Head rotation about x for an aim pitch (+Z forward: negative = face up), the aim range mapped onto the head's range.
export const headTilt = (pitch: number): number => (pitch >= 0 ? -(pitch / AIM.up) * AIM.headUp : (pitch / AIM.down) * AIM.headDown);
export function aimCursor(base: { x: number; y: number }, pitch: number): { x: number; y: number } {
  return { x: base.x, y: Math.min(0.95, base.y + pitch * AIM.screen) };
}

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

// Pointer lock: tracked only through 'pointerlockchange'; a refused request (e.g. right after Esc) is caught, the next
// click tries again.
export class PointerLock {
  locked = false;

  constructor(private canvas: HTMLCanvasElement, onMove: (dx: number, middle: boolean, dy: number) => void) {
    document.addEventListener('pointerlockchange', () => (this.locked = document.pointerLockElement === canvas));
    document.addEventListener('mousemove', (e) => this.locked && onMove(e.movementX, (e.buttons & 4) !== 0, e.movementY));
  }

  lock(): void {
    try {
      (this.canvas.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {});
    } catch {
      // refused; the next click tries again
    }
  }

  unlock(): void {
    if (this.locked) document.exitPointerLock();
  }
}

// After a window (Bauhütte, settings, Zunftbrief, inside view ...) the mouse must be captured again without an extra
// click (user 07.12.). The browser only captures on a real input, and Esc does not count: so the first key or click in
// the running game captures it. Not with Alt (frees the mouse on purpose) or Esc (opens the pause).
export interface CaptureState {
  started: boolean;
  paused: boolean;
  windowOpen: boolean;
  altFree: boolean;
  locked: boolean;
}

export function recapture(s: CaptureState, input: string): boolean {
  if (input.startsWith('Alt') || input === 'Escape') return false;
  return s.started && !s.paused && !s.windowOpen && !s.altFree && !s.locked;
}
