// The terrain data texture for the One More Stone map, in the format of folio-2025's terrain.png:
// R = paving slabs, G = grass, B = depth (0 = dry dirt). 512 px cover 192 m (Terrain.js: uv = pos / 128 / 1.5 + 0.5),
// soft edges like his painted map: wide paved areas with grass islands, meadow around. Plants are placed only where the
// painted map has grass.
import * as THREE from 'three/webgpu';
import seedrandom from 'seedrandom';
import { MAP } from '../config';
import { BRIDGE_LENGTH, RIM, bridgePlacement, ponds, river } from './waterBodies';

const PX = 512;
const WORLD = 192;
const toPx = (m: number): number => (m / WORLD + 0.5) * PX;
const len = (m: number): number => (m / WORLD) * PX;

export interface Placement {
  x: number;
  z: number;
  yaw: number;
  scale: number;
}

const site = MAP.site;
const quarry = MAP.quarry;
const start = MAP.start;
const workshop = MAP.workshop;
const pond = MAP.ponds[0];

export interface TerrainMap {
  texture: THREE.Texture;
  grassAt: (x: number, z: number) => number; // 0..1 (unblurred)
  pavedAt: (x: number, z: number) => number;
  depthAt: (x: number, z: number) => number; // water depth 0..1 as the floor uses it (blurred, bilinear)
}

// Distance from a point to a segment.
function toSegment(x: number, z: number, a: { x: number; z: number }, b: { x: number; z: number }): number {
  const t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / ((b.x - a.x) ** 2 + (b.z - a.z) ** 2)));
  return Math.hypot(x - (a.x + t * (b.x - a.x)), z - (a.z + t * (b.z - a.z)));
}

