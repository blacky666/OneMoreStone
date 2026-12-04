import * as THREE from 'three/webgpu';
import { TUNING } from '../config';
import type { Box, Ladder } from '../world/site';

const STEP = 0.45; // m, highest step the figure walks up (UE default MaxStepHeight)
const HEIGHT = 1.8;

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
  pick: THREE.Object3D;
  carry: THREE.InstancedMesh; // stones held in front of the chest
}

// Carried stones: always in two stacks side by side, long side forward, in front of the belly.
export function stackSlot(i: number): THREE.Vector3 {
  const layer = Math.floor(i / 2);
  const side = i % 2 === 0 ? -0.155 : 0.155;
  return new THREE.Vector3(side, 0.9 + layer * 0.31, 0.42);
}

export function showCarry(fig: FigureParts, n: number): void {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  for (let i = 0; i < n; i++) {
    m.compose(stackSlot(i), q, new THREE.Vector3(0.6, 0.3, 0.3));
    fig.carry.setMatrixAt(i, m);
  }
  fig.carry.count = n;
  fig.carry.instanceMatrix.needsUpdate = true;
  fig.pick.visible = n === 0;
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
  private walk = 0;
  private swing = 0;
  onImpact: (() => void) | null = null; // the pick hits at the end of the strike
  carried = 0;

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

  swingPick(): void {
    this.swing = 1;
  }

  // Carried stones: always in two stacks side by side (user 29.11.: "immer in 2 Stapeln"), long side pointing forward,
  // held in front of the belly.
  private stackSlot(i: number): THREE.Vector3 {
    return stackSlot(i);
  }

  setCarried(n: number): void {
    this.carried = n;
    showCarry(this.fig, n);
  }

  // World position where the next carried stone sits / the top stone leaves from.
  handPosition(): THREE.Vector3 {
    return this.stackSlot(Math.max(0, this.carried - 1)).applyMatrix4(this.fig.root.matrixWorld);
  }

  update(dt: number, boxes: Box[], circles: Obstacle[], ladders: Ladder[]): void {
    const theta = this.cameraTheta();
    // camera looks along -(sin θ, cos θ); right = (cos θ, -sin θ)
    const fwd = new THREE.Vector3(-Math.sin(theta), 0, -Math.cos(theta));
    const right = new THREE.Vector3(Math.cos(theta), 0, -Math.sin(theta));
    const wish = new THREE.Vector3();
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) wish.add(fwd);
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) wish.sub(fwd);
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) wish.add(right);
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) wish.sub(right);
    const moving = wish.lengthSq() > 0 && !this.frozen;
    if (moving) {
      wish.normalize();
      const target = Math.atan2(wish.x, wish.z);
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
      this.feet.y = Math.min(ladder.top, this.feet.y + TUNING.climbSpeed * dt);
      this.vy = 0;
      if (this.feet.y >= ladder.top - 0.05) this.feet.addScaledVector(ladder.out, -0.5); // step off onto the wall
    } else {
      const step = moving ? wish.clone().multiplyScalar(TUNING.moveSpeed * dt) : new THREE.Vector3();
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
    this.walk = moving || this.climbing ? this.walk + dt * 9 : this.walk * Math.max(0, 1 - dt * 10);
    const s = Math.sin(this.walk) * (moving || this.climbing ? 0.6 : 0);
    const f = this.fig;
    f.root.position.copy(this.feet);
    f.root.rotation.y = this.yaw; // the model faces +Z (Blender -Y after the glTF export)
    f.legL.rotation.x = s;
    f.legR.rotation.x = -s;
    const before = this.swing;
    this.swing = Math.max(0, this.swing - dt * 1.9); // one strike in ~0.53 s (swing cooldown 0.6 s)
    if (before > 0.08 && this.swing <= 0.08) this.onImpact?.();
    if (this.carried > 0) {
      f.armL.rotation.set(-1.0, 0, -0.22);
      f.armR.rotation.set(-1.0, 0, 0.22);
    } else {
      f.armL.rotation.set(-s * 0.8, 0, 0);
      // pick swing: raise high, strike down
      const k = this.swing;
      const strike = k > 0 ? (k > 0.55 ? -2.6 * (1 - (k - 0.55) / 0.45) : -2.6 + 2.0 * (1 - k / 0.55)) : s * 0.8;
      f.armR.rotation.set(k > 0 ? strike : s * 0.8, 0, 0);
    }
    f.root.updateMatrixWorld(true);
    void facing;
  }

  private overlapsXZ(b: Box, x: number, z: number, r: number): boolean {
    return x + r > b.min.x && x - r < b.max.x && z + r > b.min.z && z - r < b.max.z;
  }

  private groundBelow(boxes: Box[]): number {
    let g = 0;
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
        if (b.max.y - this.feet.y <= STEP) stepTo = Math.max(stepTo, b.max.y);
        else blocked = true;
      }
      for (const c of circles) {
        if (Math.hypot(next.x - c.x, next.z - c.z) < c.r + r && this.feet.y < 2) blocked = true;
      }
      if (!blocked) {
        this.feet[axis] = next[axis];
        this.feet.y = stepTo;
      }
    }
  }
}
