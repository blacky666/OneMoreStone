import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { leafMatrix } from './facing';

describe('foliage facing', () => {
  it('turns the leaf planes towards the current camera direction, also when the view is turned around', () => {
    for (const theta of [Math.PI / 4, Math.PI / 4 + Math.PI, -1.2]) {
      const toward = new THREE.Vector3().setFromSphericalCoords(1, 0.9, theta);
      const m = leafMatrix(new THREE.Matrix4(), toward, 0.7, new THREE.Vector3(3, 1, -2), 1.5);
      const normal = new THREE.Vector3(0, 0, 1).transformDirection(m);
      expect(normal.dot(toward)).toBeGreaterThan(0.999);
      expect(new THREE.Vector3().setFromMatrixPosition(m).toArray()).toEqual([3, 1, -2]);
    }
  });
});