export function paintTerrain(): TerrainMap {
  const r = seedrandom.alea('oms-terrain');
  const layer = document.createElement('canvas');
  layer.width = layer.height = PX;
  const l = layer.getContext('2d')!;
  l.fillStyle = '#00ff00'; // meadow
  l.fillRect(0, 0, PX, PX);

  // Dirt patches in the meadow.
  l.fillStyle = '#000000';
  for (let i = 0; i < 60; i++) {
    const x = (r() - 0.5) * 170, z = (r() - 0.5) * 170;
    l.beginPath();
    l.ellipse(toPx(x), toPx(z), len(1.5 + r() * 4), len(1 + r() * 2.5), r() * Math.PI, 0, Math.PI * 2);
    l.fill();
  }

  // Paved areas (red): plaza around the smithy, a wide road to the quarry, a road to the start; wavy edges.
  l.fillStyle = '#ff0000';
  l.strokeStyle = '#ff0000';
  l.lineCap = 'round';
  l.beginPath();
  l.arc(toPx(site.x), toPx(site.z), len(13), 0, Math.PI * 2);
  l.fill();
  const road = (a: { x: number; z: number }, b: { x: number; z: number }, w: number): void => {
    l.lineWidth = len(w);
    l.beginPath();
    l.moveTo(toPx(a.x), toPx(a.z));
    l.lineTo(toPx(b.x), toPx(b.z));
    l.stroke();
    for (let t = 0; t <= 1; t += 0.08) {
      l.beginPath();
      l.arc(toPx(a.x + (b.x - a.x) * t + (r() - 0.5) * w * 0.6), toPx(a.z + (b.z - a.z) * t + (r() - 0.5) * w * 0.6), len(w * (0.4 + r() * 0.35)), 0, Math.PI * 2);
      l.fill();
    }
  };
  road(site, quarry, 7);
  road(site, start, 5);
  road(site, workshop, 5);
  l.beginPath();
  l.arc(toPx(workshop.x), toPx(workshop.z), len(6), 0, Math.PI * 2);
  l.fill();
  l.beginPath();
  l.arc(toPx(quarry.x), toPx(quarry.z), len(9), 0, Math.PI * 2);
  l.fill();
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2;
    l.beginPath();
    l.arc(toPx(site.x + Math.cos(a) * 13), toPx(site.z + Math.sin(a) * 13), len(2 + r() * 3), 0, Math.PI * 2);
    l.fill();
  }

  // Grass islands on the paving (kept clear of the building, the roads' middle and the quarry).
  l.fillStyle = '#00ff00';
  let islands = 0;
  for (let i = 0; i < 400 && islands < 16; i++) {
    const x = site.x + (r() - 0.3) * 50, z = site.z + (r() - 0.4) * 40;
    const ds = Math.hypot(x - site.x, z - site.z);
    if (ds < 8.5) continue;
    if (toSegment(x, z, site, quarry) < 3.5 || toSegment(x, z, site, start) < 3 || toSegment(x, z, site, workshop) < 3) continue;
    if (Math.hypot(x - workshop.x, z - workshop.z) < 6) continue;
    if (Math.hypot(x - quarry.x, z - quarry.z) < 6.5) continue;
    islands++;
    const rx = 1.8 + r() * 2.4, rz = 1.4 + r() * 2;
    l.beginPath();
    l.ellipse(toPx(x), toPx(z), len(rx), len(rz), r() * Math.PI, 0, Math.PI * 2);
    l.fill();
  }

  // Quarry floor: bare dirt in the middle.
  l.fillStyle = '#000000';
  l.beginPath();
  l.arc(toPx(quarry.x), toPx(quarry.z), len(4.5), 0, Math.PI * 2);
  l.fill();

  // Ponds and the river (B = depth, his terrain.png): a sandy rim, then the depth grows towards the middle.
  for (const p of ponds()) {
    l.save();
    l.translate(toPx(p.x), toPx(p.z));
    l.rotate(p.angle);
    l.scale(1, p.rz / p.rx);
    l.fillStyle = '#000000';
    l.beginPath();
    l.arc(0, 0, len(p.rx + RIM), 0, Math.PI * 2);
    l.fill();
    const depth = l.createRadialGradient(0, 0, 0, 0, 0, len(p.rx));
    depth.addColorStop(0, '#0000ff');
    depth.addColorStop(0.55, '#0000cc');
    depth.addColorStop(1, '#000000');
    l.fillStyle = depth;
    l.beginPath();
    l.arc(0, 0, len(p.rx), 0, Math.PI * 2);
    l.fill();
    l.restore();
  }
  const course = river();
  l.lineCap = 'round';
  l.lineJoin = 'round';
  // nested strokes: the same profile across the river as the ponds have from the rim to the middle
  for (const [w, c] of [[course.width + 2 * RIM, '#000000'], [course.width, '#000000'], [course.width * 0.8, '#000088'], [course.width * 0.55, '#0000cc'], [course.width * 0.25, '#0000ff']] as const) {
    l.strokeStyle = c;
    l.lineWidth = len(w);
    l.beginPath();
    course.points.forEach((pt, i) => (i ? l.lineTo(toPx(pt.x), toPx(pt.z)) : l.moveTo(toPx(pt.x), toPx(pt.z))));
    l.stroke();
  }

  const data = l.getImageData(0, 0, PX, PX).data;
  const sample = (x: number, z: number, ch: number): number => {
    const px = Math.max(0, Math.min(PX - 1, Math.floor(toPx(x))));
    const pz = Math.max(0, Math.min(PX - 1, Math.floor(toPx(z))));
    return data[(pz * PX + px) * 4 + ch] / 255;
  };

  // Soft edges as in his painted map.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PX;
  const g = canvas.getContext('2d')!;
  g.filter = `blur(${len(0.9)}px)`;
  g.drawImage(layer, 0, 0);
  const blurred = g.getImageData(0, 0, PX, PX).data;
  // bilinear like the GPU sampling the texture
  const depthAt = (x: number, z: number): number => {
    const fx = Math.max(0, Math.min(PX - 1.001, toPx(x) - 0.5)), fz = Math.max(0, Math.min(PX - 1.001, toPx(z) - 0.5));
    const x0 = Math.floor(fx), z0 = Math.floor(fz), tx = fx - x0, tz = fz - z0;
    const b = (px: number, pz: number): number => blurred[(pz * PX + px) * 4 + 2] / 255;
    return (b(x0, z0) * (1 - tx) + b(x0 + 1, z0) * tx) * (1 - tz) + (b(x0, z0 + 1) * (1 - tx) + b(x0 + 1, z0 + 1) * tx) * tz;
  };
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;
  return { texture, grassAt: (x, z) => sample(x, z, 1), pavedAt: (x, z) => sample(x, z, 0), depthAt };
}

// Grass all around a point (so a trunk or bush never stands on the paving edge).
const grassy = (m: TerrainMap, x: number, z: number, rad: number): boolean =>
  [[0, 0], [rad, 0], [-rad, 0], [0, rad], [0, -rad]].every(([dx, dz]) => m.grassAt(x + dx, z + dz) > 0.5);
