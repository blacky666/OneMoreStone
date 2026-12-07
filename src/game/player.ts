import * as THREE from 'three/webgpu';
import { TUNING } from '../config';
import { surfaceAt, walkable } from './shore';
import { stepCrossed } from '../audio/sfxLogic';
import { STRAFE, strafeMove, turnToward } from './strafe';
import type { Box, Ladder } from '../world/castleSite';
import { TOOLS, type ToolId } from './team';

const STEP = 0.45; // m, highest step the figure walks up (UE default MaxStepHeight)
const HEIGHT = 1.8;

// Pure: whether a step from `cur` to `next` runs into circle c. A figure already inside (a rock regrew on it) may
// always step outwards, so it never gets stuck.
export function circleBlocks(cur: { x: number; z: number }, next: { x: number; z: number }, c: { x: number; z: number; r: number }, radius: number): boolean {
  const dn = Math.hypot(next.x - c.x, next.z - c.z);
  if (dn >= c.r + radius) return false;
  return dn <= Math.hypot(cur.x - c.x, cur.z - c.z);
}

export interface Obstacle {
  x: number;
  z: number;
  r: number;
}

export interface FigureParts {
  root: THREE.Group;
  armL: THREE.Object3D;
  armR: THREE.Object3D;
  legL: THREE.Object3D;
  legR: THREE.Object3D;
  head?: THREE.Object3D; // tilts with the aim (user 07.12.)
  pick: THREE.Object3D;
  axe: THREE.Object3D;
  carry: THREE.InstancedMesh; // stones held in front of the chest
  carryLog: THREE.InstancedMesh; // logs and planks (wood boxes)
}

// Pick strike keyframes over t 0..1 (arm angle around the shoulder, negative = forward/up; lean of the whole figure,
// positive = forward; grip 0..1 how far the hands come together on the handle and the feet spread).
export const STRIKE_END = 0.66; // the pick head hits the rock
export let WRIST_HIT = 1.3; // the wrist snaps the pick head down into the rock
export const setWrist = (w: number): void => void (WRIST_HIT = w);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const wristQ = new THREE.Quaternion();
const ease = (x: number): number => x * x * (3 - 2 * x); // smoothstep
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
// The pick is in the right hand; the free left arm only swings along a little (user 05.12.: 20 %).
// Mouse aiming (user 05.12., test): while the left button is held the figure looks at the ground point under the cursor
// and WASD move relative to that direction (W towards the cursor, S back, A/D sideways). With the cursor on the figure the current facing is kept.
export const AIM_MIN = 0.6; // m, TESTWERT
export function aimAxes(feet: THREE.Vector3, aim: THREE.Vector3, yaw: number): { fwd: THREE.Vector3; right: THREE.Vector3 } {
  const d = new THREE.Vector3(aim.x - feet.x, 0, aim.z - feet.z);
  const fwd = d.length() < AIM_MIN ? new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)) : d.normalize();
  return { fwd, right: new THREE.Vector3(-fwd.z, 0, fwd.x) };
}

// User 05.12.: walking and aiming, then letting go of the button, the figure keeps walking that way (it used to fall
// back to camera-relative WASD at once). The aimed axes stay until no move key is held any more.
type Axes = { fwd: THREE.Vector3; right: THREE.Vector3 };
export class AimMemory {
  private kept: Axes | null = null;

  // aimed: the axes of the held button (null when released); moveKeys: a move key is held
  frame(aimed: Axes | null, moveKeys: boolean): Axes | null {
    if (!moveKeys) this.kept = null;
    else if (aimed) this.kept = { fwd: aimed.fwd.clone(), right: aimed.right.clone() };
    return aimed ?? this.kept;
  }
}

export const FREE_ARM = 0.2;
export function strikeArms(p: { arm: number; grip: number }): { pick: { x: number; z: number }; free: { x: number; z: number } } {
  return { pick: { x: p.arm, z: 0.22 * p.grip }, free: { x: p.arm * FREE_ARM, z: -0.08 * p.grip } };
}

export function strikePose(t: number): { arm: number; lean: number; grip: number; wrist: number } {
  const REST = 0, UP = -2.9, HIT = -1.05, REBOUND = -1.35;
  const W = WRIST_HIT;
  const COCK = -0.6; // wrist cocked at the top: the pick head drops behind the back
  if (t < 0.4) {
    const k = ease(t / 0.4); // wind-up, slows near the top
    return { arm: lerp(REST, UP, k), lean: lerp(0, -0.1, k), grip: k, wrist: COCK * k };
  }
  if (t < 0.48) return { arm: UP, lean: -0.1, grip: 1, wrist: COCK }; // short hold at the top
  if (t < STRIKE_END) {
    const k = ((t - 0.48) / (STRIKE_END - 0.48)) ** 2; // accelerating strike
    return { arm: lerp(UP, HIT, k), lean: lerp(-0.1, 0.16, k), grip: 1, wrist: lerp(COCK, W, k) };
  }
  if (t < 0.76) {
    const k = ease((t - STRIKE_END) / 0.1); // rebound off the rock
    return { arm: lerp(HIT, REBOUND, k), lean: lerp(0.16, 0.1, k), grip: 1, wrist: W };
  }
  const k = ease((t - 0.76) / 0.24); // back to rest
  return { arm: lerp(REBOUND, REST, k), lean: lerp(0.1, 0, k), grip: 1 - k, wrist: W * (1 - k) };
}

