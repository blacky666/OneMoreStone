import * as THREE from 'three/webgpu';
import { color } from 'three/tsl';
import { TUNING } from '../config';
import { MeshDefaultMaterial } from '../folio/material';
import { MATERIAL, type MaterialId } from './blueprint';

// Glowing sparks: emissive above the bloom threshold (his createEmissive: colour / luminance * intensity).
function glow(hex: string, intensity: number): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial();
  m.colorNode = color(hex).mul(intensity);
  return m;
}

const STONE = new THREE.Vector3(0.6, 0.3, 0.3);
const LOG = new THREE.Vector3(0.7, 0.26, 0.26); // as a log in the hands (player.ts CARRY_SIZE)

const PLANK = new THREE.Vector3(0.8, 0.06, 0.28); // player.ts CARRY_SIZE

export type FlightShape = 'stone' | 'log' | 'plank';

// A placed block flies in the shape it was carried in (user 07.12.: wood flew as a stone).
export function flightShape(m: MaterialId): FlightShape {
  const kind = MATERIAL[m].kind;
  return kind === 'log' || kind === 'plank' ? kind : 'stone';
}

// What a strike knocks off a node: stone chips with sparks off a rock, wood chips off a trunk, leaves off the brush
// (folio palette colours).
export function chipStyle(kind: 'rock' | 'tree' | 'brush'): { colour: string; sparks: boolean } {
  if (kind === 'tree') return { colour: '#b36d45', sparks: false };
  if (kind === 'brush') return { colour: '#91ad78', sparks: false };
  return { colour: '#c8bfd6', sparks: true };
}

// Fireworks of the finish flight: the guild colours of menu design P (own choice, so the sky matches the windows).
export const FIREWORK_COLOURS = ['#7b8fe0', '#5fae7e', '#e0a040', '#e0708e'];

// Rocket number i: the corners take turns; the colour shifts by one each round, so corner and colour vary.
export function rocketLaunch<T>(i: number, spots: T[]): { spot: T; colour: string } {
  return { spot: spots[i % spots.length], colour: FIREWORK_COLOURS[(i + Math.floor(i / spots.length)) % FIREWORK_COLOURS.length] };
}

// TESTWERTE (own choice): rise time, burst size and life of a rocket and its stars
const ROCKET = { rise: 0.9, speed: 8, stars: 60, starSpeed: 4, starLife: 1.6 };

interface Flight {
  from: THREE.Vector3;
  to: () => THREE.Vector3; // target may move (a walking player)
  t: number;
  duration: number;
  done: () => void;
  quat: THREE.Quaternion;
  shape: FlightShape;
}

// Stones flying on a fixed arc (no physics, same on every machine) - from the rock to the hands, from the hands to the
// slot. Plus a short burst of glowing sparks where a stone lands in the wall.
export class Effects {
  private flights: Flight[] = [];
  private flightMesh: THREE.InstancedMesh;
  private logFlightMesh: THREE.InstancedMesh;
  private sparks: { p: THREE.Vector3; v: THREE.Vector3; life: number }[] = [];
  private sparkMesh: THREE.InstancedMesh;
  private chips: { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Vector3; life: number; colour: string }[] = [];
  private chipMeshes = new Map<string, THREE.InstancedMesh>();
  private chipGeo = new THREE.TetrahedronGeometry(0.11, 0);
  private rockets: { p: THREE.Vector3; v: THREE.Vector3; life: number; colour: string }[] = [];
  private stars: { p: THREE.Vector3; v: THREE.Vector3; life: number; colour: string }[] = [];
  private starMeshes = new Map<string, THREE.InstancedMesh>();
  private starGeo = new THREE.OctahedronGeometry(0.09, 0);
  private m = new THREE.Matrix4();

