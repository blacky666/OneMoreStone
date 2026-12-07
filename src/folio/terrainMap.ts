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

const area = MAP.castle;
const start = MAP.start;
const pond = MAP.ponds[0];
// the castle area without its margin: buildings stand here (no grass islands, no pebbles)
const inner = { minX: area.minX + MAP.castleMargin, maxX: area.maxX - MAP.castleMargin, minZ: area.minZ + MAP.castleMargin, maxZ: area.maxZ - MAP.castleMargin };
type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
// distance from a point to a rectangle (0 inside)
export const toBox = (x: number, z: number, b: Box = area): number => Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));
const inBox = (x: number, z: number, b: Box): boolean => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ;
const gate = { x: 0, z: area.maxZ }; // where the road from the start meets the castle area

export interface TerrainMap {
  texture: THREE.Texture;
  grassAt: (x: number, z: number) => number; // 0..1 (unblurred)
  pavedAt: (x: number, z: number) => number;
  depthAt: (x: number, z: number) => number; // water depth 0..1 as the floor uses it (blurred, bilinear)
  // Paints grass under the mining sites (user 07.12.), replacing the patches of the last call.
  grassUnder: (patches: { x: number; z: number; r: number }[], bare?: { x: number; z: number; r: number }[]) => void;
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

  // Paved areas (red): the whole castle area (courtyard and outer bailey) with wavy edges, a road from the start into
  // it and one over the bridge into the world.
  l.fillStyle = '#ff0000';
  l.strokeStyle = '#ff0000';
  l.lineCap = 'round';
  l.fillRect(toPx(area.minX), toPx(area.minZ), len(area.maxX - area.minX), len(area.maxZ - area.minZ));
  for (let i = 0; i < 90; i++) {
    // bumps along the edge
    const t = r(), side = Math.floor(r() * 4);
    const x = side < 2 ? area.minX + t * (area.maxX - area.minX) : side === 2 ? area.minX : area.maxX;
    const z = side < 2 ? (side === 0 ? area.minZ : area.maxZ) : area.minZ + t * (area.maxZ - area.minZ);
    l.beginPath();
    l.arc(toPx(x), toPx(z), len(1.5 + r() * 2.5), 0, Math.PI * 2);
    l.fill();
  }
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
  const bridge = bridgePlacement();
  const beyond = { x: bridge.x + Math.sin(bridge.yaw) * 14, z: bridge.z + Math.cos(bridge.yaw) * 14 };
  road(gate, start, 6);
  road(start, beyond, 5);

  // Dirt spots on the paving.
  l.fillStyle = '#000000';
  for (let i = 0; i < 70; i++) {
    const x = area.minX + r() * (area.maxX - area.minX), z = area.minZ + r() * (area.maxZ - area.minZ);
    l.beginPath();
    l.arc(toPx(x), toPx(z), len(2 + r() * 3), 0, Math.PI * 2);
    l.fill();
  }

  // Grass islands in the margin of the castle area (the buildings stand inside it).
  l.fillStyle = '#00ff00';
  let islands = 0;
  for (let i = 0; i < 2000 && islands < 22; i++) {
    const x = area.minX + r() * (area.maxX - area.minX), z = area.minZ + r() * (area.maxZ - area.minZ);
    if (inBox(x, z, inner) || Math.abs(x - gate.x) < 5) continue;
    islands++;
    const rx = 1.4 + r() * 1.6, rz = 1.2 + r() * 1.4;
    l.beginPath();
    l.ellipse(toPx(x), toPx(z), len(rx), len(rz), r() * Math.PI, 0, Math.PI * 2);
    l.fill();
  }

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

  const base = l.getImageData(0, 0, PX, PX);
  let data = base.data;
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
  let blurred = g.getImageData(0, 0, PX, PX).data;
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
  const grassUnder = (patches: { x: number; z: number; r: number }[], bare: { x: number; z: number; r: number }[] = []): void => {
    const img = new ImageData(new Uint8ClampedArray(base.data), PX, PX);
    const d = img.data;
    const disc = (x: number, z: number, r: number, grass = true): void => {
      const cx = toPx(x), cz = toPx(z), rr = len(r);
      for (let pz = Math.max(0, Math.floor(cz - rr)); pz <= Math.min(PX - 1, Math.ceil(cz + rr)); pz++)
        for (let px = Math.max(0, Math.floor(cx - rr)); px <= Math.min(PX - 1, Math.ceil(cx + rr)); px++) {
          const k = (pz * PX + px) * 4;
          // grass instead of paving and dirt; water, its rim (B = depth) stays as it is
          if (Math.hypot(px + 0.5 - cx, pz + 0.5 - cz) <= rr && base.data[k + 2] === 0) {
            d[k] = grass ? 0 : 255;
            d[k + 1] = grass ? 255 : 0;
          }
        }
    };
    for (const p of patches) {
      // a round patch with a few bumps, the same every time for the same spot
      const pr = seedrandom.alea(`site ${p.x.toFixed(1)} ${p.z.toFixed(1)}`);
      disc(p.x, p.z, p.r);
      for (let i = 0; i < 4; i++) {
        const a = pr() * Math.PI * 2, dist = p.r * (0.6 + pr() * 0.4);
        disc(p.x + Math.cos(a) * dist, p.z + Math.sin(a) * dist, p.r * (0.35 + pr() * 0.25));
      }
    }
    for (const c of bare) disc(c.x, c.z, c.r, false); // the heaps on paving (user 07.12.)
    l.putImageData(img, 0, 0);
    data = l.getImageData(0, 0, PX, PX).data;
    g.clearRect(0, 0, PX, PX);
    g.drawImage(layer, 0, 0);
    blurred = g.getImageData(0, 0, PX, PX).data;
    texture.needsUpdate = true;
  };
  return { texture, grassAt: (x, z) => sample(x, z, 1), pavedAt: (x, z) => sample(x, z, 0), depthAt, grassUnder };
}

