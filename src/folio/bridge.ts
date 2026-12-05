// Walking on folio's bridge (scenery.glb, bridgePhysicalFixed). His physics uses three hidden cuboids: the deck block
// and the two rails (empty nodes named cuboid*). The same here: the figure walks on the top of the deck block, the rails become rows of circles.
// His model origin is not the middle of the bridge, so the bridge is moved until the deck block is centred on the
// crossing.
import * as THREE from 'three/webgpu';

const RAIL_STEP = 0.4; // m between rail circles

export class BridgeWalk {
  railCircles: { x: number; z: number; r: number }[] = [];
  private deck: THREE.Box3 | null = null; // in bridge space
  private top = 0; // world height of the deck top
  private toLocal = new THREE.Matrix4();

  constructor(bridge: THREE.Object3D | undefined, centre: { x: number; z: number }) {
    if (!bridge) return;
    const boxes: THREE.Box3[] = [];
    bridge.updateMatrixWorld(true);
    const toLocal = bridge.matrixWorld.clone().invert();
    // his cuboid colliders are empty nodes: a unit box scaled by the node (Objects.js: half sizes = scale * 0.5)
    bridge.traverse((c) => {
      if (/^cuboid/i.test(c.name)) {
        const toBridge = toLocal.clone().multiply(c.matrixWorld);
        boxes.push(new THREE.Box3(new THREE.Vector3(-0.5, -0.5, -0.5), new THREE.Vector3(0.5, 0.5, 0.5)).applyMatrix4(toBridge));
      }
    });
    this.deck = boxes.find((b) => b.max.x - b.min.x > 1) ?? null;
    if (!this.deck) return;

    // centre the deck on the crossing
    const mid = new THREE.Vector3((this.deck.min.x + this.deck.max.x) / 2, 0, (this.deck.min.z + this.deck.max.z) / 2).applyMatrix4(bridge.matrixWorld);
    bridge.position.x += centre.x - mid.x;
    bridge.position.z += centre.z - mid.z;
    bridge.updateMatrixWorld(true);
    this.toLocal.copy(bridge.matrixWorld).invert();
    this.top = new THREE.Vector3(0, this.deck.max.y, 0).applyMatrix4(bridge.matrixWorld).y;

    for (const b of boxes) {
      if (b === this.deck) continue;
      const r = (b.max.x - b.min.x) / 2;
      for (let z = b.min.z + r; z <= b.max.z - r + 1e-6; z += RAIL_STEP) {
        const w = new THREE.Vector3((b.min.x + b.max.x) / 2, 0, z).applyMatrix4(bridge.matrixWorld);
        this.railCircles.push({ x: w.x, z: w.z, r });
      }
    }
  }

  // height of the deck under (x, z), or null when not on the bridge
  heightAt(x: number, z: number): number | null {
    if (!this.deck) return null;
    const p = new THREE.Vector3(x, 0, z).applyMatrix4(this.toLocal);
    return p.x >= this.deck.min.x && p.x <= this.deck.max.x && p.z >= this.deck.min.z && p.z <= this.deck.max.z ? this.top : null;
  }
}
