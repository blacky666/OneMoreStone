import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { circleBlocks, showCarry, toolBar, type FigureParts } from './player';

const fig = (): FigureParts => {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshBasicNodeMaterial();
  const g = () => new THREE.Group();
  return { root: g(), armL: g(), armR: g(), legL: g(), legR: g(), pick: g(), axe: g(), carry: new THREE.InstancedMesh(geo, mat, 12), carryLog: new THREE.InstancedMesh(geo, mat, 12) };
};

test('carrying logs shows logs, no stones, no pick', () => {
  const f = fig();
  showCarry(f, 3, 'stone');
  showCarry(f, 2, 'log');
  expect(f.carryLog.count).toBe(2);
  expect(f.carry.count).toBe(0);
  expect(f.pick.visible).toBe(false);
});

test('planks use the log mesh, flat', () => {
  const f = fig();
  showCarry(f, 4, 'plank');
  expect(f.carryLog.count).toBe(4);
  const m = new THREE.Matrix4();
  f.carryLog.getMatrixAt(0, m);
  const s = new THREE.Vector3();
  m.decompose(new THREE.Vector3(), new THREE.Quaternion(), s);
  expect(s.y).toBeLessThan(0.1);
});

test('empty hands show the pick again', () => {
  const f = fig();
  showCarry(f, 2, 'log');
  showCarry(f, 0, 'stone');
  expect(f.carryLog.count).toBe(0);
  expect(f.pick.visible).toBe(true);
});

test('a rock blocks walking into it, but a figure caught inside a regrown rock can walk out', () => {
  const rock = { x: 0, z: 0, r: 1.2 };
  expect(circleBlocks({ x: 1.65, z: 0 }, { x: 1.55, z: 0 }, rock, 0.4)).toBe(true); // walking in
  expect(circleBlocks({ x: 3, z: 0 }, { x: 2.9, z: 0 }, rock, 0.4)).toBe(false); // free meadow
  expect(circleBlocks({ x: 0.5, z: 0 }, { x: 0.6, z: 0 }, rock, 0.4)).toBe(false); // inside, walking out
  expect(circleBlocks({ x: 0.5, z: 0 }, { x: 0.4, z: 0 }, rock, 0.4)).toBe(true); // inside, not deeper
});

test('empty hands hold the tool of the current job: the axe at a tree, the pick at a rock', () => {
  const f = fig();
  showCarry(f, 0, 'stone', 'axe');
  expect(f.axe.visible).toBe(true);
  expect(f.pick.visible).toBe(false);
  showCarry(f, 0, 'stone', 'pick');
  expect(f.pick.visible).toBe(true);
  expect(f.axe.visible).toBe(false);
  showCarry(f, 2, 'log', 'axe');
  expect(f.axe.visible).toBe(false);
  expect(f.pick.visible).toBe(false);
});

test('tool bar: owned tools with their quality, the one in hand marked', () => {
  expect(toolBar({ pick: 0 }, 'pick')).toEqual([{ id: 'pick', name: 'Holzhacke', active: true }]);
  expect(toolBar({ pick: 2, axe: 1 }, 'axe')).toEqual([
    { id: 'pick', name: 'Meisterhacke', active: false },
    { id: 'axe', name: 'Verstärkte Axt', active: true },
  ]);
});
