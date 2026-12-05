// Water (folio-2025 Water.js): surface at -0.3 m, the floor sinks with the painted depth (terrain B) down to -1.5 m.
// The figure follows the ground down the shore and stops where the ground would be under water.
export const WATER_SURFACE = -0.3;
export const WATER_DEPTH = -1.5;
const DRY_MARGIN = 0.05; // m above the surface where the figure stops, TESTWERT

export const groundAtDepth = (depth: number): number => depth * WATER_DEPTH + 0; // + 0: no -0 on dry ground

export const canWade = (depth: number): boolean => groundAtDepth(depth) > WATER_SURFACE + DRY_MARGIN;

// Bridge: a walking surface over the water. It counts when it is at most one step above the feet (so the figure walks
// up the arched deck, but does not pop onto it from below or onto a rail).
export const BRIDGE_STEP = 0.45; // m, the figure's step height (player.ts STEP)
const onBridge = (bridge: number | null, feetY: number): bridge is number => bridge !== null && bridge <= feetY + BRIDGE_STEP;

export const surfaceAt = (depth: number, bridge: number | null, feetY: number): number => {
  const ground = groundAtDepth(depth);
  return onBridge(bridge, feetY) ? Math.max(ground, bridge) : ground;
};

export const walkable = (depth: number, bridge: number | null, feetY: number): boolean => onBridge(bridge, feetY) || canWade(depth);
