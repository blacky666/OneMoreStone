import * as THREE from 'three/webgpu';
import {
  Fn, attribute, cameraPosition, normalWorld, color, float, mix, positionLocal, rotateUV, sin, step, texture, time, uniform, uv, varying, vec2, vec3,
  vertexIndex,
} from 'three/tsl';
import { makeLook } from '../style/look';

// Ground, grass, trees, hills and the quarry rock. Grass and foliage follow the technique of Bruno Simon's folio-2025
// (MIT): grass = one big geometry of 3-vertex blades turned to the camera and bent by wind, tips lighter than roots;
// tree crowns = many small leaf planes on a sphere whose normals point outwards, so the crown shades like a ball.

const GROUND = '#86c34a';

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function addGround(scene: THREE.Scene): void {
  const geo = new THREE.CircleGeometry(400, 64);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, makeLook({ color: GROUND, bounce: false }));
  mesh.receiveShadow = true;
  scene.add(mesh);
}

// Grass: blades in a square around the player, wrapped (mod) as the player walks, like an endless carpet.
export function addGrass(scene: THREE.Scene): { center: { value: THREE.Vector2 } } {
  const size = 80;
  const sub = 400;
  const count = sub * sub;
  const pos = new Float32Array(count * 3 * 3);
  const rand = new Float32Array(count * 3);
  const r = rng(7);
  for (let ix = 0; ix < sub; ix++) {
    for (let iz = 0; iz < sub; iz++) {
      const i = ix * sub + iz;
      const x = (ix / sub - 0.5) * size + (r() - 0.5) * (size / sub);
      const z = (iz / sub - 0.5) * size + (r() - 0.5) * (size / sub);
      const h = r();
      for (let v = 0; v < 3; v++) {
        pos[i * 9 + v * 3] = x;
        pos[i * 9 + v * 3 + 1] = 0;
        pos[i * 9 + v * 3 + 2] = z;
        rand[i * 3 + v] = h;
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('heightRandom', new THREE.BufferAttribute(rand, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);

  const center = uniform(new THREE.Vector2());
  const tip = varying(float(0));
  const mat = makeLook({
    color: mix(color('#5a9e35'), color('#cdea6e'), tip),
    normal: vec3(0, 1, 0),
    bounce: false,
    extraShadow: tip.oneMinus().mul(0.55),
    side: THREE.DoubleSide,
  });
  mat.positionNode = Fn(() => {
    const p = attribute('position', 'vec3');
    const half = float(size * 0.5);
    const local = vec2(p.x, p.z).sub(center);
    const wrapped = vec2(local.x.add(half).mod(size).sub(half), local.y.add(half).mod(size).sub(half)).add(center);
    const corner = vertexIndex.toFloat().mod(3);
    const isTip = step(corner, 0.5);
    tip.assign(isTip);
    const height = float(0.26).mul(attribute('heightRandom', 'float').mul(0.6).add(0.4));
    // Thin out the grass under the building and on the quarry floor (hard-coded discs, TESTWERT).
    const dSite = wrapped.length();
    const dQuarry = wrapped.sub(vec2(40, 18)).length();
    // ...and fade out towards the edge of the carpet, so its border never shows.
    const edge = wrapped.sub(center).length().smoothstep(size * 0.32, size * 0.48).oneMinus();
    const keep = dSite.smoothstep(4.2, 5.5).mul(dQuarry.smoothstep(3.5, 5.0)).mul(edge);
    const side = corner.sub(1.5).sign().mul(isTip.oneMinus()); // -1 / +1 for the two root corners, 0 for the tip
    const angle = vec2(wrapped.x.sub(cameraPosition.x), wrapped.y.sub(cameraPosition.z));
    const across = vec2(angle.y.negate(), angle.x).normalize().mul(0.035).mul(side);
    const sway = sin(time.mul(1.6).add(wrapped.x.mul(0.35)).add(wrapped.y.mul(0.2))).mul(0.06).mul(isTip);
    return vec3(wrapped.x.add(across.x).add(sway), isTip.mul(height).mul(keep), wrapped.y.add(across.y).add(sway.mul(0.6)));
  })();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return { center: center as unknown as { value: THREE.Vector2 } };
}

// A soft round leaf shape for the crown planes (drawn here, no external texture).
function leafTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 64, 64);
  const r = rng(3);
  for (let i = 0; i < 9; i++) {
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(32 + (r() - 0.5) * 34, 32 + (r() - 0.5) * 34, 5 + r() * 5, 3.5 + r() * 3, r() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

export interface Obstacle {
  x: number;
  z: number;
  r: number;
}

export function addTrees(scene: THREE.Scene, avoid: Obstacle[]): Obstacle[] {
  const r = rng(11);
  const spots: { x: number; z: number; s: number }[] = [];
  while (spots.length < 70) {
    const a = r() * Math.PI * 2;
    const d = 14 + r() * 70;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (avoid.some((o) => Math.hypot(x - o.x, z - o.z) < o.r)) continue;
    spots.push({ x, z, s: 0.8 + r() * 0.6 });
  }
  // Crown geometry: 70 planes on a unit sphere, normals bent outwards.
  const planes: THREE.BufferGeometry[] = [];
  const pr = rng(5);
  for (let i = 0; i < 180; i++) {
    const p = new THREE.PlaneGeometry(0.55, 0.55);
    const dir = new THREE.Vector3().setFromSpherical(new THREE.Spherical(1 - Math.pow(pr(), 3), Math.PI * pr(), Math.PI * 2 * pr()));
    p.rotateZ(pr() * 6.28);
    p.lookAt(dir);
    p.translate(dir.x, dir.y, dir.z);
    const n = p.attributes.normal as THREE.BufferAttribute;
    const at = p.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < 4; v++) {
      const vp = new THREE.Vector3(at.getX(v), at.getY(v), at.getZ(v)).normalize();
      n.setXYZ(v, vp.x, vp.y, vp.z);
    }
    planes.push(p);
  }
  const crownGeo = mergeGeometries(planes);
  const leaf = leafTexture();
  const crownMat = makeLook({
    color: mix(color('#3f8a34'), color('#b4e35a'), normalWorld.y.mul(0.5).add(0.5).mul(positionLocal.length().smoothstep(0.2, 1.0))),
    side: THREE.DoubleSide,
    alpha: texture(leaf, rotateUV(uv(), sin(time.mul(1.3).add(positionLocal.x.mul(4))).mul(0.15), vec2(0.5))).r,
    alphaTest: 0.5,
  });
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, spots.length);
  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.18, 2.2, 6);
  trunkGeo.translate(0, 1.1, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, makeLook({ color: '#9a6a45' }), spots.length);
  const m = new THREE.Matrix4();
  spots.forEach((t, i) => {
    m.compose(new THREE.Vector3(t.x, 2.2 * t.s + 1.0 * t.s, t.z), new THREE.Quaternion(), new THREE.Vector3(1.4 * t.s, 1.3 * t.s, 1.4 * t.s));
    crowns.setMatrixAt(i, m);
    m.compose(new THREE.Vector3(t.x, 0, t.z), new THREE.Quaternion(), new THREE.Vector3(t.s, t.s, t.s));
    trunks.setMatrixAt(i, m);
  });
  for (const mesh of [crowns, trunks]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  return spots.map((t) => ({ x: t.x, z: t.z, r: 0.25 * t.s }));
}

function mergeGeometries(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const parts = list.map((g) => g.toNonIndexed());
  const total = parts.reduce((n, g) => n + g.attributes.position.count, 0);
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const size = parts[0].attributes[name].itemSize;
    const arr = new Float32Array(total * size);
    let o = 0;
    for (const g of parts) {
      arr.set(g.attributes[name].array as Float32Array, o);
      o += g.attributes[name].array.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  return out;
}

// Low hills on the horizon (the valley ring of the Unreal map), melting into the fog.
export function addHills(scene: THREE.Scene): void {
  const r = rng(21);
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const count = 26;
  const hills = new THREE.InstancedMesh(geo, makeLook({ color: '#8fb35a', dropShadow: false }), count);
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + r() * 0.2;
    const d = 150 + r() * 40;
    const s = 30 + r() * 30;
    m.compose(new THREE.Vector3(Math.cos(a) * d, -s * 0.35, Math.sin(a) * d), new THREE.Quaternion(), new THREE.Vector3(s * 1.5, s * (0.6 + r() * 0.5), s));
    hills.setMatrixAt(i, m);
  }
  scene.add(hills);
}

// The quarry rock: a faceted boulder made of a few merged lumps.
export function addQuarryRock(scene: THREE.Scene, x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const mat = makeLook({ color: '#aaa8a4' });
  const r = rng(9);
  for (let i = 0; i < 6; i++) {
    const geo = new THREE.IcosahedronGeometry(1, 0);
    const lump = new THREE.Mesh(geo, mat);
    const s = 0.9 + r() * 0.8;
    lump.scale.set(s * (1 + r() * 0.4), s * (0.7 + r() * 0.5), s * (1 + r() * 0.4));
    lump.position.set((r() - 0.5) * 2.2, s * 0.5, (r() - 0.5) * 2.2);
    lump.rotation.set(r() * 3, r() * 3, r() * 3);
    lump.castShadow = true;
    lump.receiveShadow = true;
    g.add(lump);
  }
  g.position.set(x, 0, z);
  scene.add(g);
  return g;
}
