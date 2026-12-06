import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { TUNING } from '../config';
import type { Castle } from '../game/blueprint';
import { ghostVisible, reachable } from './castleSite';

const castle = JSON.parse(readFileSync('public/castle.json', 'utf8')) as Castle;
const ladders = TUNING.ladders as Record<number, { x: number; z: number; yaw: number; top: number }[]>;

test('every block of buildings 1 and 2 is reachable from the ground or a ladder', () => {
  for (const b of [1, 2]) expect(reachable(castle.buildings[b - 1], ladders[b] ?? []).every(Boolean), castle.buildings[b - 1].name).toBe(true);
});

test('a block 10 m up in the middle of a building is not reachable from the ground', () => {
  const plan = { ...castle.buildings[1], blocks: [{ m: 'stein' as const, p: [-30, 15, 8] as [number, number, number], s: [1, 1, 1] as [number, number, number], r: [0, 0, 0] as [number, number, number], c: '#888' }] };
  expect(reachable(plan, [])).toEqual([false]);
});

test('only the unbuilt blocks of the current building show an outline', () => {
  expect(ghostVisible(2, 2, false)).toBe(true);
  expect(ghostVisible(2, 2, true)).toBe(false);
  expect(ghostVisible(3, 2, false)).toBe(false);
  expect(ghostVisible(1, 2, false)).toBe(false);
});

test('a roof block 3.9 m up in the middle of a building is reachable from inside (concept: every building is walkable)', () => {
  const plan = { ...castle.buildings[1], blocks: [...castle.buildings[1].blocks.slice(0, 20), { m: 'balken' as const, p: [-30, 5.82, 12] as [number, number, number], s: [6.2, 0.36, 0.42] as [number, number, number], r: [0, 0, 0] as [number, number, number], c: '#888' }] };
  expect(reachable(plan, []).at(-1)).toBe(true);
});
