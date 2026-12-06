// The whole castle on the build site (concept "Bauplätze und Baupläne"): every block of all 13 buildings, one
// InstancedMesh per material, a faint outline of everything still unbuilt, glowing slots where the carried material can
// go now, a site fence around the current building and glowing dots leading to it while it is untouched.
// Replaces site.ts (one building from the Unreal prototype).
import * as THREE from 'three/webgpu';
import { attribute, color, float, sin, time, vec3 } from 'three/tsl';
import { BLOCK, MAP, TUNING } from '../config';
import { MATERIAL, blockCenter, blockMatrix, footprint, type BuildingPlan, type Castle, type MaterialId } from '../game/blueprint';
import type { Construction } from '../game/construction';
import { MeshDefaultMaterial } from '../folio/material';

export interface Box {
  min: THREE.Vector3;
  max: THREE.Vector3;
}

export interface Ladder {
  base: THREE.Vector3; // foot, on the ground
  out: THREE.Vector3; // horizontal, away from the wall
  top: number; // height of the top rung (m)
  visible: boolean; // the wall behind it reached eye height
  group: THREE.Group;
  building: number;
}

type LadderSpot = { x: number; z: number; yaw: number; top: number };
const CHEST = 1.2; // m, Player.chest above the feet

// Pure: whether each block's centre can be reached from the ground outside the footprint or from a ladder top (same
// distance rule as findTarget: chest to centre within reach + pickRadius).
export function reachable(plan: BuildingPlan, ladders: readonly LadderSpot[]): boolean[] {
  const f = footprint(plan);
  const lim = TUNING.reach + TUNING.pickRadius;
  return plan.blocks.map((b) => {
    const c = blockCenter(b);
    const inside = c.x > f.minX && c.x < f.maxX && c.z > f.minZ && c.z < f.maxZ;
    const dh = inside ? Math.min(c.x - f.minX, f.maxX - c.x, c.z - f.minZ, f.maxZ - c.z) : 0;
    if (Math.hypot(dh, Math.max(0, c.y - CHEST)) <= lim) return true;
    return ladders.some((l) => Math.hypot(c.x - l.x * BLOCK, c.y - (l.top * BLOCK + CHEST), c.z - l.z * BLOCK) <= lim);
  });
}

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

interface Slot {
  mesh: THREE.InstancedMesh;
  k: number; // instance index in the mesh of its material
}

export class CastleSite {
  readonly ladders: Ladder[] = [];
  private matrices: THREE.Matrix4[][];
  private centers: THREE.Vector3[][];
  private slots: Slot[][];
  private shown: boolean[][];
  private ghost: THREE.InstancedMesh;
  private ghostIndex: number[][]; // building, block -> instance in ghost
  private glow: THREE.InstancedMesh;
  private highlight: THREE.Mesh;
  private fence = new THREE.Group();
  private path: THREE.InstancedMesh;
  private boxCache: Box[] | null = null;
  private key = '';
  private fenceFor = 0;
  private unit = new THREE.BoxGeometry(1, 1, 1);

