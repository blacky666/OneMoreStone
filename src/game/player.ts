import * as THREE from 'three/webgpu';
import { TUNING } from '../config';
import { makeLook } from '../style/look';
import type { Obstacle } from '../world/nature';
import type { Box, Ladder } from '../world/site';

const STEP = 0.45; // m, highest step the figure walks up (UE default MaxStepHeight)
const HEIGHT = 1.8;

// First-person walker: WASD + mouse look (pointer lock), steps onto stones, climbs ladders. Simple, deterministic
// collision against boxes (placed stones) and circles (rock, trunks).
export class Player {
  readonly camera: THREE.PerspectiveCamera;
  readonly feet = new THREE.Vector3();
  yaw = 0;
  pitch = 0;
  private vy = 0;
  private keys = new Set<string>();
  climbing = false;
  frozen = false; // screenshot views: no gravity, no input
  // The view model: carried stones in two stacks (left) and the pickaxe (right).
  private handStones: THREE.InstancedMesh;
  private pick: THREE.Group;
  private swing = 0;

  constructor(scene: THREE.Scene, aspect: number) {
    this.camera = new THREE.PerspectiveCamera(70, aspect, 0.05, 600);
    scene.add(this.camera);
    window.addEventListener('keydown', (e) => this.keys.add(e.code));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === null) return;
      this.yaw -= e.movementX * 0.0022;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * 0.0022, -1.45, 1.45);
    });

    const stoneGeo = new THREE.BoxGeometry(0.6, 0.3, 0.3);
    this.handStones = new THREE.InstancedMesh(stoneGeo, makeLook({ color: '#cbc5b8', fog: false, dropShadow: false }), 12);
    this.handStones.count = 0;
    this.handStones.frustumCulled = false;
    this.camera.add(this.handStones);

    this.pick = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.55, 0.03), makeLook({ color: '#a8743f', fog: false, dropShadow: false, coreShadow: false }));
    handle.position.y = 0.22;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.34, 5).rotateZ(Math.PI / 2).translate(0.12, 0, 0), makeLook({ color: '#b9bdc4', fog: false, dropShadow: false, coreShadow: false }));
    head.position.y = 0.48;
    this.pick.add(handle, head);
    this.pick.position.set(0.42, -0.58, -0.75);
    this.pick.rotation.set(-0.5, 0.25, -0.25);
    this.camera.add(this.pick);
  }

  get eye(): THREE.Vector3 {
    return this.feet.clone().setY(this.feet.y + TUNING.eyeHeight);
  }

  get forward(): THREE.Vector3 {
    return new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
  }

  swingPick(): void {
    this.swing = 1;
  }

  // Stones in the hands: two stacks side by side, every layer two stones (user 29.11.: "immer in 2 Stapeln").
  setCarried(n: number): void {
    const m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const layer = Math.floor(i / 2);
      const col = i % 2 === 0 ? -0.5 : 0.5;
      // Small and low at the left edge: the user complained in the Unreal version that stones in the hands hid the view.
      m.compose(new THREE.Vector3(-0.5 + col * 0.09, -0.44 + layer * 0.078, -0.8), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, 1.2, 0)), new THREE.Vector3(0.26, 0.26, 0.26));
      this.handStones.setMatrixAt(i, m);
    }
    this.handStones.count = n;
    this.handStones.instanceMatrix.needsUpdate = true;
  }

  // World position where carried stones sit (start of a placing flight / end of a mining flight).
  handPosition(): THREE.Vector3 {
    return new THREE.Vector3(-0.46, -0.38, -0.8).applyMatrix4(this.camera.matrixWorld);
  }

  update(dt: number, boxes: Box[], circles: Obstacle[], ladders: Ladder[]): void {
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const wish = new THREE.Vector3();
    if (this.keys.has('KeyW')) wish.add(fwd);
    if (this.keys.has('KeyS')) wish.sub(fwd);
    if (this.keys.has('KeyD')) wish.add(right);
    if (this.keys.has('KeyA')) wish.sub(right);

    // Ladder: close to its foot line and walking towards the wall climbs it.
    const ladder = ladders.find((l) => {
      if (!l.visible) return false;
      const d = this.feet.clone().sub(l.base).setY(0);
      return d.length() < 0.7 && this.feet.y < l.top - 0.2;
    });
    this.climbing = !!ladder && this.keys.has('KeyW') && fwd.dot(ladder.out) < -0.3;
    if (this.frozen) {
      // camera only
    } else if (this.climbing && ladder) {
      this.feet.y = Math.min(ladder.top, this.feet.y + TUNING.climbSpeed * dt);
      this.vy = 0;
      if (this.feet.y >= ladder.top - 0.05) this.feet.addScaledVector(ladder.out, -0.5); // step off onto the wall
    } else {
      if (wish.lengthSq() > 0) wish.normalize().multiplyScalar(TUNING.moveSpeed * dt);
      this.moveHorizontal(wish, boxes, circles);
      // Gravity and ground (ground plane or the top of a stone below the feet).
      const ground = this.groundBelow(boxes);
      if (this.keys.has('Space') && this.feet.y <= ground + 0.01) this.vy = 4.5;
      this.vy -= 15 * dt;
      this.feet.y += this.vy * dt;
      if (this.feet.y <= ground) {
        this.feet.y = ground;
        this.vy = 0;
      }
    }

    this.camera.position.copy(this.eye);
    this.camera.quaternion.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
    this.camera.updateMatrixWorld();
    this.swing = Math.max(0, this.swing - dt * 4);
    const s = Math.sin(this.swing * Math.PI);
    this.pick.rotation.set(-0.5 - s * 1.1, 0.25, -0.25);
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
