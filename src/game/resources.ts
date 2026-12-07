// Mining sites and heaps (concept "Abbauorte", "Lieferkette"): rocks (pickaxe, from building 1), trees behind brush
// (axe, from building 2), a heap per material beside them, the Bauhütte and, from building 2, the saw horse beside the
// Holzfällerhütte. When a building is finished the sites wander to the next one (user 06.12.); heap contents move along.
// Pure logic: no three.js, positions in metres on the ground.
import { BLOCK, TUNING } from '../config';
import { MATERIAL, blockCenter, type Castle, type MaterialId } from './blueprint';
import type { ToolId } from './team';

export type NodeKind = 'rock' | 'tree' | 'brush';

// Middle of all nodes of a kind (way marker target), null when there are none (no forest at building 1).
export function nodeCentre(nodes: { kind: NodeKind; x: number; z: number }[], kind: NodeKind): { x: number; z: number } | null {
  const ns = nodes.filter((n) => n.kind === kind);
  if (!ns.length) return null;
  return { x: ns.reduce((s, n) => s + n.x, 0) / ns.length, z: ns.reduce((s, n) => s + n.z, 0) / ns.length };
}

// The tool the figure takes in hand for a node (user 06.12.: switched automatically).
export function toolFor(kind: NodeKind): ToolId {
  return kind === 'rock' ? 'pick' : 'axe';
}

export interface Node {
  id: number;
  kind: NodeKind;
  x: number;
  z: number;
  hp: number; // strikes left until the next piece
  left: number; // pieces left until it regrows (brush: 1 while standing, 0 when cleared)
  regrow: number; // s until it stands again, 0 = standing
}

export interface PileState {
  material: MaterialId;
  x: number;
  z: number;
  count: number; // pieces
}

export interface Spot {
  x: number;
  z: number;
  yaw: number; // facing the building
}

export interface ResourcesJson {
  building: number;
  nodes: Node[];
  piles: PileState[];
  workshop: Spot;
  sawHorse: Spot | null;
}

type Blocked = (x: number, z: number) => boolean;

// Ground cells within `margin` metres of any block of buildings 1..upTo (2 m grid, exact enough for spacing sites).
export function occupancy(castle: Castle, upTo: number, margin: number): Blocked {
  const cell = 2;
  const set = new Set<string>();
  for (const plan of castle.buildings.slice(0, upTo)) {
    for (const b of plan.blocks) {
      const c = blockCenter(b);
      const r = margin + (Math.max(b.s[0], b.s[2]) * BLOCK) / 2;
      for (let x = Math.floor((c.x - r) / cell); x <= Math.floor((c.x + r) / cell); x++)
        for (let z = Math.floor((c.z - r) / cell); z <= Math.floor((c.z + r) / cell); z++) set.add(`${x},${z}`);
    }
  }
  return (x, z) => set.has(`${Math.floor(x / cell)},${Math.floor(z / cell)}`);
}

// Strikes done and needed for the current piece of a node (shown in the hint while mining).
export function strikeCount(left: number, need: number): { done: number; need: number } {
  return { done: Math.max(0, need - left), need };
}

// Grass under the mining sites (user 07.12.: they stood on the paving): a circle round every node and the saw horse;
// overlapping circles merge into one meadow. The Bauhütte is a building and keeps the paving.
export function sitePatches(r: { nodes: { kind: NodeKind; x: number; z: number }[]; sawHorse: Spot | null }): { x: number; z: number; r: number }[] {
  const rad = TUNING.sitePatch;
  return [...r.nodes, ...(r.sawHorse ? [r.sawHorse] : [])].map((p) => ({ x: p.x, z: p.z, r: rad }));
}

// The heaps in use lie on bare paving, cut out of that grass (user 07.12.: in the grass you do not see them).
export function pileClearings(r: { nodes: { kind: NodeKind }[]; piles: PileState[]; sawHorse: Spot | null }): { x: number; z: number; r: number }[] {
  const used = (m: MaterialId): boolean => m === 'stein' || (m === 'holz' && r.nodes.some((n) => n.kind === 'tree')) || (m === 'brett' && r.sawHorse !== null);
  return r.piles.filter((p) => used(p.material)).map((p) => ({ x: p.x, z: p.z, r: TUNING.pileClearing }));
}

