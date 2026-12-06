import { readFileSync } from 'node:fs';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { BLOCK } from '../config';
import { MATERIAL, NEW_MATERIALS, blockMatrix, footprint, type Castle } from './blueprint';
// @ts-expect-error plain JS build script
import { generate } from '../../tools/blueprints/build.mjs';

const raw = readFileSync('public/castle.json', 'utf8');
const castle = JSON.parse(raw) as Castle;

describe('castle.json', () => {
  test('castle has 13 buildings, 19996 blocks, 81 sections (Konzept rev 203)', () => {
    expect(castle.buildings).toHaveLength(13);
    expect(castle.buildings.reduce((n, b) => n + b.blocks.length, 0)).toBe(19996);
    expect(castle.buildings.reduce((n, b) => n + b.sections.length, 0)).toBe(81);
  });

  test('sections cover every block exactly once, in order', () => {
    for (const b of castle.buildings) {
      expect(b.sections[0].from).toBe(0);
      expect(b.sections.at(-1)!.to).toBe(b.blocks.length - 1);
      b.sections.forEach((s, i) => i > 0 && expect(s.from).toBe(b.sections[i - 1].to + 1));
    }
  });

  test('every material in the plans is known', () => {
    for (const b of castle.buildings) for (const k of b.blocks) expect(MATERIAL[k.m], k.m).toBeDefined();
  });

  test('every building number has its new materials listed', () => {
    for (let n = 1; n <= 13; n++) expect(NEW_MATERIALS[n]).toBeDefined();
  });

  test('regenerating gives the committed file', () => {
    expect(JSON.stringify(generate())).toBe(raw);
  });
});

describe('geometry', () => {
  test('block size scales with BLOCK', () => {
    const m = blockMatrix({ m: 'stein', p: [0, 0, 0], s: [3, 1, 1], r: [0, 0, 0], c: '#fff' });
    const s = new THREE.Vector3();
    m.decompose(new THREE.Vector3(), new THREE.Quaternion(), s);
    expect(s.x).toBeCloseTo(3 * BLOCK);
  });

  test('BLOCK keeps the figure at 2.7 blocks', () => {
    expect(BLOCK * 2.7).toBeCloseTo(1.8);
  });

  test('Feldsteinmauer lies south of the courtyard', () => {
    expect(footprint(castle.buildings[0]).minZ).toBeGreaterThan(50 * BLOCK);
  });
});