// Carried stones: always in two stacks side by side, long side forward, in front of the belly.
export function stackSlot(i: number): THREE.Vector3 {
  const layer = Math.floor(i / 2);
  const side = i % 2 === 0 ? -0.155 : 0.155;
  return new THREE.Vector3(side, 0.9 + layer * 0.31, 0.42);
}

export type CarryShape = 'stone' | 'log' | 'plank';
// Piece sizes in the hands (m): a stone as before; a log a short trunk; a plank a flat board. TESTWERT (own choice).
const CARRY_SIZE: Record<CarryShape, THREE.Vector3> = { stone: new THREE.Vector3(0.6, 0.3, 0.3), log: new THREE.Vector3(0.7, 0.26, 0.26), plank: new THREE.Vector3(0.8, 0.06, 0.28) };

// The tool bar at the bottom (user 06.12.): the tools the team owns with their quality, the one in hand marked.
export function toolBar(owned: Partial<Record<ToolId, number>>, active: ToolId): { id: ToolId; name: string; active: boolean }[] {
  return TOOLS.filter((t) => owned[t.id] !== undefined).map((t) => ({ id: t.id, name: t.names[owned[t.id]!], active: t.id === active }));
}

export function showCarry(fig: FigureParts, n: number, kind: CarryShape = 'stone', tool: ToolId = 'pick'): void {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  const mesh = kind === 'stone' ? fig.carry : fig.carryLog;
  const other = kind === 'stone' ? fig.carryLog : fig.carry;
  const size = CARRY_SIZE[kind];
  for (let i = 0; i < n; i++) {
    const p = stackSlot(i);
    if (kind !== 'stone') p.y = 0.9 + Math.floor(i / 2) * (size.y + 0.01); // stacks as high as the pieces are
    m.compose(p, q, size);
    mesh.setMatrixAt(i, m);
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  other.count = 0;
  fig.pick.visible = n === 0 && tool === 'pick';
  fig.axe.visible = n === 0 && tool === 'axe';
}

// The figure seen from the folio camera: WASD moves relative to the fixed camera angle, the figure turns towards its
// walking direction. Steps onto stones, climbs ladders. Simple, deterministic collision against boxes (placed stones)
// and circles (rock, trunks).
export class Player {
  readonly feet = new THREE.Vector3();
  yaw = 0; // facing, radians around +Y (0 = +Z)
  private vy = 0;
  private keys = new Set<string>();
  climbing = false;
  frozen = false;
  blocked = false; // a window is open: no walking
  depthAt: ((x: number, z: number) => number) | null = null; // painted water depth 0..1 (shore, ponds, river)
  bridgeAt: ((x: number, z: number) => number | null) | null = null; // walking height on the bridge
  aim: THREE.Vector3 | null = null;
  private aimMemory = new AimMemory(); // left button held: ground point under the cursor; the figure looks there, WASD relative to it
  moveSpeed: number = TUNING.moveSpeed;
  climbSpeed: number = TUNING.climbSpeed;
  private walk = 0;
  private swing = 0;
  posedStrike: number | null = null; // screenshot hook: hold the strike at this t
  onImpact: (() => void) | null = null; // the pick hits at the end of the strike
  onStep: ((climbing: boolean) => void) | null = null; // a foot touches down (or a hand grips the next rung)
  carried = 0;
  strafe = false; // strafe control (strafe.ts): the figure looks along lookYaw, WASD relative to it
  lookYaw = 0; // strafe: the figure's look direction in the camera convention, forward = -(sin, 0, cos); the mouse turns it

  constructor(readonly fig: FigureParts, private cameraTheta: () => number) {
    window.addEventListener('keydown', (e) => this.keys.add(e.code));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  get chest(): THREE.Vector3 {
    return this.feet.clone().setY(this.feet.y + 1.2);
  }

  get eye(): THREE.Vector3 {
    return this.feet.clone().setY(this.feet.y + TUNING.eyeHeight);
  }

  // Turn towards a point (when working on the rock or a wall).
  face(p: THREE.Vector3): void {
    this.yaw = Math.atan2(p.x - this.feet.x, p.z - this.feet.z);
  }

  // Turn the pick around the arm's shoulder axis, through the grip.
  private setWrist(w: number): void {
    const pick = this.fig.pick;
    const base = (pick.userData.baseQ ??= pick.quaternion.clone()) as THREE.Quaternion;
    pick.quaternion.copy(wristQ.setFromAxisAngle(X_AXIS, w).multiply(base));
  }

  // Strike progress 0..1 for co-op poses, -1 when not striking.
  get strikeT(): number {
    return this.swing > 0 ? 1 - this.swing : -1;
  }

  swingPick(): void {
    this.swing = 1;
  }

  // Carried stones: always in two stacks side by side (user 29.11.: "immer in 2 Stapeln"), long side pointing forward,
  // held in front of the belly.
  private stackSlot(i: number): THREE.Vector3 {
    return stackSlot(i);
  }

  tool: ToolId = 'pick'; // in the right hand while the hands are empty (switched by the target, user 06.12.)

  setCarried(n: number, kind: CarryShape = 'stone'): void {
    this.carried = n;
    showCarry(this.fig, n, kind, this.tool);
  }

  // World position where the next carried stone sits / the top stone leaves from.
  handPosition(): THREE.Vector3 {
    return this.stackSlot(Math.max(0, this.carried - 1)).applyMatrix4(this.fig.root.matrixWorld);
  }

  update(dt: number, boxes: Box[], circles: Obstacle[], ladders: Ladder[]): void {
    const moveKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].some((k) => this.keys.has(k));
    // strafe: the middle button turns only the camera, the standing figure keeps its look; walking again takes the
    // camera direction (user 05.12.: W is always up on the screen, otherwise the control is turned around)
    if (this.strafe && moveKeys && !this.frozen && !this.blocked) this.lookYaw = this.cameraTheta();
    const theta = this.strafe ? this.lookYaw : this.cameraTheta();
    // camera looks along -(sin θ, cos θ); right = (cos θ, -sin θ)
    let fwd = new THREE.Vector3(-Math.sin(theta), 0, -Math.cos(theta));
    let right = new THREE.Vector3(Math.cos(theta), 0, -Math.sin(theta));
    const axes = this.strafe ? null : this.aimMemory.frame(this.aim ? aimAxes(this.feet, this.aim, this.yaw) : null, moveKeys);
    if (axes) ({ fwd, right } = axes);
    const key = (a: string, b: string): number => (this.keys.has(a) || this.keys.has(b) ? 1 : 0);
    const input = { forward: key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown'), side: key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft') };
    let wish = new THREE.Vector3();
    let speed = this.moveSpeed;
    if (this.strafe) {
      // speeds per axis, length <= 1; the workshop's Lauftempo upgrades scale the forward speed by their ratio to the base
      wish = strafeMove(input, fwd, right);
      speed = STRAFE.forwardSpeed * (this.moveSpeed / TUNING.moveSpeed);
    } else {
      wish.addScaledVector(fwd, input.forward).addScaledVector(right, input.side);
    }
    const moving = wish.lengthSq() > 0 && !this.frozen && !this.blocked;
    if (moving && !this.strafe) wish.normalize();
    // with mouse aiming the figure always turns to the cursor (also standing, walking back or sideways)
    const turnTo = this.aim && !this.frozen && !this.blocked ? fwd : moving ? wish : null;
    if (this.strafe) {
      if (!this.frozen) this.yaw = turnToward(this.yaw, Math.atan2(fwd.x, fwd.z), dt); // fwd = look forward
    } else if (turnTo) {
      const target = Math.atan2(turnTo.x, turnTo.z);
      let d = target - this.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 12);
    }
    const facing = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));

    // Ladder: close to its foot line and walking towards the wall climbs it.
    const ladder = ladders.find((l) => {
      if (!l.visible) return false;
      const d = this.feet.clone().sub(l.base).setY(0);
      return d.length() < 0.8 && this.feet.y < l.top - 0.2;
    });
    this.climbing = !!ladder && moving && wish.dot(ladder.out) < -0.3;
    if (this.frozen) {
      // no movement
    } else if (this.climbing && ladder) {
      this.yaw = Math.atan2(-ladder.out.x, -ladder.out.z);
      this.feet.y = Math.min(ladder.top, this.feet.y + this.climbSpeed * dt);
      this.vy = 0;
      if (this.feet.y >= ladder.top - 0.05) this.feet.addScaledVector(ladder.out, -0.5); // step off onto the wall
    } else {
      const step = moving ? wish.clone().multiplyScalar(speed * dt) : new THREE.Vector3();
      this.moveHorizontal(step, boxes, circles);
      const ground = this.groundBelow(boxes);
      if (this.keys.has('Space') && this.feet.y <= ground + 0.01) this.vy = 4.5;
      this.vy -= 15 * dt;
      this.feet.y += this.vy * dt;
      if (this.feet.y <= ground) {
        this.feet.y = ground;
        this.vy = 0;
      }
    }

    // Pose: walk cycle, arms hold stones or swing the pick.
    const prevWalk = this.walk;
    this.walk = moving || this.climbing ? this.walk + dt * 9 : this.walk * Math.max(0, 1 - dt * 10);
    if ((moving || this.climbing) && stepCrossed(prevWalk, this.walk)) this.onStep?.(this.climbing);
    const s = Math.sin(this.walk) * (moving || this.climbing ? 0.6 : 0);
    const f = this.fig;
    f.root.position.copy(this.feet);
    f.root.rotation.y = this.yaw; // the model faces +Z (Blender -Y after the glTF export)
    f.legL.rotation.x = s;
    f.legR.rotation.x = -s;
    // Pick strike (user 05.12.: the old one-arm linear swing looked robotic). Both hands on the handle; phases over
    // the strike time t 0..1: wind-up over the head with the body leaning back, a short hold, a fast accelerating
    // strike with the body leaning in and a lunge, a small rebound, then back to rest. Impact at the end of the strike.
    const before = this.swing;
    this.swing = this.posedStrike !== null ? 1 - this.posedStrike : Math.max(0, this.swing - dt * 1.9); // one strike in ~0.53 s (swing cooldown 0.6 s)
    const tBefore = 1 - before;
    const t = 1 - this.swing;
    if (before > 0 && tBefore < STRIKE_END && t >= STRIKE_END) this.onImpact?.();
    f.root.rotation.order = 'YXZ'; // lean in the figure's own frame, then turn
    f.root.rotation.x = 0;
    if (this.carried > 0) {
      f.armL.rotation.set(-1.0, 0, -0.22);
      f.armR.rotation.set(-1.0, 0, 0.22);
    } else if (this.swing > 0) {
      const p = strikePose(t);
      this.setWrist(p.wrist);
      const a = strikeArms(p);
      f.armR.rotation.set(a.pick.x, 0, a.pick.z);
      f.armL.rotation.set(a.free.x, 0, a.free.z);
      f.root.rotation.x = p.lean;
      f.legL.rotation.x = -0.35 * p.grip; // lunge: left foot forward, right foot back
      f.legR.rotation.x = 0.25 * p.grip;
    } else {
      f.armL.rotation.set(-s * 0.8, 0, 0);
      f.armR.rotation.set(s * 0.8, 0, 0);
    }
    if (this.swing <= 0) this.setWrist(0);
    f.root.updateMatrixWorld(true);
    void facing;
  }

  private overlapsXZ(b: Box, x: number, z: number, r: number): boolean {
    return x + r > b.min.x && x - r < b.max.x && z + r > b.min.z && z - r < b.max.z;
  }

  private groundBelow(boxes: Box[]): number {
    const { x, z } = this.feet;
    let g = this.depthAt ? surfaceAt(this.depthAt(x, z), this.bridgeAt?.(x, z) ?? null, this.feet.y) : 0;
    for (const b of boxes) {
      if (b.max.y <= this.feet.y + 0.05 && this.overlapsXZ(b, this.feet.x, this.feet.z, TUNING.playerRadius * 0.6)) g = Math.max(g, b.max.y);
    }
    return g;
  }

  private moveHorizontal(delta: THREE.Vector3, boxes: Box[], circles: Obstacle[]): void {
    const r = TUNING.playerRadius;
    for (const axis of ['x', 'z'] as const) {
      if (delta[axis] === 0) continue;
      const next = this.feet.clone();
      next[axis] += delta[axis];
      let blocked = false;
      let stepTo = this.feet.y;
      for (const b of boxes) {
        if (!this.overlapsXZ(b, next.x, next.z, r)) continue;
        if (b.max.y <= this.feet.y + 0.01 || b.min.y >= this.feet.y + HEIGHT) continue;
        if (this.overlapsXZ(b, this.feet.x, this.feet.z, r * 0.5)) continue; // a block landed on the figure: let it walk out
        if (b.max.y - this.feet.y <= STEP) stepTo = Math.max(stepTo, b.max.y);
        else blocked = true;
      }
      for (const c of circles) {
        if (this.feet.y < 2 && circleBlocks(this.feet, next, c, r)) blocked = true;
      }
      // no walking into the water, except over the bridge
      if (this.depthAt && !walkable(this.depthAt(next.x, next.z), this.bridgeAt?.(next.x, next.z) ?? null, this.feet.y)) blocked = true;
      if (!blocked) {
        this.feet[axis] = next[axis];
        this.feet.y = stepTo;
      }
    }
  }
}
