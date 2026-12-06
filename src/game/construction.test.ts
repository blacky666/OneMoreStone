import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { Castle } from './blueprint';
import { Construction, type PlaceEvent } from './construction';

const castle = JSON.parse(readFileSync('public/castle.json', 'utf8')) as Castle;

// Place every block of the current building, any material, in order of availability.
function finishCurrent(c: Construction): PlaceEvent[] {
  const ev: PlaceEvent[] = [];
  const b = c.building;
  while (!c.complete(b)) {
    const m = c.neededMaterials()[0];
    ev.push(c.place(c.placeable(m)[0])!);
  }
  return ev;
}

test('placeable per material: next 6 stones of the active section', () => {
  const c = new Construction(castle);
  expect(c.placeable('stein')).toEqual([0, 1, 2, 3, 4, 5]);
  expect(c.placeable('holz')).toEqual([]);
});

test('stones can be placed in building 2 while wood would be next', () => {
  const c = new Construction(castle);
  c.completeCurrent();
  const plan = castle.buildings[1];
  const stones = plan.blocks.map((b, i) => [b.m, i] as const).filter(([m, i]) => m === 'stein' && i <= plan.sections[0].to);
  expect(c.placeable('stein')[0]).toBe(stones[0][1]);
  expect(c.placeable('holz').length).toBeGreaterThan(0);
});

test('Feldsteinmauer: 2 section events, last one also building', () => {
  const c = new Construction(castle);
  const ev: PlaceEvent[] = [];
  while (!c.complete(1)) ev.push(c.place(c.placeable('stein')[0])!);
  expect(ev.filter((e) => e.section)).toHaveLength(2);
  expect(ev.at(-1)).toEqual({ section: true, building: true });
  expect(c.building).toBe(2);
});

test('after both buildings: 5 sections, building 3 current and locked', () => {
  const c = new Construction(castle);
  const ev = [...finishCurrent(c), ...finishCurrent(c)];
  expect(ev.filter((e) => e.section)).toHaveLength(5);
  expect(ev.filter((e) => e.building)).toHaveLength(2);
  expect(c.building).toBe(3);
  expect(c.locked()).toBe(true);
  expect(c.placeable('stein')).toEqual([]);
});

test('a block outside the window is refused', () => {
  expect(new Construction(castle).place(10)).toBeNull();
});

test('the next section opens only when the active one is done', () => {
  const c = new Construction(castle);
  for (let i = 0; i < 20; i++) c.place(c.placeable('stein')[0]);
  expect(c.activeSection(1)).toBe(0);
  expect(c.placeable('stein')).toEqual([20]);
  c.place(20);
  expect(c.activeSection(1)).toBe(1);
  expect(c.placeable('stein')[0]).toBe(21);
});

test('neededMaterials tells which material the active section still wants', () => {
  expect(new Construction(castle).neededMaterials()).toEqual(['stein']);
});

test('share of a building', () => {
  const c = new Construction(castle);
  c.buildTo(0.5);
  expect(c.share(1)).toBeCloseTo(20 / 41, 1);
  expect(c.share(2)).toBe(0);
});

test('encode/decode round trip mid building 2', () => {
  const c = new Construction(castle);
  c.completeCurrent();
  c.buildTo(0.5);
  const d = Construction.decode(castle, c.encode());
  expect(d.building).toBe(2);
  expect(d.placed(2)).toEqual(c.placed(2));
  expect(d.placed(1).every(Boolean)).toBe(true);
});

test('decode of garbage starts fresh at building 1', () => {
  expect(Construction.decode(castle, 'xyz').building).toBe(1);
  expect(Construction.decode(castle, '').building).toBe(1);
});

test('assign takes over building and placed blocks of another state', () => {
  const a = new Construction(castle);
  const b = new Construction(castle);
  b.completeCurrent();
  b.buildTo(0.3);
  a.assign(b);
  expect(a.building).toBe(2);
  expect(a.placed(2)).toEqual(b.placed(2));
  b.place(b.placeable(b.neededMaterials()[0])[0]);
  expect(a.count(2)).not.toBe(b.count(2));
});