// Local layouts (metres, +z towards the building).
const ROCKS = [[-3.2, 0], [0, -1.2], [3.2, 0]] as const;
// The trees: a small wood behind the brush (user 07.12.: not an avenue), scattered in an oval with TUNING.groveGap
// between trunks. Seeded by the building, so host, guests and the save agree and every building has its own wood.
export function grove(n: number, seed: number): [number, number][] {
  let s = (seed * 2654435761) >>> 0 || 1;
  const rnd = (): number => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const [rx, rz] = TUNING.groveSize;
  const cz = -1.3 - rz; // front edge 1.3 m behind the brush line
  let gap = TUNING.groveGap;
  for (;;) {
    const pts: [number, number][] = [];
    for (let tries = 0; tries < 4000 && pts.length < n; tries++) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd());
      const p: [number, number] = [Math.cos(a) * r * rx, cz + Math.sin(a) * r * rz];
      if (pts.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) >= gap)) pts.push(p);
    }
    if (pts.length === n) return pts;
    gap *= 0.95; // too tight for this many trees: a little closer
  }
}
const CLUSTER_GAP = 6; // m between groups, TESTWERT

export class Resources {
  building = 1;
  nodes: Node[] = [];
  piles: PileState[] = [];
  workshop: Spot = { x: 0, z: 0, yaw: 0 };
  sawHorse: Spot | null = null;

  constructor(readonly castle: Castle) {
    for (const m of ['stein', 'holz', 'brett'] as MaterialId[]) this.piles.push({ material: m, x: 0, z: 0, count: 0 });
  }

  pile(m: MaterialId): PileState | undefined {
    return this.piles.find((p) => p.material === m);
  }

  private centre(building: number): { x: number; z: number } {
    const plan = this.castle.buildings[Math.min(building, this.castle.buildings.length) - 1];
    let x = 0;
    let z = 0;
    for (const b of plan.blocks) {
      const c = blockCenter(b);
      x += c.x;
      z += c.z;
    }
    return { x: x / plan.blocks.length, z: z / plan.blocks.length };
  }

  // Finds a free place for a group of points (local offsets, +z towards `from`) on rings around `from`.
  private place(from: { x: number; z: number }, radius: number, offsets: readonly (readonly [number, number])[], blocked: Blocked, used: { x: number; z: number }[]): { pts: { x: number; z: number }[]; yaw: number } {
    for (let r = radius; r < radius + 90; r += 3) {
      for (let k = 0; k < 24; k++) {
        const a = (k * Math.PI) / 12; // 0 = south of the building, then round
        const cx = from.x + Math.sin(a) * r;
        const cz = from.z + Math.cos(a) * r;
        const yaw = Math.atan2(from.x - cx, from.z - cz); // local +z towards the building
        const sin = Math.sin(yaw);
        const cos = Math.cos(yaw);
        const pts = offsets.map(([ox, oz]) => ({ x: cx + ox * cos + oz * sin, z: cz - ox * sin + oz * cos }));
        if (pts.some((p) => blocked(p.x, p.z) || used.some((u) => Math.hypot(u.x - p.x, u.z - p.z) < CLUSTER_GAP))) continue;
        used.push(...pts);
        return { pts, yaw };
      }
    }
    throw new Error('no free place for mining sites');
  }

  // Puts the sites around building `building` (the current one). `blocked` says where they must not stand.
  layout(building: number, blocked: Blocked): void {
    this.building = building;
    const c = this.centre(building);
    const used: { x: number; z: number }[] = [];
    if (this.sawHorse) used.push(this.sawHorse, this.pile('brett')!);
    if (building >= 2 && !this.sawHorse) {
      // beside the Holzfällerhütte, stays there (concept: "Sägebock in der Holzfällerhütte")
      const s = this.place(this.centre(2), 5, [[0, 0], [2, 0]], blocked, used);
      this.sawHorse = { ...s.pts[0], yaw: s.yaw };
      Object.assign(this.pile('brett')!, s.pts[1]);
    }
    const rocks = this.place(c, TUNING.siteDistance, [...ROCKS.slice(0, TUNING.rocksPerSite), [0, 3]], blocked, used);
    const nodes: Node[] = rocks.pts.slice(0, -1).map((p, i) => ({ id: i, kind: 'rock', ...p, hp: TUNING.strikeBase, left: TUNING.rockStones, regrow: 0 }));
    Object.assign(this.pile('stein')!, rocks.pts.at(-1));
    if (building >= 2) {
      const wood = this.place(c, TUNING.siteDistance, [...grove(TUNING.treesPerSite, building), [0, 1.5], [0, 4.5]], blocked, used);
      const trees = wood.pts.slice(0, TUNING.treesPerSite);
      trees.forEach((p, i) => nodes.push({ id: 10 + i, kind: 'tree', ...p, hp: TUNING.strikeBase, left: TUNING.treeLogs, regrow: 0 }));
      const brushWasCleared = this.nodes.some((n) => n.kind === 'brush' && n.left === 0);
      nodes.push({ id: 20, kind: 'brush', ...wood.pts[TUNING.treesPerSite], hp: brushWasCleared ? 0 : TUNING.brushHp, left: brushWasCleared ? 0 : 1, regrow: 0 });
      Object.assign(this.pile('holz')!, wood.pts[TUNING.treesPerSite + 1]);
    }
    const h = TUNING.workshopHalf;
    const ws = this.place(c, TUNING.siteDistance - 3, [[0, 0], [-h, -h], [h, -h], [h, h], [-h, h]], blocked, used);
    this.workshop = { ...ws.pts[0], yaw: ws.yaw };
    this.nodes = nodes;
  }

