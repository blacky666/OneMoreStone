import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { showCarry, type FigureParts } from './player';

const fig = (): FigureParts => {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshBasicNodeMaterial();
  const g = () => new THREE.Group();
  return { root: g(), armL: g(), armR: g(), legL: g(), legR: g(), pick: g(), carry: new THREE.InstancedMesh(geo, mat, 12), carryLog: new THREE.InstancedMesh(geo, mat, 12) };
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
