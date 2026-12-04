import * as THREE from 'three/webgpu';
import { color, sin, time, vec3 } from 'three/tsl';
import { TUNING } from '../config';
import { BuildState, type BuildingJson } from '../game/buildState';

// Blender (x right, y back, z up) -> three (x right, y up, z towards the viewer).
export function fromBlender(v: readonly number[]): THREE.Vector3 {
  return new THREE.Vector3(v[0], v[2], -v[1]);
}

export interface Box {
  min: THREE.Vector3;
  max: THREE.Vector3;
}

export interface Ladder {
  base: THREE.Vector3; // foot, on the ground
  out: THREE.Vector3; // horizontal, away from the wall
  top: number; // height of the top rung
  visible: boolean; // the wall behind it reached eye height
  group: THREE.Group;
}

// The building: placed stones, ghosts of the placeable ones, the highlighted target, ladders.
export class Site {
  readonly state: BuildState;
  readonly transforms: THREE.Matrix4[] = [];
  readonly centers: THREE.Vector3[] = [];
  readonly boxes: Box[] = [];
  readonly ladders: Ladder[] = [];
  private placedMesh: THREE.InstancedMesh;
  private ghostMesh: THREE.InstancedMesh;
  private highlightMesh: THREE.Mesh;
  private shown: boolean[];
  private ghostKey = '';

  constructor(scene: THREE.Scene, readonly building: BuildingJson, geo: THREE.BufferGeometry, stoneMat: THREE.Material, private woodMat: THREE.Material) {
    this.state = new BuildState(building);
    const [sl, sd, sh] = building.stone_size;
    for (const s of building.slots) {
      const x = fromBlender(s.axis_x).normalize();
      const up = fromBlender(s.axis_z).normalize();
      const z = new THREE.Vector3().crossVectors(x, up).normalize();
      const size = new THREE.Vector3(sl * s.scale[0], sh * s.scale[2], sd * s.scale[1]);
      const pos = fromBlender(s.pos);
      const basis = new THREE.Matrix4().makeBasis(x, up, z);
      const m = new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromRotationMatrix(basis), size);
      this.transforms.push(m);
      this.centers.push(pos);
      // Collision: the oriented stone's world bounds (walls run along x or z; roof slabs are only reached from below).
      const half = new THREE.Box3(new THREE.Vector3(-0.5, -0.5, -0.5), new THREE.Vector3(0.5, 0.5, 0.5)).applyMatrix4(m);
      this.boxes.push({ min: half.min, max: half.max });
    }
    // Unit stone (public/models/stone.glb, palette coloured), scaled per slot.
    this.placedMesh = new THREE.InstancedMesh(geo, stoneMat, building.slots.length);
    this.placedMesh.count = 0;
    this.placedMesh.castShadow = true;
    this.placedMesh.receiveShadow = true;
    scene.add(this.placedMesh);

    const ghostMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    ghostMat.colorNode = vec3(1, 1, 1);
    ghostMat.opacityNode = sin(time.mul(2.5)).mul(0.06).add(0.2);
    this.ghostMesh = new THREE.InstancedMesh(geo, ghostMat, building.slots.length);
    this.ghostMesh.count = 0;
    scene.add(this.ghostMesh);

    const hl = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    hl.colorNode = color('#ffd166').mul(1.6);
    hl.opacityNode = sin(time.mul(6)).mul(0.15).add(0.55);
    this.highlightMesh = new THREE.Mesh(geo, hl);
    this.highlightMesh.visible = false;
    scene.add(this.highlightMesh);

