import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { TUNING } from '../config';
import { blockCenter, type Castle } from './blueprint';
import { Resources, grove, nodeCentre, pileClearings, sitePatches, occupancy, strikeCount, toolFor } from './resources';

const castle = JSON.parse(readFileSync('public/castle.json', 'utf8')) as Castle;
const free = () => false;
const fresh = (building = 1): Resources => {
  const r = new Resources(castle);
  r.layout(building, free);
  return r;
};
const rock = (r: Resources) => r.nodes.find((n) => n.kind === 'rock')!;
const pile = (r: Resources, m: string) => r.piles.find((p) => p.material === m)!;

test('a fresh rock needs 8 strikes per stone (user: 8 at the start)', () => {
  const r = fresh();
  for (let i = 0; i < 7; i++) expect(r.hit(rock(r).id, 8, false)).toBeNull();
  expect(r.hit(rock(r).id, 8, false)).toBe('stein');
  expect(pile(r, 'stein').count).toBe(1);
});

test('fewer strikes needed after an upgrade mid-stone: the stone does not take longer than the new count', () => {
  const r = fresh();
  r.hit(rock(r).id, 8, false); // 1 of 8
  expect(r.hit(rock(r).id, 2, false)).toBeNull(); // now 2 per stone: 1 of 2
  expect(r.hit(rock(r).id, 2, false)).toBe('stein');
});

test('a rock regrows 60 s after its 10th stone', () => {
  const r = fresh();
  const n = rock(r);
  for (let i = 0; i < TUNING.rockStones; i++) r.hit(n.id, 1, false);
  expect(n.regrow).toBe(60);
  expect(r.hit(n.id, 1, false)).toBeNull();
  r.update(59);
  expect(n.regrow).toBeGreaterThan(0);
  r.update(1);
  expect(n.regrow).toBe(0);
  expect(r.hit(n.id, 1, false)).toBe('stein');
});

test('take gives only whole pieces: logs weigh 1.5, 3 TE free -> 2 logs, 2 TE free -> 1 log (Konzept rev 203)', () => {
  const r = fresh(2);
  pile(r, 'holz').count = 5;
  expect(r.take('holz', 3)).toBe(2);
  expect(r.take('holz', 2)).toBe(1);
  expect(pile(r, 'holz').count).toBe(2);
});

test('pile holds 30 TE: 20 logs at most', () => {
  const r = fresh(2);
  expect(r.put('holz', 25)).toBe(20);
  expect(r.pileRoom('holz')).toBe(0);
});

test('a full pile takes no more stones from the rock', () => {
  const r = fresh();
  pile(r, 'stein').count = 30;
  expect(r.pileRoom('stein')).toBe(0);
  expect(r.hit(rock(r).id, 1, false)).toBeNull();
});

test('saw turns 1 log from the hands into 3 planks on the plank heap', () => {
  const r = fresh(2);
  expect(r.saw()).toBe(true);
  expect(pile(r, 'brett').count).toBe(3);
  pile(r, 'brett').count = 28;
  expect(r.saw()).toBe(false);
  expect(fresh(1).saw()).toBe(false);
});

test('trees behind brush cannot be cut until the brush is gone', () => {
  const r = fresh(2);
  const tree = r.nodes.find((n) => n.kind === 'tree')!;
  const brush = r.nodes.find((n) => n.kind === 'brush')!;
  expect(r.hit(tree.id, 99, false)).toBeNull();
  for (let i = 0; i < TUNING.brushHp; i++) r.hit(brush.id, 99, false); // brush: always 3 axe strikes (concept)
  expect(r.brushStanding()).toBe(false);
  for (let i = 0; i < 7; i++) expect(r.hit(tree.id, 8, false)).toBeNull();
  expect(r.hit(tree.id, 8, false)).toBe('holz');
});

test('no forest at building 1, forest and saw horse from building 2', () => {
  expect(fresh(1).nodes.some((n) => n.kind === 'tree')).toBe(false);
  const r = fresh(2);
  const trees = r.nodes.filter((n) => n.kind === 'tree');
  expect(trees).toHaveLength(8); // Konzept rev 203: 8 trees with 3 logs each, regrow after 90 s
  expect(trees.every((t) => t.left === 3)).toBe(true);
  expect(TUNING.treeRegrow).toBe(90);
  expect(r.sawHorse).not.toBeNull();
});

test('layout keeps nodes, piles, workshop and saw horse 3 m from the blocks of every building up to the current one', () => {
  for (let b = 1; b <= 13; b++) {
    const occ = occupancy(castle, b, 3);
    const r = new Resources(castle);
    r.layout(b, occ);
    const spots = [...r.nodes, ...r.piles, r.workshop, ...(r.sawHorse ? [r.sawHorse] : [])];
    for (const s of spots) expect(occ(s.x, s.z), `building ${b} spot ${s.x.toFixed(1)},${s.z.toFixed(1)}`).toBe(false);
  }
});

test('occupancy sees a block of the Feldsteinmauer', () => {
  const c = blockCenter(castle.buildings[0].blocks[0]);
  expect(occupancy(castle, 1, 3)(c.x, c.z)).toBe(true);
  expect(occupancy(castle, 1, 3)(c.x + 40, c.z)).toBe(false);
});

