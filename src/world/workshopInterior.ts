// Inside the Bauhütte (concept rev 239, user 07.12.): the blueprint of the current building turning on the work bench and
// two boards on the back wall, "Werkzeuge und Werte" and "Skillbaum"; clicking a board opens the Bauhütte window on that
// tab. Hung under the workshop model, so it moves with the Bauhütte (model space: open front = +Z, back wall z = -1.3).
import * as THREE from 'three/webgpu';
import { color, float, texture } from 'three/tsl';
import { WORKSHOP_VIEW } from '../config';
import { MeshDefaultMaterial } from '../folio/material';
import type { BlueprintBlock } from '../game/workshopView';

export type ShopTab = 'upgrades' | 'skills';

const BENCH = new THREE.Vector3(-0.15, 0.93, -0.65); // middle of the free bench top (tools/blender/build_models.py)
const BOARD = { w: 1.1, h: 0.72, y: 1.62, z: -1.24, x: 0.95 }; // on the plank wall, left and right

// Board face: cream paper in a lilac frame with the title (menu design P, our fonts).
function boardTexture(title: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = Math.round((512 * BOARD.h) / BOARD.w);
  const g = c.getContext('2d')!;
  g.fillStyle = '#7c68c4';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff8f0';
  g.beginPath();
  g.roundRect(18, 18, c.width - 36, c.height - 36, 22);
  g.fill();
  g.fillStyle = '#3d2e6b';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${title.length > 12 ? 62 : 84}px "Amatic SC", cursive`;
  g.fillText(title, c.width / 2, c.height / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class WorkshopInterior {
  readonly boards: { mesh: THREE.Mesh; tab: ShopTab }[] = [];
  private blueprint = new THREE.Group();
  private meshes: THREE.InstancedMesh[] = [];
  private box = new THREE.BoxGeometry(1, 1, 1);
  private materials = new Map<string, THREE.Material>();
  turn = 0; // blueprint rotation, rad
  dragging = false;

  constructor(parent: THREE.Object3D) {
    this.blueprint.position.copy(BENCH);
    parent.add(this.blueprint);
    const titles: [string, ShopTab, number][] = [['Werkzeuge und Werte', 'upgrades', -BOARD.x], ['Skillbaum', 'skills', BOARD.x]];
    for (const [title, tab, x] of titles) {
      const mat = new MeshDefaultMaterial({ colorNode: texture(boardTexture(title)).rgb, hasWater: false, hasDropShadows: false, hasCoreShadows: false });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(BOARD.w, BOARD.h), mat);
      mesh.position.set(x, BOARD.y, BOARD.z);
      parent.add(mesh); // no shadow of the roof: the boards stay readable paper
      this.boards.push({ mesh, tab });
    }
    // fonts load late: draw the boards again once Amatic SC is there
    document.fonts?.load('700 84px "Amatic SC"').then(() => {
      for (const [i, [title]] of titles.entries()) {
        const m = this.boards[i].mesh.material as MeshDefaultMaterial;
        this.boards[i].mesh.material = new MeshDefaultMaterial({ colorNode: texture(boardTexture(title)).rgb, hasWater: false, hasDropShadows: false, hasCoreShadows: false });
        m.dispose();
      }
    });
  }

  private material(colour: string, ghost: boolean): THREE.Material {
    const key = `${colour}${ghost ? '-ghost' : ''}`;
    let m = this.materials.get(key);
    if (!m) {
      m = ghost
        ? new MeshDefaultMaterial({ colorNode: color(colour), alphaNode: float(0.28), transparent: true, depthWrite: false, hasWater: false, hasDropShadows: false })
        : new MeshDefaultMaterial({ colorNode: color(colour), hasWater: false, hasDropShadows: false });
      this.materials.set(key, m);
    }
    return m;
  }

  // One instanced mesh per colour, solid and ghost.
  setBlueprint(blocks: BlueprintBlock[]): void {
    for (const m of this.meshes) {
      this.blueprint.remove(m);
      m.dispose();
    }
    this.meshes = [];
    const groups = new Map<string, BlueprintBlock[]>();
    for (const b of blocks) {
      const key = `${b.colour}|${b.ghost}`;
      groups.set(key, [...(groups.get(key) ?? []), b]);
    }
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (const [key, list] of groups) {
      const [colour, ghost] = key.split('|');
      const mesh = new THREE.InstancedMesh(this.box, this.material(colour, ghost === 'true'), list.length);
      list.forEach((b, i) => {
        q.setFromEuler(new THREE.Euler(b.rot[0], b.rot[1], b.rot[2], 'YXZ'));
        m4.compose(new THREE.Vector3(...b.pos), q, new THREE.Vector3(...b.size));
        mesh.setMatrixAt(i, m4);
      });
      mesh.castShadow = ghost !== 'true';
      mesh.renderOrder = ghost === 'true' ? 1 : 0;
      this.blueprint.add(mesh);
      this.meshes.push(mesh);
    }
  }

  update(dt: number, hover: ShopTab | null): void {
    if (!this.dragging) this.turn += WORKSHOP_VIEW.blueprintSpin * dt;
    this.blueprint.rotation.y = this.turn;
    for (const b of this.boards) b.mesh.scale.setScalar(b.tab === hover ? 1.05 : 1);
  }

  pick(ray: THREE.Raycaster): ShopTab | null {
    const hit = ray.intersectObjects(this.boards.map((b) => b.mesh), false)[0];
    return hit ? this.boards.find((b) => b.mesh === hit.object)!.tab : null;
  }
}
