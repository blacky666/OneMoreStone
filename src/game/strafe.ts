// Strafe control (user 05.12., test; the previous control is git tag steuerung-v1, still reachable with ?steuerung=alt):
// the figure always looks along the camera's horizontal view direction, the mouse turns camera and figure together,
// WASD move relative to the camera without turning the figure (A/D sideways, S backwards facing forward).
// Click into the canvas captures the mouse (pointer lock), Esc releases it.
import * as THREE from 'three/webgpu';

const DEG = Math.PI / 180;

// All numbers of the control (user's spec 05.12.).
export const STRAFE = {
  sensitivity: 0.0028, // rad per pixel, yaw and pitch
  pitchMin: -9 * DEG, // camera elevation above the pivot: negative = below it, looking up
  pitchMax: 69 * DEG,
  pitchStart: 20 * DEG, // TESTWERT
  pivotHeight: 1.6, // m above the feet
  shoulder: 0.55, // m to the right
  distance: 3.8, // m behind the pivot
  fov: 70, // deg, TESTWERT (from the user's first draft; folio's 25 deg shows only a part of the figure at 3.8 m)
  forwardSpeed: 5.2, // m/s
  sideFactor: 0.85,
  backFactor: 0.65,
  turnRate: 22, // 1/s, the figure follows the camera yaw
};

export interface Look {
  yaw: number; // camera yaw, forward = (-sin, 0, -cos); same convention as folio's view theta
  pitch: number;
}

export function applyMouse(look: Look, dx: number, dy: number): Look {
  const pitch = THREE.MathUtils.clamp(look.pitch + dy * STRAFE.sensitivity, STRAFE.pitchMin, STRAFE.pitchMax);
  return { yaw: look.yaw - dx * STRAFE.sensitivity, pitch };
}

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

export function cameraPose(feet: THREE.Vector3, yaw: number, pitch: number): { position: THREE.Vector3; pivot: THREE.Vector3 } {
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const pivot = feet.clone().setY(feet.y + STRAFE.pivotHeight).addScaledVector(right, STRAFE.shoulder);
  const back = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  return { position: pivot.clone().addScaledVector(back, STRAFE.distance), pivot };
}

// Pointer lock and the centre icon.
export class StrafeMouse {
  locked = false;
  look: Look;

  constructor(private canvas: HTMLCanvasElement, yaw: number, private canLock: () => boolean, onTurn: () => void) {
    this.look = { yaw, pitch: STRAFE.pitchStart };
    const icon = document.getElementById('crosshair')!;
    canvas.addEventListener('click', () => {
      if (!this.locked && this.canLock()) this.lock();
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      icon.style.display = this.locked ? 'block' : 'none';
    });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.look = applyMouse(this.look, e.movementX, e.movementY);
      onTurn();
    });
  }

  lock(): void {
    try {
      (this.canvas.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {});
    } catch {
      // the browser refused (e.g. right after Esc); the next click tries again
    }
  }

  unlock(): void {
    if (this.locked) document.exitPointerLock();
  }
}
