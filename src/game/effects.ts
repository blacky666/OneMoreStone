import * as THREE from 'three/webgpu';
import { color } from 'three/tsl';
import { TUNING } from '../config';

// Glowing sparks: emissive above the bloom threshold (his createEmissive: colour / luminance * intensity).
function glow(hex: string, intensity: number): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial();
  m.colorNode = color(hex).mul(intensity);
  return m;
}

const STONE = new THREE.Vector3(0.6, 0.3, 0.3);

interface Flight {
  from: THREE.Vector3;
  to: () => THREE.Vector3; // target may move (a walking player)
  t: number;
  duration: number;
  done: () => void;
  quat: THREE.Quaternion;
}

// Stones flying on a fixed arc (no physics, same on every machine) - from the rock to the hands, from the hands to the
// slot. Plus a short burst of glowing sparks where a stone lands in the wall.
export class Effects {
  private flights: Flight[] = [];
  private flightMesh: THREE.InstancedMesh;
  private sparks: { p: THREE.Vector3; v: THREE.Vector3; life: number }[] = [];
  private sparkMesh: THREE.InstancedMesh;
  private m = new THREE.Matrix4();

  constructor(scene: THREE.Scene, geo: THREE.BufferGeometry, mat: THREE.Material) {
    this.flightMesh = new THREE.InstancedMesh(geo, mat, 64);
    this.flightMesh.count = 0;
    this.flightMesh.castShadow = true;
    this.flightMesh.frustumCulled = false;
    scene.add(this.flightMesh);
    this.sparkMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.05, 0), glow('#ffcf6b', 4), 200);
    this.sparkMesh.count = 0;
    this.sparkMesh.frustumCulled = false;
    scene.add(this.sparkMesh);
  }

  fly(from: THREE.Vector3, to: () => THREE.Vector3, done: () => void, quat = new THREE.Quaternion()): void {
    this.flights.push({ from: from.clone(), to, t: 0, duration: TUNING.flightTime, done, quat });
  }

  burst(at: THREE.Vector3): void {
    for (let i = 0; i < 14; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 + 0.3, Math.random() - 0.5).multiplyScalar(3.2);
      this.sparks.push({ p: at.clone(), v, life: 0.45 });
    }
  }

  update(dt: number): void {
    let n = 0;
    const done: Flight[] = [];
    for (const f of this.flights) {
      f.t += dt;
      const k = Math.min(1, f.t / f.duration);
      const to = f.to();
      const p = f.from.clone().lerp(to, k);
      p.y += Math.sin(k * Math.PI) * TUNING.flightArc;
      const spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(k * 3, k * 5, 0)).slerp(f.quat, k);
      this.m.compose(p, spin, STONE);
      this.flightMesh.setMatrixAt(n++, this.m);
      if (k >= 1) done.push(f);
    }
    this.flightMesh.count = n;
    this.flightMesh.instanceMatrix.needsUpdate = true;
    for (const f of done) {
      this.flights.splice(this.flights.indexOf(f), 1);
      f.done();
    }
    n = 0;
    for (const s of this.sparks) {
      s.life -= dt;
      s.v.y -= 9 * dt;
      s.p.addScaledVector(s.v, dt);
      const sc = Math.max(0, s.life / 0.45);
      this.m.compose(s.p, new THREE.Quaternion(), new THREE.Vector3(sc, sc, sc));
      if (s.life > 0) this.sparkMesh.setMatrixAt(n++, this.m);
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
    this.sparkMesh.count = n;
    this.sparkMesh.instanceMatrix.needsUpdate = true;
  }
}

// A heap of stones that grows stone by stone in tidy layers (no stone inside another), like AOMSStonePile.
export class Pile {
  count = 0;
  private mesh: THREE.InstancedMesh;
  static readonly layers = [
    { rows: 3, cols: 5 },
    { rows: 2, cols: 4 },
    { rows: 2, cols: 3 },
    { rows: 1, cols: 2 },
    { rows: 1, cols: 1 },
  ];

  constructor(scene: THREE.Scene, readonly position: THREE.Vector3, readonly yaw: number, geo: THREE.BufferGeometry, mat: THREE.Material) {
    const max = Pile.layers.reduce((n, l) => n + l.rows * l.cols, 0);
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.count = 0;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    scene.add(this.mesh);
  }

  get capacity(): number {
    return Pile.layers.reduce((n, l) => n + l.rows * l.cols, 0);
  }

  // World position of stone number i (the next free place for a stone in flight).
  slot(i: number): THREE.Vector3 {
    let idx = i;
    for (let layer = 0; layer < Pile.layers.length; layer++) {
      const { rows, cols } = Pile.layers[layer];
      if (idx < rows * cols) {
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        const local = new THREE.Vector3((c - (cols - 1) / 2) * 0.64, layer * 0.3 + 0.15, (r - (rows - 1) / 2) * 0.34);
        return local.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw).add(this.position);
      }
      idx -= rows * cols;
    }
    return this.position.clone().setY(1.6);
  }

  set(count: number): void {
    this.count = Math.max(0, Math.min(count, this.capacity));
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    for (let i = 0; i < this.count; i++) {
      m.compose(this.slot(i), q, STONE);
      this.mesh.setMatrixAt(i, m);
    }
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.computeBoundingSphere();
  }
}