const clearOfWork = (x: number, z: number, rad: number): boolean =>
  Math.hypot(x - site.x, z - site.z) > 8 + rad && Math.hypot(x - quarry.x, z - quarry.z) > 6 + rad && Math.hypot(x - start.x, z - start.z) > 3 + rad &&
  Math.hypot(x - workshop.x, z - workshop.z) > 6 + rad && clearOfProps(x, z, rad);

// Scenery from his kit (user 05.12. "mehr Objekte aus der Vorlage"): his pole lights (scenery height 3.56 m, scale 1)
// and his bridge from scenery.glb (scale 1) where the river crosses the path. Spots TESTWERT. His basalt rocks are out:
// modelled for his fixed camera only, their back faces are missing (user 05.12.).
export interface ModelPlacement extends Placement {
  model: string; // node name in his GLB
  y?: number; // keep the model origin at this height instead of standing its lowest point on the ground
}
const POLE_CLEAR = 1; // m kept free of trees around a pole light, TESTWERT
const BRIDGE_ORIGIN_Y = -0.1; // his bridge node elevation in scenery.glb (his ground is 0)

export function sceneryPlacements(): { poleLights: ModelPlacement[]; bridge: ModelPlacement } {
  const dir = new THREE.Vector2(quarry.x - site.x, quarry.z - site.z).normalize();
  const side = new THREE.Vector2(-dir.y, dir.x);
  const ca = Math.cos(pond.angle), sa = Math.sin(pond.angle);
  const toW = new THREE.Vector2(workshop.x - site.x, workshop.z - site.z);
  const mid = new THREE.Vector2(site.x + toW.x / 2, site.z + toW.y / 2);
  const perp = new THREE.Vector2(-toW.y, toW.x).normalize();
  const pole = (x: number, z: number): ModelPlacement => ({ x, z, yaw: 0, scale: 1, model: 'poleLight' });
  const poleLights = [
    pole(pond.x + ca * (pond.rx + 3), pond.z + sa * (pond.rx + 3)), // on the shore towards the smithy
    pole(quarry.x - dir.x * 8 + side.x * 3.2, quarry.z - dir.y * 8 + side.y * 3.2), // where the path reaches the quarry
    pole(mid.x + perp.x * 2.5, mid.y + perp.y * 2.5), // halfway to the workshop
  ];
  const b = bridgePlacement();
  const bridge: ModelPlacement = { x: b.x, z: b.z, yaw: b.yaw, scale: 1, model: 'bridgePhysicalFixed', y: BRIDGE_ORIGIN_Y };
  return { poleLights, bridge };
}

let scenery: ReturnType<typeof sceneryPlacements> | null = null;
export function clearOfProps(x: number, z: number, rad: number): boolean {
  const { poleLights } = (scenery ??= sceneryPlacements());
  return poleLights.every((p) => Math.hypot(x - p.x, z - p.z) > POLE_CLEAR + rad);
}

export function treePlacements(m: TerrainMap, kind: string, count: number, minD: number, maxD: number): Placement[] {
  const r = seedrandom.alea('oms-trees-' + kind);
  const out: Placement[] = [];
  for (let i = 0; i < 3000 && out.length < count; i++) {
    const a = r() * Math.PI * 2;
    const d = minD + r() * (maxD - minD);
    const x = site.x + 14 + Math.cos(a) * d, z = site.z + 7 + Math.sin(a) * d;
    if (!grassy(m, x, z, 1.2) || !clearOfWork(x, z, 2) || out.some((o) => Math.hypot(o.x - x, o.z - z) < 4.5)) continue;
    out.push({ x, z, yaw: r() * Math.PI * 2, scale: 0.85 + r() * 0.4 });
  }
  return out;
}

export function bushPlacements(m: TerrainMap, trees: Placement[]): Placement[] {
  const r = seedrandom.alea('oms-bushes');
  const out: Placement[] = [];
  const add = (x: number, z: number): void => {
    if (grassy(m, x, z, 0.7) && clearOfWork(x, z, 0.5) && !trees.some((t) => Math.hypot(t.x - x, t.z - z) < 1.0)) out.push({ x, z, yaw: 0, scale: 0.9 + r() * 0.2 });
  };
  for (const t of trees) {
    const n = Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = 1.4 + r() * 2.2;
      add(t.x + Math.cos(a) * d, t.z + Math.sin(a) * d);
    }
  }
  for (let i = 0; i < 160; i++) {
    const x = site.x + 12 + (r() - 0.5) * 70, z = site.z + 6 + (r() - 0.5) * 60;
    const n = 1 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) add(x + (r() - 0.5) * 2.2, z + (r() - 0.5) * 2.2);
  }
  return out;
}