  constructor(private scene: THREE.Scene, readonly castle: Castle, readonly construction: Construction, private assets: { stoneGeo: THREE.BufferGeometry; palette: THREE.Material; wood: THREE.Material }) {
    this.matrices = castle.buildings.map((p) => p.blocks.map((b) => blockMatrix(b)));
    this.centers = castle.buildings.map((p) => p.blocks.map((b) => {
      const c = blockCenter(b);
      return new THREE.Vector3(c.x, c.y, c.z);
    }));
    this.shown = castle.buildings.map((p) => p.blocks.map(() => false));

    // One mesh per material; the block colour comes from the plan as a per-instance attribute (sRGB -> linear).
    const counts = new Map<MaterialId, number>();
    for (const p of castle.buildings) for (const b of p.blocks) counts.set(b.m, (counts.get(b.m) ?? 0) + 1);
    const meshes = new Map<MaterialId, { mesh: THREE.InstancedMesh; colors: Float32Array; n: number }>();
    const mat = new MeshDefaultMaterial({ colorNode: attribute('blockColor', 'vec3') });
    for (const [m, n] of counts) {
      const geo = (MATERIAL[m].kind === 'stone' ? assets.stoneGeo : this.unit).clone();
      const colors = new Float32Array(n * 3);
      geo.setAttribute('blockColor', new THREE.InstancedBufferAttribute(colors, 3));
      const mesh = new THREE.InstancedMesh(geo, mat, n);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false; // instances are spread over the whole castle
      scene.add(mesh);
      meshes.set(m, { mesh, colors, n: 0 });
    }
    const col = new THREE.Color();
    this.slots = castle.buildings.map((p) =>
      p.blocks.map((b) => {
        const e = meshes.get(b.m)!;
        const k = e.n++;
        e.mesh.setMatrixAt(k, ZERO);
        col.setStyle(b.c);
        e.colors.set([col.r, col.g, col.b], k * 3);
        return { mesh: e.mesh, k };
      }),
    );

    // Faint outline of every block still to build (concept: "blasser Umriss").
    const total = castle.buildings.reduce((s, p) => s + p.blocks.length, 0);
    const ghostMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    ghostMat.colorNode = vec3(1, 1, 1);
    ghostMat.opacityNode = float(0.07); // TESTWERT
    this.ghost = new THREE.InstancedMesh(this.unit, ghostMat, total);
    this.ghost.frustumCulled = false;
    let g = 0;
    this.ghostIndex = castle.buildings.map((_, bi) => this.matrices[bi].map((m) => (this.ghost.setMatrixAt(g, m), g++)));
    scene.add(this.ghost);

    // Glowing slots: pulsing like the old ghosts.
    const glowMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    glowMat.colorNode = vec3(1, 1, 1);
    glowMat.opacityNode = sin(time.mul(2.5)).mul(0.06).add(0.24);
    this.glow = new THREE.InstancedMesh(this.unit, glowMat, TUNING.placeWindow * 8);
    this.glow.count = 0;
    this.glow.frustumCulled = false;
    scene.add(this.glow);

    const hl = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    hl.colorNode = color('#ffd166').mul(1.6);
    hl.opacityNode = sin(time.mul(6)).mul(0.15).add(0.55);
    this.highlight = new THREE.Mesh(this.unit, hl);
    this.highlight.visible = false;
    scene.add(this.highlight);

    const dotMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    dotMat.colorNode = color('#ffd166').mul(1.4);
    dotMat.opacityNode = sin(time.mul(3)).mul(0.2).add(0.7);
    this.path = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 10, 6), dotMat, 200);
    this.path.count = 0;
    this.path.frustumCulled = false;
    scene.add(this.path);
    scene.add(this.fence);

    this.addLadders();
    this.update();
  }

  private addLadders(): void {
    for (const [bs, list] of Object.entries(TUNING.ladders)) {
      for (const d of list) {
        const base = new THREE.Vector3(d.x * BLOCK, 0, d.z * BLOCK);
        const out = new THREE.Vector3(Math.sin(d.yaw), 0, Math.cos(d.yaw));
        const top = d.top * BLOCK + 0.6;
        const grp = new THREE.Group();
        grp.visible = false;
        const rail = new THREE.BoxGeometry(0.07, top, 0.07);
        for (const sx of [-0.25, 0.25]) {
          const m = new THREE.Mesh(rail, this.assets.wood);
          m.position.set(sx, top / 2, 0);
          m.castShadow = true;
          grp.add(m);
        }
        const rung = new THREE.BoxGeometry(0.5, 0.05, 0.05);
        for (let y = 0.3; y < top; y += 0.3) {
          const m = new THREE.Mesh(rung, this.assets.wood);
          m.position.set(0, y, 0);
          grp.add(m);
        }
        grp.position.copy(base);
        grp.lookAt(base.clone().add(out));
        this.scene.add(grp);
        this.ladders.push({ base, out, top, visible: false, group: grp, building: Number(bs) });
      }
    }
  }

  centerOf(b: number, i: number): THREE.Vector3 {
    return this.centers[b - 1][i].clone();
  }

  matrixOf(b: number, i: number): THREE.Matrix4 {
    return this.matrices[b - 1][i].clone();
  }

  isShown(b: number, i: number): boolean {
    return this.shown[b - 1]?.[i] === true;
  }

  private setShown(b: number, i: number, on: boolean): void {
    if (this.shown[b - 1][i] === on) return;
    this.shown[b - 1][i] = on;
    const s = this.slots[b - 1][i];
    s.mesh.setMatrixAt(s.k, on ? this.matrices[b - 1][i] : ZERO);
    s.mesh.instanceMatrix.needsUpdate = true;
    this.ghost.setMatrixAt(this.ghostIndex[b - 1][i], on ? ZERO : this.matrices[b - 1][i]);
    this.ghost.instanceMatrix.needsUpdate = true;
    this.boxCache = null;
  }

  // A block becomes visible (when its flight lands).
  show(b: number, i: number): void {
    this.setShown(b, i, true);
    this.updateLadders();
  }

  // After a state load: exactly the placed blocks are shown.
  showAll(): void {
    this.castle.buildings.forEach((p, bi) => p.blocks.forEach((_, i) => this.setShown(bi + 1, i, this.construction.isPlaced(bi + 1, i))));
    this.updateLadders();
    this.key = '';
    this.update();
  }

  // Collision boxes of the shown blocks (world bounds of each oriented block).
  boxes(): Box[] {
    if (this.boxCache) return this.boxCache;
    const out: Box[] = [];
    const unitBox = new THREE.Box3(new THREE.Vector3(-0.5, -0.5, -0.5), new THREE.Vector3(0.5, 0.5, 0.5));
    this.shown.forEach((row, bi) =>
      row.forEach((s, i) => {
        if (!s) return;
        const bb = unitBox.clone().applyMatrix4(this.matrices[bi][i]);
        out.push({ min: bb.min, max: bb.max });
      }),
    );
    return (this.boxCache = out);
  }

  // A ladder appears once the wall piece behind it reaches eye height.
  private updateLadders(): void {
    for (const l of this.ladders) {
      let top = 0;
      this.shown[l.building - 1]?.forEach((s, i) => {
        if (!s) return;
        const c = this.centers[l.building - 1][i];
        const d = c.clone().sub(l.base).setY(0);
        const across = d.dot(l.out);
        const along = Math.abs(d.x * l.out.z - d.z * l.out.x);
        if (along < 0.7 && across < 0 && across > -1.2) top = Math.max(top, c.y);
      });
      l.visible = top >= TUNING.eyeHeight;
      l.group.visible = l.visible;
    }
  }

  private placeableAll(): number[] {
    const out: number[] = [];
    for (const m of this.construction.neededMaterials()) out.push(...this.construction.placeable(m));
    return out;
  }

  // The placeable slot for material m nearest to the cursor ray whose centre is within reach of the figure.
  findTarget(origin: THREE.Vector3, dir: THREE.Vector3, chest: THREE.Vector3, m: MaterialId, reach: number = TUNING.reach): number {
    const b = this.construction.building;
    let best = -1;
    let bestOff = Infinity;
    const to = new THREE.Vector3();
    for (const i of this.construction.placeable(m)) {
      const c = this.centers[b - 1][i];
      if (c.distanceTo(chest) > reach + TUNING.pickRadius) continue;
      to.subVectors(c, origin);
      const along = to.dot(dir);
      const off = to.addScaledVector(dir, -along).length();
      if (off < bestOff && off < 0.8) {
        bestOff = off;
        best = i;
      }
    }
    return best;
  }

  setHighlight(i: number): void {
    this.highlight.visible = i >= 0;
    if (i >= 0) {
      this.matrices[this.construction.building - 1][i].decompose(this.highlight.position, this.highlight.quaternion, this.highlight.scale);
      this.highlight.scale.multiplyScalar(1.06);
    }
  }

  // Glowing slots, site fence, path and ladders after a state change (cheap when nothing changed).
  update(): void {
    const c = this.construction;
    const b = c.building;
    const key = `${b}:${c.count(b)}:${c.locked()}`;
    if (key === this.key) return;
    this.key = key;
    const grow = new THREE.Matrix4().makeScale(1.04, 1.04, 1.04);
    let n = 0;
    if (b <= this.castle.buildings.length) for (const i of this.placeableAll()) if (n < this.glow.instanceMatrix.count) this.glow.setMatrixAt(n++, this.matrices[b - 1][i].clone().multiply(grow));
    this.glow.count = n;
    this.glow.instanceMatrix.needsUpdate = true;
    if (this.fenceFor !== b) this.buildFence(b);
    this.buildPath(b);
  }

  private fenceRect(b: number): { minX: number; maxX: number; minZ: number; maxZ: number } | null {
    const plan = this.castle.buildings[b - 1];
    if (!plan) return null;
    const f = footprint(plan);
    const e = TUNING.fenceMargin;
    return { minX: f.minX - e, maxX: f.maxX + e, minZ: f.minZ - e, maxZ: f.maxZ + e };
  }

  // Posts at the corners and about every fenceStep metres along the footprint, a cord between them.
  private buildFence(b: number): void {
    this.fenceFor = b;
    this.fence.clear();
    const r = this.fenceRect(b);
    if (!r) return;
    const post = new THREE.BoxGeometry(0.08, 0.9, 0.08);
    const corners = [new THREE.Vector3(r.minX, 0, r.minZ), new THREE.Vector3(r.maxX, 0, r.minZ), new THREE.Vector3(r.maxX, 0, r.maxZ), new THREE.Vector3(r.minX, 0, r.maxZ)];
    for (let k = 0; k < 4; k++) {
      const a = corners[k];
      const e = corners[(k + 1) % 4];
      const len = a.distanceTo(e);
      const steps = Math.max(1, Math.round(len / TUNING.fenceStep));
      for (let s = 0; s < steps; s++) {
        const p = a.clone().lerp(e, s / steps);
        const m = new THREE.Mesh(post, this.assets.wood);
        m.position.set(p.x, 0.45, p.z);
        m.castShadow = true;
        this.fence.add(m);
      }
      const cord = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, len), this.assets.wood);
      cord.position.set((a.x + e.x) / 2, 0.75, (a.z + e.z) / 2);
      cord.lookAt(e.x, 0.75, e.z);
      this.fence.add(cord);
    }
  }

  // Glowing dots from the start (building 1) or the previous building to the fence, while the building is untouched.
  private buildPath(b: number): void {
    const r = this.fenceRect(b);
    if (!r || this.construction.count(b) > 0 || this.construction.locked()) {
      this.path.count = 0;
      return;
    }
    let from = new THREE.Vector3(MAP.start.x, 0, MAP.start.z);
    if (b > 1) {
      const f = footprint(this.castle.buildings[b - 2]);
      from = new THREE.Vector3((f.minX + f.maxX) / 2, 0, (f.minZ + f.maxZ) / 2);
    }
    const to = new THREE.Vector3(Math.min(r.maxX, Math.max(r.minX, from.x)), 0, Math.min(r.maxZ, Math.max(r.minZ, from.z)));
    const len = from.distanceTo(to);
    const n = Math.min(this.path.instanceMatrix.count, Math.floor(len / TUNING.pathStep));
    const m = new THREE.Matrix4();
    for (let k = 0; k < n; k++) {
      const p = to.clone().lerp(from, (k + 0.5) / Math.max(1, n));
      this.path.setMatrixAt(k, m.makeTranslation(p.x, 0.15, p.z));
    }
    this.path.count = n;
    this.path.instanceMatrix.needsUpdate = true;
  }
}
