// Draws the mining sites of Resources (resources.ts): rocks (rock.glb as before), trees in the folio style (his oak
// model and foliage), brush (his bush foliage), one heap per material and the saw horse. sync() follows the logic state;
// when the sites wander to the next building everything is rebuilt at the new spots.
import * as THREE from 'three/webgpu';
import { MATERIAL, type MaterialId } from '../game/blueprint';
import { Pile } from '../game/effects';
import type { Node, PileState, Resources } from '../game/resources';
import { Bushes, Trees, type Foliage } from '../folio/nature';

const ROCK_SCALE = 0.62; // as the old quarry rock
const RADIUS: Record<Node['kind'], number> = { rock: 1.2, tree: 0.5, brush: 1.6 }; // m, reach measured from here
const PIECE: Record<string, THREE.Vector3> = {
  stein: new THREE.Vector3(0.6, 0.3, 0.3),
  holz: new THREE.Vector3(0.7, 0.26, 0.26),
  brett: new THREE.Vector3(0.8, 0.06, 0.28),
};
const BRUSH_BALLS = [[0, 0, 1], [1.1, 0.3, 0.8], [-1.1, 0.2, 0.85], [0.4, -0.9, 0.75]] as const; // local x, z, scale

export interface ResourceAssets {
  rockMesh: THREE.Mesh;
  stoneGeo: THREE.BufferGeometry;
  palette: THREE.Material;
  wood: THREE.Material;
  treeVisual: THREE.Object3D; // his oakTreesVisual.glb
  foliage: Set<Foliage>; // World.extraFoliage
}

export class ResourceView {
  private layoutKey = '';
  private rocks = new Map<number, THREE.Mesh>();
  private trees: Trees | null = null;
  private treeIds: number[] = [];
  private brush: Bushes | null = null;
  private piles = new Map<MaterialId, Pile>();
  private saw: THREE.Group | null = null;
  private shakes = new Map<number, number>();
  private state: Resources | null = null;
  private unit = new THREE.BoxGeometry(1, 1, 1);

  constructor(private scene: THREE.Scene, private assets: ResourceAssets) {}

  private pileFor(p: PileState): Pile {
    let pile = this.piles.get(p.material);
    if (!pile) {
      const stone = MATERIAL[p.material].kind === 'stone';
      pile = new Pile(this.scene, new THREE.Vector3(p.x, 0, p.z), 0, stone ? this.assets.stoneGeo : this.unit, stone ? this.assets.palette : this.assets.wood, PIECE[p.material] ?? PIECE.stein);
      this.piles.set(p.material, pile);
    }
    return pile;
  }

  private rebuild(r: Resources): void {
    for (const m of this.rocks.values()) this.scene.remove(m);
    this.rocks.clear();
    if (this.trees) {
      this.assets.foliage.delete(this.trees.leaves);
      this.trees.dispose();
      this.trees = null;
    }
    if (this.brush) {
      this.assets.foliage.delete(this.brush.foliage);
      this.brush.foliage.dispose();
      this.brush = null;
    }
    for (const n of r.nodes.filter((x) => x.kind === 'rock')) {
      const m = this.assets.rockMesh.clone();
      m.material = this.assets.palette;
      m.castShadow = true;
      m.receiveShadow = true;
      m.position.set(n.x, 0, n.z);
      m.rotation.y = n.id * 1.7;
      m.scale.setScalar(ROCK_SCALE);
      this.scene.add(m);
      this.rocks.set(n.id, m);
    }
    const treeNodes = r.nodes.filter((x) => x.kind === 'tree');
    if (treeNodes.length) {
      const refs = treeNodes.map((n) => {
        const o = new THREE.Object3D();
        o.position.set(n.x, 0, n.z);
        o.rotation.y = n.id * 2.3;
        o.scale.setScalar(0.85);
        o.updateMatrix();
        o.updateMatrixWorld();
        return o;
      });
      this.trees = new Trees(this.assets.treeVisual, refs, '#b4b536', '#d8cf3b');
      this.treeIds = treeNodes.map((n) => n.id);
      this.assets.foliage.add(this.trees.leaves);
    }
    const b = r.nodes.find((x) => x.kind === 'brush');
    if (b) {
      const refs = BRUSH_BALLS.map(([x, z, s]) => {
        const o = new THREE.Object3D();
        o.position.set(b.x + x, 0.6 * s, b.z + z);
        o.scale.setScalar(s);
        o.updateMatrix();
        return o;
      });
      this.brush = new Bushes(refs);
      this.assets.foliage.add(this.brush.foliage);
    }
    for (const p of r.piles) this.pileFor(p).moveTo(new THREE.Vector3(p.x, 0, p.z), r.workshop.yaw);
    if (r.sawHorse && !this.saw) this.saw = this.makeSaw();
    if (this.saw && r.sawHorse) {
      this.saw.position.set(r.sawHorse.x, 0, r.sawHorse.z);
      this.saw.rotation.y = r.sawHorse.yaw;
    }
  }

