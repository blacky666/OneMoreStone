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

// Aiming (user 07.12.): the mouse moves a small ring freely over the screen, the head looks at it; only when the ring
// reaches the edge zone (|x| = AIM.edge, screen NDC) do figure and camera turn on with the rest of the movement. Up and
// down stop at AIM.top without turning. The ring decides where a block goes. Rates and limits TESTWERT.
export const AIM = {
  distance: 1.2, // m ahead of the chest: the head's rest height on screen (the old fixed aim)
  speed: 0.0025, // NDC per pixel of mouse movement
  edge: 0.3, // NDC: beyond this the figure and camera turn (user 07.12.: half of 0.6)
  top: 0.92, // NDC: up and down limit
  tiltRange: 0.8, // NDC above / below the rest height for the full head tilt
  headUp: 0.5, headDown: 0.35, headSide: 0.6, // rad
};
export function moveRing(ring: { x: number; y: number }, dx: number, dy: number): { ring: { x: number; y: number }; turn: number } {
  let x = ring.x + dx * AIM.speed;
  let turn = 0;
  if (Math.abs(x) > AIM.edge) {
    turn = (x - Math.sign(x) * AIM.edge) / AIM.speed; // pixels left over for turnByMouse
    x = Math.sign(x) * AIM.edge;
  }
  return { ring: { x, y: Math.min(AIM.top, Math.max(-AIM.top, ring.y - dy * AIM.speed)) }, turn };
}
// The ring is the pointer while the mouse is captured (user 07.12.: always, not only while carrying; it also aims the
// mining). With the mouse free the own pointer shows; windows, pause and title screen hide it.
export const ringShown = (s: { started: boolean; locked: boolean; windowOpen: boolean }): boolean => s.started && s.locked && !s.windowOpen;
// Head rotation about x for the ring height above (+) or below (-) the rest height (+Z forward: negative = face up).
export const headTilt = (dy: number): number => (dy >= 0 ? -Math.min(1, dy / AIM.tiltRange) * AIM.headUp : Math.min(1, -dy / AIM.tiltRange) * AIM.headDown);
// Head rotation about y for the ring's x on screen (right = negative).
export const headTurn = (x: number): number => -Math.max(-1, Math.min(1, x / AIM.edge)) * AIM.headSide;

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
