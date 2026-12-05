// Leaf planes face the camera (folio-2025 Foliage.js: random roll, lookAt the default camera direction). His camera never
// turns; ours does (middle mouse), so the planes are re-aimed at the current camera direction. Otherwise their back
// faces point at the camera after ~90° and are culled: trees and bushes lose their leaves (user 05.12.).
import * as THREE from 'three';

const helper = new THREE.Object3D();

export function leafMatrix(out: THREE.Matrix4, toward: THREE.Vector3, roll: number, position: THREE.Vector3, scale: number): THREE.Matrix4 {
  helper.position.set(0, 0, 0);
  helper.up.set(Math.sin(roll), Math.cos(roll), 0);
  helper.lookAt(toward);
  helper.position.copy(position);
  helper.scale.setScalar(scale);
  helper.updateMatrix();
  return out.copy(helper.matrix);
}