// Grass all around a point (so a trunk or bush never stands on the paving edge).
const grassy = (m: TerrainMap, x: number, z: number, rad: number): boolean =>
  [[0, 0], [rad, 0], [-rad, 0], [0, rad], [0, -rad]].every(([dx, dz]) => m.grassAt(x + dx, z + dz) > 0.5);
const clearOfWork = (x: number, z: number, rad: number): boolean =>
  toBox(x, z) > 1 + rad && Math.hypot(x - start.x, z - start.z) > 3 + rad && clearOfProps(x, z, rad);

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
  const ca = Math.cos(pond.angle), sa = Math.sin(pond.angle);
  const br = bridgePlacement();
  const along = { x: Math.sin(br.yaw), z: Math.cos(br.yaw) };
  const pole = (x: number, z: number): ModelPlacement => ({ x, z, yaw: 0, scale: 1, model: 'poleLight' });
  const poleLights = [
    pole(pond.x + ca * (pond.rx + 3), pond.z + sa * (pond.rx + 3)), // on the shore of the big pond
    pole(br.x - along.x * (BRIDGE_LENGTH / 2 + 1.5) + along.z * 3.4, br.z - along.z * (BRIDGE_LENGTH / 2 + 1.5) - along.x * 3.4), // at the bridge
    pole(gate.x - 4.5, (gate.z + start.z) / 2), // halfway between the castle area and the start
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
    const x = (r() - 0.5) * (WORLD - 6), z = (r() - 0.5) * (WORLD - 6);
    const d = toBox(x, z);
    if (d < minD || d > maxD) continue;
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
  for (let i = 0; i < 480; i++) {
    const x = (r() - 0.5) * (WORLD - 6), z = (r() - 0.5) * (WORLD - 6);
    const n = 1 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) add(x + (r() - 0.5) * 2.2, z + (r() - 0.5) * 2.2);
  }
  return out;
}

export function flowerClusters(m: TerrainMap): THREE.Vector3[] {
  const r = seedrandom.alea('oms-flowers');
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < 1500 && out.length < 150; i++) {
    const x = (r() - 0.5) * (WORLD - 6), z = (r() - 0.5) * (WORLD - 6);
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
    const x = area.minX - 4 + r() * (area.maxX - area.minX + 8), z = area.minZ - 4 + r() * (start.z + 20 - area.minZ);
    if (m.pavedAt(x, z) > 0.5 && !inBox(x, z, inner) && Math.hypot(x - bridge.x, z - bridge.z) > BRIDGE_LENGTH / 2 + 0.5) out.push({ x, z, yaw: r() * Math.PI * 2, scale: 0.07 + r() * 0.09 });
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
  const bridge = bridgePlacement();
  const along = { x: Math.sin(bridge.yaw), z: Math.cos(bridge.yaw) };
  const yawAlong = bridge.yaw;
  // lanterns: either side of the road between the castle area and the start, and before the bridge
  const lanterns: Placement[] = [];
  for (const side of [-1, 1]) {
    lanterns.push({ x: gate.x + side * 3.6, z: gate.z + 2.5, yaw: 0, scale: LANTERN_SCALE });
    lanterns.push({ x: start.x + side * 4.2, z: start.z + 4.2, yaw: 0, scale: LANTERN_SCALE });
  }
  const benches: Placement[] = [
    { x: start.x - 2, z: start.z + 6, yaw: Math.PI, scale: BENCH_SCALE },
    { x: start.x + 6, z: start.z + 2, yaw: -Math.PI / 2, scale: BENCH_SCALE },
  ];
  // fences beside the road from the start to the bridge, a gap at the bridge
  const fences: Placement[] = [];
  const toBridge = Math.hypot(bridge.x - start.x, bridge.z - start.z);
  for (let t = 4; t < toBridge + 12; t += 2.2) {
    if (Math.abs(t - toBridge) < BRIDGE_LENGTH / 2 + 1) continue;
    const x = start.x + along.x * t, z = start.z + along.z * t;
    for (const side of [-1, 1]) fences.push({ x: x + side * along.z * 3.4, z: z - side * along.x * 3.4, yaw: yawAlong + Math.PI / 2, scale: 1 });
  }
  return { lanterns, benches, fences };
}
