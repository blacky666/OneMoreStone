import { readFileSync } from 'node:fs';
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { TUNING } from '../config';
import type { Castle } from '../game/blueprint';
import { rayHitsBlock, reachable } from './castleSite';

const castle = JSON.parse(readFileSync('public/castle.json', 'utf8')) as Castle;
const ladders = TUNING.ladders as Record<number, { x: number; z: number; yaw: number; top: number }[]>;

test('every block of buildings 1 and 2 is reachable from the ground or a ladder', () => {
  for (const b of [1, 2]) expect(reachable(castle.buildings[b - 1], ladders[b] ?? []).every(Boolean), castle.buildings[b - 1].name).toBe(true);
});

test('a block 10 m up in the middle of a building is not reachable from the ground', () => {
  const plan = { ...castle.buildings[1], blocks: [{ m: 'stein' as const, p: [-30, 15, 8] as [number, number, number], s: [1, 1, 1] as [number, number, number], r: [0, 0, 0] as [number, number, number], c: '#888' }] };
  expect(reachable(plan, [])).toEqual([false]);
});



test('a roof block 3.9 m up in the middle of a building is reachable from inside (concept: every building is walkable)', () => {
  const plan = { ...castle.buildings[1], blocks: [...castle.buildings[1].blocks.slice(0, 20), { m: 'balken' as const, p: [-30, 5.82, 12] as [number, number, number], s: [6.2, 0.36, 0.42] as [number, number, number], r: [0, 0, 0] as [number, number, number], c: '#888' }] };
  expect(reachable(plan, []).at(-1)).toBe(true);
});

test('a slot lights only when the aim ray really passes through its block (user 07.12.: "genau zielen")', () => {
  // a 0.6 x 0.3 x 0.3 block at (0, 2, 0), turned 90 degrees
  const m = new THREE.Matrix4().compose(new THREE.Vector3(0, 2, 0), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2), new THREE.Vector3(0.6, 0.3, 0.3));
  const from = new THREE.Vector3(0, 2, 5);
  const dir = new THREE.Vector3(0, 0, -1);
  expect(rayHitsBlock(from, dir, m)).toBeCloseTo(5 - 0.3); // turned: the long side faces along z
  expect(rayHitsBlock(new THREE.Vector3(0, 2.3, 5), dir, m)).toBeNull(); // 0.3 m above: misses (old rule: 0.8 m counted)
  expect(rayHitsBlock(new THREE.Vector3(0.1, 2.1, 5), dir, m)).not.toBeNull();
  expect(rayHitsBlock(from, new THREE.Vector3(0, 0, 1), m)).toBeNull(); // behind the eye
});
