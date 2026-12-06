import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { TUNING } from '../config';
import type { Castle } from '../game/blueprint';
import { reachable } from './castleSite';

const castle = JSON.parse(readFileSync('public/castle.json', 'utf8')) as Castle;
const ladders = TUNING.ladders as Record<number, { x: number; z: number; yaw: number; top: number }[]>;

test('every block of buildings 1 and 2 is reachable from the ground or a ladder', () => {
  for (const b of [1, 2]) expect(reachable(castle.buildings[b - 1], ladders[b] ?? []).every(Boolean), castle.buildings[b - 1].name).toBe(true);
});

test('a block 10 m up in the middle of a building is not reachable from the ground', () => {
  const plan = { ...castle.buildings[1], blocks: [{ m: 'stein' as const, p: [-30, 15, 8] as [number, number, number], s: [1, 1, 1] as [number, number, number], r: [0, 0, 0] as [number, number, number], c: '#888' }] };
  expect(reachable(plan, [])).toEqual([false]);
});