  brushStanding(): boolean {
    return this.nodes.some((n) => n.kind === 'brush' && n.left > 0);
  }

  // Free room on the heap of m in whole pieces.
  pileRoom(m: MaterialId): number {
    const p = this.pile(m);
    if (!p) return 0;
    const w = MATERIAL[m].weight;
    return Math.max(0, Math.floor((TUNING.pileCapacity - p.count * w) / w));
  }

  // One strike; returns the material when a piece was finished and laid on its heap (two with `double`, if room).
  // One strike. `need` = strikes per piece right now (Team.strikes); the brush always takes brushHp strikes.
  hit(id: number, need: number, double: boolean): MaterialId | null {
    const n = this.nodes.find((x) => x.id === id);
    if (!n || n.regrow > 0 || n.left <= 0) return null;
    if (n.kind === 'brush') {
      n.hp -= 1;
      if (n.hp <= 0) n.left = 0;
      return null;
    }
    if (n.kind === 'tree' && this.brushStanding()) return null;
    const m: MaterialId = n.kind === 'rock' ? 'stein' : 'holz';
    if (this.pileRoom(m) <= 0) return null;
    n.hp = Math.min(n.hp, need) - 1;
    if (n.hp > 0) return null;
    n.hp = need;
    n.left--;
    if (n.left <= 0) n.regrow = n.kind === 'rock' ? TUNING.rockRegrow : TUNING.treeRegrow;
    this.pile(m)!.count += Math.min(double ? 2 : 1, this.pileRoom(m));
    return m;
  }

  update(dt: number): void {
    for (const n of this.nodes) {
      if (n.regrow <= 0) continue;
      n.regrow = Math.max(0, n.regrow - dt);
      if (n.regrow === 0) n.left = n.kind === 'rock' ? TUNING.rockStones : TUNING.treeLogs;
    }
  }

  // Takes whole pieces that fit into `freeTE` carry units.
  take(m: MaterialId, freeTE: number): number {
    const p = this.pile(m);
    if (!p) return 0;
    const n = Math.max(0, Math.min(p.count, Math.floor(freeTE / MATERIAL[m].weight)));
    p.count -= n;
    return n;
  }

  // Lays pieces back; returns how many the heap took.
  put(m: MaterialId, n: number): number {
    const k = Math.max(0, Math.min(n, this.pileRoom(m)));
    if (k > 0) this.pile(m)!.count += k;
    return k;
  }

  // Saw horse: one log the player brings in becomes planks on the plank heap beside it.
  saw(): boolean {
    if (!this.sawHorse || this.pileRoom('brett') < TUNING.sawPlanks) return false;
    this.pile('brett')!.count += TUNING.sawPlanks;
    return true;
  }

  encode(): ResourcesJson {
    return {
      building: this.building,
      nodes: this.nodes.map((n) => ({ ...n })),
      piles: this.piles.map((p) => ({ ...p })),
      workshop: { ...this.workshop },
      sawHorse: this.sawHorse ? { ...this.sawHorse } : null,
    };
  }

  static decode(castle: Castle, j: ResourcesJson): Resources {
    const r = new Resources(castle);
    r.building = j.building;
    r.nodes = j.nodes.map((n) => ({ ...n }));
    for (const p of j.piles) {
      const own = r.pile(p.material);
      if (own) Object.assign(own, p);
    }
    r.workshop = { ...j.workshop };
    r.sawHorse = j.sawHorse ? { ...j.sawHorse } : null;
    return r;
  }
}