test('the nodes lie about 15 m from the building', () => {
  const r = fresh(1);
  const f = castle.buildings[0].blocks.map(blockCenter);
  const cx = f.reduce((s, p) => s + p.x, 0) / f.length;
  const cz = f.reduce((s, p) => s + p.z, 0) / f.length;
  const d = Math.hypot(rock(r).x - cx, rock(r).z - cz);
  expect(d).toBeGreaterThan(10);
  expect(d).toBeLessThan(25);
});

test('layout for the next building moves nodes and keeps pile contents', () => {
  const r = fresh(1);
  pile(r, 'stein').count = 7;
  const before = rock(r).x + rock(r).z;
  r.layout(2, free);
  expect(rock(r).x + rock(r).z).not.toBeCloseTo(before);
  expect(pile(r, 'stein').count).toBe(7);
});

test('double yield gives two stones per finish', () => {
  const r = fresh();
  r.hit(rock(r).id, 1, true);
  expect(pile(r, 'stein').count).toBe(2);
});

test('json round trip', () => {
  const r = fresh(2);
  pile(r, 'brett').count = 4;
  const d = Resources.decode(castle, JSON.parse(JSON.stringify(r.encode())));
  expect(d.encode()).toEqual(r.encode());
});

test('the whole Bauhütte (±WORKSHOP_HALF m) stands clear of the blocks, not only its centre', () => {
  for (let b = 1; b <= 13; b++) {
    const occ = occupancy(castle, b, 3);
    const r = new Resources(castle);
    r.layout(b, occ);
    const h = TUNING.workshopHalf;
    expect(h).toBeGreaterThan(2);
    const c = Math.cos(r.workshop.yaw), sn = Math.sin(r.workshop.yaw);
    for (const [ox, oz] of [[-h, -h], [h, -h], [h, h], [-h, h]]) expect(occ(r.workshop.x + ox * c + oz * sn, r.workshop.z - ox * sn + oz * c), `building ${b}`).toBe(false);
  }
});

test('strike counter: strikes done and needed for the current piece', () => {
  expect(strikeCount(8, 8)).toEqual({ done: 0, need: 8 }); // fresh rock
  expect(strikeCount(5, 8)).toEqual({ done: 3, need: 8 });
  expect(strikeCount(5, 2)).toEqual({ done: 0, need: 2 }); // bought Schlagkraft mid-stone
});

test('the right tool for a node: pick for rocks, axe for trees and brush', () => {
  expect(toolFor('rock')).toBe('pick');
  expect(toolFor('tree')).toBe('axe');
  expect(toolFor('brush')).toBe('axe');
});

test('marker targets: centre of the rocks, centre of the forest only once there is one', () => {
  expect(nodeCentre(fresh(1).nodes, 'tree')).toBeNull();
  const r = fresh(2);
  const trees = r.nodes.filter((n) => n.kind === 'tree');
  const c = nodeCentre(r.nodes, 'tree')!;
  expect(c.x).toBeCloseTo(trees.reduce((s, n) => s + n.x, 0) / trees.length);
  expect(c.z).toBeCloseTo(trees.reduce((s, n) => s + n.z, 0) / trees.length);
  expect(nodeCentre(r.nodes, 'rock')).not.toBeNull();
});

test('the trees stand as a small wood, not as an avenue (user 07.12.)', () => {
  const g = grove(8, 2);
  expect(g).toHaveLength(8);
  for (let i = 0; i < g.length; i++)
    for (let j = i + 1; j < g.length; j++) expect(Math.hypot(g[i][0] - g[j][0], g[i][1] - g[j][1])).toBeGreaterThanOrEqual(TUNING.groveGap - 1e-9);
  // irregular: no two trees on one line across or along
  expect(new Set(g.map((p) => p[1].toFixed(1))).size).toBeGreaterThan(5);
  expect(new Set(g.map((p) => p[0].toFixed(1))).size).toBeGreaterThan(5);
  // behind the brush and the log heap (local +z points to the building)
  expect(Math.max(...g.map((p) => p[1]))).toBeLessThan(0);
  // the same building gives the same wood (co-op, save), another building another one
  expect(grove(8, 2)).toEqual(g);
  expect(grove(8, 3)).not.toEqual(g);
});

test('grass patches lie under every mining site, the heaps stay on bare paving (user 07.12.)', () => {
  const r = new Resources(castle);
  r.layout(2, () => false);
  const patches = sitePatches(r);
  const covered = (x: number, z: number, margin: number) => patches.some((p) => Math.hypot(p.x - x, p.z - z) + margin <= p.r);
  for (const n of r.nodes) expect(covered(n.x, n.z, 1.5)).toBe(true);
  expect(covered(r.sawHorse!.x, r.sawHorse!.z, 1)).toBe(true);
  // the Bauhütte is a building: it keeps the paving
  expect(covered(r.workshop.x, r.workshop.z, 0)).toBe(false);
  // the heaps are cleared again (user 07.12.: in the grass you do not see them), large enough for a full heap
  const bare = pileClearings(r);
  for (const m of ['stein', 'holz', 'brett'] as const) {
    const p = r.pile(m)!;
    expect(bare.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 0.01 && c.r >= 2.1)).toBe(true);
  }
  // building 1 has no wood: no clearing and no patch at the unused heaps in the corner
  const r1 = new Resources(castle);
  r1.layout(1, () => false);
  expect(sitePatches(r1).some((p) => Math.hypot(p.x, p.z) < p.r)).toBe(false);
  expect(pileClearings(r1).map((c) => c.x)).toEqual([r1.pile('stein')!.x]);
});