export function flowerClusters(m: TerrainMap): THREE.Vector3[] {
  const r = seedrandom.alea('oms-flowers');
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < 400 && out.length < 60; i++) {
    const x = site.x + 12 + (r() - 0.5) * 70, z = site.z + 6 + (r() - 0.5) * 60;
    if (grassy(m, x, z, 1.5) && clearOfWork(x, z, 1)) out.push(new THREE.Vector3(x, 0.4, z));
  }
  return out;
}

// Small stone shards on the paving, as in his scenery.
export function pebblePlacements(m: TerrainMap): Placement[] {
  const r = seedrandom.alea('oms-pebbles');
  const out: Placement[] = [];
  const bridge = bridgePlacement(); // no pebbles poking through the bridge deck
  for (let i = 0; i < 2000 && out.length < 70; i++) {
    const x = site.x + 12 + (r() - 0.5) * 60, z = site.z + 6 + (r() - 0.5) * 45;
    if (m.pavedAt(x, z) > 0.5 && Math.hypot(x - site.x, z - site.z) > 6.5 && Math.hypot(x - workshop.x, z - workshop.z) > 4 && Math.hypot(x - bridge.x, z - bridge.z) > BRIDGE_LENGTH / 2 + 0.5) out.push({ x, z, yaw: r() * Math.PI * 2, scale: 0.07 + r() * 0.09 });
  }
  return out;
}

// Lanterns around the plaza and along the road, benches at the plaza edge, fences beside the road.
// Prop sizes (user 05.12.: lanterns and benches "a little too big"). His models measured 1.23 m (lantern height) and
// 2.43 m (bench length) next to our 1.8 m figure. TESTWERT from real sizes: tallest floor lantern 89 cm (West Elm
// Portside XL), park bench 180 cm long (Kompan NRO213).
export const LANTERN_SCALE = 0.89 / 1.23;
export const BENCH_SCALE = 1.8 / 2.43;

export function propPlacements(): { lanterns: Placement[]; benches: Placement[]; fences: Placement[] } {
  const dir = new THREE.Vector2(quarry.x - site.x, quarry.z - site.z).normalize();
  const side = new THREE.Vector2(-dir.y, dir.x);
  const yawAlong = Math.atan2(dir.x, dir.y);
  const lanterns: Placement[] = [];
  for (const a of [0.9, 2.4, 3.9, 5.4]) lanterns.push({ x: site.x + Math.cos(a) * 9.2, z: site.z + Math.sin(a) * 9.2, yaw: 0, scale: LANTERN_SCALE });
  // one beside the workshop entrance
  const toW = new THREE.Vector2(site.x - workshop.x, site.z - workshop.z).normalize();
  lanterns.push({ x: workshop.x + toW.x * 3.6 - toW.y * 2.6, z: workshop.z + toW.y * 3.6 + toW.x * 2.6, yaw: 0, scale: LANTERN_SCALE });
  for (const t of [18, 30]) lanterns.push({ x: site.x + dir.x * t + side.x * 3.2, z: site.z + dir.y * t + side.y * 3.2, yaw: 0, scale: LANTERN_SCALE });
  const benches: Placement[] = [
    { x: site.x + Math.cos(1.6) * 10.5, z: site.z + Math.sin(1.6) * 10.5, yaw: Math.PI - 1.6 - Math.PI / 2, scale: BENCH_SCALE },
    { x: site.x + Math.cos(4.4) * 10.5, z: site.z + Math.sin(4.4) * 10.5, yaw: Math.PI - 4.4 - Math.PI / 2, scale: BENCH_SCALE },
  ];
  const fences: Placement[] = [];
  const bridge = bridgePlacement();
  const bridgeT = Math.hypot(bridge.x - site.x, bridge.z - site.z);
  for (let t = 15; t < 34; t += 2.2) if (Math.abs(t - bridgeT) > BRIDGE_LENGTH / 2 + 1) fences.push({ x: site.x + dir.x * t - side.x * 3.4, z: site.z + dir.y * t - side.y * 3.4, yaw: yawAlong + Math.PI / 2, scale: 1 });
  return { lanterns, benches, fences };
}