  // A saw horse: two X legs, a beam, a log on top (wood boxes).
  private makeSaw(): THREE.Group {
    const g = new THREE.Group();
    const add = (sx: number, sy: number, sz: number, x: number, y: number, z: number, rz = 0): void => {
      const m = new THREE.Mesh(this.unit, this.assets.wood);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.z = rz;
      m.castShadow = true;
      g.add(m);
    };
    for (const z of [-0.45, 0.45]) {
      add(0.08, 0.95, 0.08, 0, 0.42, z, 0.5);
      add(0.08, 0.95, 0.08, 0, 0.42, z, -0.5);
    }
    add(0.1, 0.1, 1.1, 0, 0.62, 0);
    add(0.26, 0.26, 1.4, 0, 0.8, 0);
    this.scene.add(g);
    return g;
  }

  sync(r: Resources): void {
    this.state = r;
    const key = JSON.stringify([r.building, r.nodes.map((n) => [n.id, n.x, n.z]), r.sawHorse]);
    if (key !== this.layoutKey) {
      this.layoutKey = key;
      this.rebuild(r);
    }
    for (const n of r.nodes) {
      const standing = n.regrow <= 0 && n.left > 0;
      if (n.kind === 'rock') this.rocks.get(n.id)!.visible = standing;
      else if (n.kind === 'tree' && this.trees) this.trees.show(this.treeIds.indexOf(n.id), standing);
      else if (n.kind === 'brush' && this.brush) BRUSH_BALLS.forEach((_, i) => this.brush!.foliage.setSpotVisible(i, standing));
    }
    for (const p of r.piles) this.pileFor(p).set(p.count);
  }

  shake(id: number, amount: number): void {
    this.shakes.set(id, Math.max(this.shakes.get(id) ?? 0, amount));
  }

  update(dt: number): void {
    if (!this.state) return;
    for (const [id, t] of this.shakes) {
      const m = this.rocks.get(id);
      const n = this.state.nodes.find((x) => x.id === id);
      const left = Math.max(0, t - dt);
      if (m && n) m.position.set(n.x + Math.sin(left * 90) * left * 0.25, 0, n.z + Math.cos(left * 70) * left * 0.2);
      if (left === 0) this.shakes.delete(id);
      else this.shakes.set(id, left);
    }
  }

  // Nearest standing node whose edge is within reach of (x, z).
  nodeAt(x: number, z: number, reach: number): Node | null {
    let best: Node | null = null;
    let bestD = Infinity;
    for (const n of this.state?.nodes ?? []) {
      if (n.regrow > 0 || n.left <= 0) continue;
      const d = Math.hypot(n.x - x, n.z - z) - RADIUS[n.kind];
      if (d <= reach && d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  pileAt(x: number, z: number, reach: number): PileState | null {
    let best: PileState | null = null;
    let bestD = Infinity;
    for (const p of this.state?.piles ?? []) {
      if (p.x === 0 && p.z === 0) continue; // never laid out (no wood before building 2)
      const d = Math.hypot(p.x - x, p.z - z) - 1;
      if (d <= reach && d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  sawAt(x: number, z: number, reach: number): boolean {
    const s = this.state?.sawHorse;
    return !!s && Math.hypot(s.x - x, s.z - z) - 0.8 <= reach;
  }

  // Trunk circles for the figure's collision (standing rocks and trees).
  obstacles(): { x: number; z: number; r: number }[] {
    return (this.state?.nodes ?? []).filter((n) => n.kind !== 'brush' && n.regrow <= 0 && n.left > 0).map((n) => ({ x: n.x, z: n.z, r: n.kind === 'rock' ? 1.0 : 0.35 }));
  }
}