  constructor(private scene: THREE.Scene, geo: THREE.BufferGeometry, mat: THREE.Material, logMat: THREE.Material) {
    const flights = (g: THREE.BufferGeometry, m: THREE.Material): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(g, m, 64);
      mesh.count = 0;
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    };
    this.flightMesh = flights(geo, mat);
    this.logFlightMesh = flights(new THREE.BoxGeometry(1, 1, 1), logMat);
    this.sparkMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.05, 0), glow('#ffcf6b', 4), 200);
    this.sparkMesh.count = 0;
    this.sparkMesh.frustumCulled = false;
    scene.add(this.sparkMesh);
  }

  // One chip mesh per colour (stone, wood, leaves), made on first use.
  private chipMesh(colour: string): THREE.InstancedMesh {
    let mesh = this.chipMeshes.get(colour);
    if (!mesh) {
      mesh = new THREE.InstancedMesh(this.chipGeo, new MeshDefaultMaterial({ colorNode: color(colour) }), 200);
      mesh.count = 0;
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.chipMeshes.set(colour, mesh);
    }
    return mesh;
  }

  // One glowing star mesh per firework colour, made on first use.
  private starMesh(colour: string): THREE.InstancedMesh {
    let mesh = this.starMeshes.get(colour);
    if (!mesh) {
      mesh = new THREE.InstancedMesh(this.starGeo, glow(colour, 3), 600);
      mesh.count = 0;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.starMeshes.set(colour, mesh);
    }
    return mesh;
  }

  // A rocket goes up from the ground at `from` and bursts into stars of its colour.
  firework(from: THREE.Vector3, colour: string): void {
    this.starMesh(colour);
    const v = new THREE.Vector3((Math.random() - 0.5) * 1.2, ROCKET.speed, (Math.random() - 0.5) * 1.2);
    this.rockets.push({ p: from.clone(), v, life: ROCKET.rise * (0.85 + Math.random() * 0.3), colour });
  }

  private updateFireworks(dt: number): void {
    for (const r of this.rockets) {
      r.life -= dt;
      r.v.y -= 4 * dt;
      r.p.addScaledVector(r.v, dt);
      this.stars.push({ p: r.p.clone(), v: new THREE.Vector3(0, -0.5, 0), life: 0.25, colour: r.colour }); // trail
      if (r.life > 0) continue;
      for (let i = 0; i < ROCKET.stars; i++) {
        const dir = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize();
        this.stars.push({ p: r.p.clone(), v: dir.multiplyScalar(ROCKET.starSpeed * (0.8 + Math.random() * 0.4)), life: ROCKET.starLife * (0.7 + Math.random() * 0.3), colour: r.colour });
      }
    }
    this.rockets = this.rockets.filter((r) => r.life > 0);
    const counts = new Map<string, number>();
    for (const s of this.stars) {
      s.life -= dt;
      s.v.multiplyScalar(Math.max(0, 1 - 1.6 * dt)); // air drag
      s.v.y -= 2.5 * dt;
      s.p.addScaledVector(s.v, dt);
      if (s.life <= 0) continue;
      const sc = Math.min(1, s.life / 0.4);
      this.m.compose(s.p, new THREE.Quaternion(), new THREE.Vector3(sc, sc, sc));
      const k = counts.get(s.colour) ?? 0;
      const mesh = this.starMesh(s.colour);
      if (k < mesh.instanceMatrix.count) mesh.setMatrixAt(k, this.m);
      counts.set(s.colour, k + 1);
    }
    this.stars = this.stars.filter((s) => s.life > 0);
    for (const [colour, mesh] of this.starMeshes) {
      mesh.count = Math.min(counts.get(colour) ?? 0, mesh.instanceMatrix.count);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  // A strike lands: chips of the node's material fly out towards the hitter; sparks only off stone.
  hit(at: THREE.Vector3, towards: THREE.Vector3, kind: 'rock' | 'tree' | 'brush' = 'rock', chips = 8, sparks = 5): void {
    const style = chipStyle(kind);
    this.chipMesh(style.colour);
    if (!style.sparks) sparks = 0;
    const out = towards.clone().setY(0).normalize();
    for (let i = 0; i < chips; i++) {
      const v = out.clone().multiplyScalar(1.5 + Math.random() * 2)
        .add(new THREE.Vector3((Math.random() - 0.5) * 3, 2 + Math.random() * 2.5, (Math.random() - 0.5) * 3));
      const r = new THREE.Vector3(Math.random() * 12, Math.random() * 12, Math.random() * 12);
      this.chips.push({ p: at.clone(), v, r, life: 0.7 + Math.random() * 0.3, colour: style.colour });
    }
    for (let i = 0; i < sparks; i++) {
      const v = out.clone().multiplyScalar(2).add(new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 + 0.3, Math.random() - 0.5).multiplyScalar(3.2));
      this.sparks.push({ p: at.clone(), v, life: 0.3 });
    }
  }

  fly(from: THREE.Vector3, to: () => THREE.Vector3, done: () => void, quat = new THREE.Quaternion(), shape: FlightShape = 'stone'): void {
    this.flights.push({ from: from.clone(), to, t: 0, duration: TUNING.flightTime, done, quat, shape });
  }

  burst(at: THREE.Vector3, sparks = 14): void {
    for (let i = 0; i < sparks; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 + 0.3, Math.random() - 0.5).multiplyScalar(3.2);
      this.sparks.push({ p: at.clone(), v, life: 0.45 });
    }
  }

  update(dt: number): void {
    let n = 0;
    let nl = 0;
    const done: Flight[] = [];
    for (const f of this.flights) {
      f.t += dt;
      const k = Math.min(1, f.t / f.duration);
      const to = f.to();
      const p = f.from.clone().lerp(to, k);
      p.y += Math.sin(k * Math.PI) * TUNING.flightArc;
      const spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(k * 3, k * 5, 0)).slerp(f.quat, k);
      this.m.compose(p, spin, f.shape === 'log' ? LOG : f.shape === 'plank' ? PLANK : STONE);
      if (f.shape !== 'stone') this.logFlightMesh.setMatrixAt(nl++, this.m);
      else this.flightMesh.setMatrixAt(n++, this.m);
      if (k >= 1) done.push(f);
    }
    this.flightMesh.count = n;
    this.flightMesh.instanceMatrix.needsUpdate = true;
    this.logFlightMesh.count = nl;
    this.logFlightMesh.instanceMatrix.needsUpdate = true;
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
    const counts = new Map<string, number>();
    for (const c of this.chips) {
      c.life -= dt;
      c.v.y -= 12 * dt;
      c.p.addScaledVector(c.v, dt);
      if (c.p.y < 0.03) {
        // land and stay still
        c.p.y = 0.03;
        c.v.set(0, 0, 0);
      }
      const sc = Math.min(1, Math.max(0, c.life / 0.25));
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(c.r.x * c.life, c.r.y * c.life, c.r.z * c.life));
      this.m.compose(c.p, q, new THREE.Vector3(sc, sc, sc));
      if (c.life <= 0) continue;
      const k = counts.get(c.colour) ?? 0;
      const mesh = this.chipMesh(c.colour);
      if (k < mesh.instanceMatrix.count) mesh.setMatrixAt(k, this.m);
      counts.set(c.colour, k + 1);
    }
    this.chips = this.chips.filter((c) => c.life > 0);
    for (const [colour, mesh] of this.chipMeshes) {
      mesh.count = Math.min(counts.get(colour) ?? 0, mesh.instanceMatrix.count);
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.updateFireworks(dt);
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

  // size: one piece (m), the layers stack at its height (our addition for logs and planks)
  constructor(scene: THREE.Scene, readonly position: THREE.Vector3, public yaw: number, geo: THREE.BufferGeometry, mat: THREE.Material, private size: THREE.Vector3 = STONE) {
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
        const local = new THREE.Vector3((c - (cols - 1) / 2) * (this.size.x + 0.04), layer * this.size.y + this.size.y / 2, (r - (rows - 1) / 2) * (this.size.z + 0.04));
        return local.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw).add(this.position);
      }
      idx -= rows * cols;
    }
    return this.position.clone().setY(1.6);
  }

  // Mining sites wander: the heap moves along with its content.
  moveTo(position: THREE.Vector3, yaw: number): void {
    this.position.copy(position);
    this.yaw = yaw;
    this.set(this.count);
  }

  set(count: number): void {
    this.count = Math.max(0, Math.min(count, this.capacity));
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    for (let i = 0; i < this.count; i++) {
      m.compose(this.slot(i), q, this.size);
      this.mesh.setMatrixAt(i, m);
    }
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.computeBoundingSphere();
  }
}
