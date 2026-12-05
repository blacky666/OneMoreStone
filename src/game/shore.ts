// Water (folio-2025 Water.js): surface at -0.3 m, the floor sinks with the painted depth (terrain B) down to -1.5 m.
// The figure follows the ground down the shore and stops where the ground would be under water.
export const WATER_SURFACE = -0.3;
export const WATER_DEPTH = -1.5;
const DRY_MARGIN = 0.05; // m above the surface where the figure stops, TESTWERT

export const groundAtDepth = (depth: number): number => depth * WATER_DEPTH + 0; // + 0: no -0 on dry ground

export const canWade = (depth: number): boolean => groundAtDepth(depth) > WATER_SURFACE + DRY_MARGIN;
