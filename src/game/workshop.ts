// Collision circles of the Bauhütte in model space (Blender x, y; r in m), from the shed in tools/blender/build_models.py:
// four corner posts, the plank back wall (y = +1.3), the work bench (y = +0.65) and the stones stacked beside it.
// The open front faces Blender -y (exported +Z) and stays free.
export const WORKSHOP_COLLIDERS: readonly [x: number, y: number, r: number][] = [
  [-1.8, 1.3, 0.2], [1.8, 1.3, 0.2], [-1.8, -1.3, 0.2], [1.8, -1.3, 0.2],
  [-1.2, 1.3, 0.25], [-0.6, 1.3, 0.25], [0, 1.3, 0.25], [0.6, 1.3, 0.25], [1.2, 1.3, 0.25],
  [-0.8, 0.65, 0.45], [0.6, 0.65, 0.45],
  [2.45, 0, 0.45],
];