    this.shown = building.slots.map(() => false);
    this.addLadders(scene);
  }

  private addLadders(scene: THREE.Scene): void {
    const wood = this.woodMat;
    for (const d of this.building.docks.filter((k) => k.type === 'ladder')) {
      const base = fromBlender(d.pos);
      const out = fromBlender(d.dir).setY(0).normalize();
      const top = d.top_height + 0.6;
      const g = new THREE.Group();
      g.visible = false;
      const ladder: Ladder = { base, out, top, visible: false, group: g };
      this.ladders.push(ladder);
      const rail = new THREE.BoxGeometry(0.07, top, 0.07);
      for (const sx of [-0.25, 0.25]) {
        const m = new THREE.Mesh(rail, wood);
        m.position.set(sx, top / 2, 0);
        m.castShadow = true;
        g.add(m);
      }
      const rung = new THREE.BoxGeometry(0.5, 0.05, 0.05);
      for (let y = 0.3; y < top; y += 0.3) {
        const m = new THREE.Mesh(rung, wood);
        m.position.set(0, y, 0);
        g.add(m);
      }
      g.position.copy(base);
      g.lookAt(base.clone().add(out));
      scene.add(g);
    }
  }

  // A stone becomes visible (on landing of its flight).
  show(slot: number): void {
    if (this.shown[slot]) return;
    this.shown[slot] = true;
    this.rebuildPlaced();
  }

  // After a full state load: everything placed is shown at once.
  showAll(): void {
    this.state.placed.forEach((p, i) => (this.shown[i] = p));
    this.rebuildPlaced();
  }

  // A ladder appears once the wall piece behind it reaches eye height (from the ground it is no longer reachable).
  private updateLadders(): void {
    for (const l of this.ladders) {
      let top = 0;
      this.shown.forEach((s, i) => {
        if (!s) return;
        const d = this.centers[i].clone().sub(l.base).setY(0);
        const across = d.dot(l.out);
        const along = Math.abs(d.x * l.out.z - d.z * l.out.x);
        if (along < 0.7 && across < 0 && across > -1.2) top = Math.max(top, this.centers[i].y);
      });
      l.visible = top >= TUNING.eyeHeight;
      l.group.visible = l.visible;
    }
  }

  isShown(slot: number): boolean {
    return this.shown[slot];
  }

  private rebuildPlaced(): void {
    let n = 0;
    this.shown.forEach((s, i) => {
      if (s) this.placedMesh.setMatrixAt(n++, this.transforms[i]);
    });
    this.placedMesh.count = n;
    this.placedMesh.instanceMatrix.needsUpdate = true;
    this.placedMesh.computeBoundingSphere();
    this.updateLadders();
  }

  // Ghosts of the placeable slots (refreshed when the placed set changes).
  updateGhosts(): void {
    const key = `${this.state.count}`;
    if (key === this.ghostKey) return;
    this.ghostKey = key;
    let n = 0;
    const shrink = new THREE.Matrix4().makeScale(0.97, 0.97, 0.97);
    this.state.placed.forEach((_, i) => {
      if (this.state.isPlaceable(i)) this.ghostMesh.setMatrixAt(n++, this.transforms[i].clone().multiply(shrink));
    });
    this.ghostMesh.count = n;
    this.ghostMesh.instanceMatrix.needsUpdate = true;
    this.ghostMesh.computeBoundingSphere();
  }

  // Placeable slot closest to the view ray within reach (same rule as AOMSBuildSite::FindTargetSlot).
  findTarget(origin: THREE.Vector3, dir: THREE.Vector3, reach: number = TUNING.reach): number {
    let best = -1;
    let bestScore = Infinity;
    const to = new THREE.Vector3();
    this.centers.forEach((c, i) => {
      if (!this.state.isPlaceable(i)) return;
      to.subVectors(c, origin);
      const along = to.dot(dir);
      if (along < 0 || along > reach + TUNING.pickRadius) return;
      const off = to.clone().addScaledVector(dir, -along).length();
      if (off > TUNING.pickRadius) return;
      const score = off + along * 0.05;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    });
    return best;
  }

  // Third-person aiming: the placeable slot nearest to the cursor ray whose centre is within reach of the figure.
  findTargetFromCursor(origin: THREE.Vector3, dir: THREE.Vector3, chest: THREE.Vector3, reach: number = TUNING.reach): number {
    let best = -1;
    let bestOff = Infinity;
    const to = new THREE.Vector3();
    this.centers.forEach((c, i) => {
      if (!this.state.isPlaceable(i)) return;
      if (c.distanceTo(chest) > reach + TUNING.pickRadius) return;
      to.subVectors(c, origin);
      const along = to.dot(dir);
      const off = to.addScaledVector(dir, -along).length();
      if (off < bestOff && off < 0.8) {
        bestOff = off;
        best = i;
      }
    });
    return best;
  }

  setHighlight(slot: number): void {
    this.highlightMesh.visible = slot >= 0;
    if (slot >= 0) {
      this.transforms[slot].decompose(this.highlightMesh.position, this.highlightMesh.quaternion, this.highlightMesh.scale);
      this.highlightMesh.scale.multiplyScalar(1.03);
    }
  }
}
