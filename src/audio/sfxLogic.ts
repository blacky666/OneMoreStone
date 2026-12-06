// Pure helpers of the sound effects (src/audio/sfx.ts), testable without a browser.

// A random variant index, never the one played last (user rule in SOUNDS.md: the same hit twice sounds robotic).
export function pickVariant(count: number, last: number, rnd: () => number = Math.random): number {
  if (count <= 1) return 0;
  if (last < 0 || last >= count) return Math.min(count - 1, Math.floor(rnd() * count));
  const i = Math.min(count - 2, Math.floor(rnd() * (count - 1)));
  return i >= last ? i + 1 : i;
}

// The figure's walk phase (player.ts, legs swing with sin(phase)) passed a multiple of pi: one foot touches down.
export const stepCrossed = (prev: number, phase: number): boolean => Math.floor(phase / Math.PI) > Math.floor(prev / Math.PI);

// 1 up to `near` metres, falling linearly to 0 at `far`.
export const distanceGain = (d: number, near: number, far: number): number => Math.min(1, Math.max(0, (far - d) / (far - near)));

// Ground under the feet from the terrain paint (terrainMap.ts): paved roads and plaza, bare dirt patches, meadow.
export const surface = (grass: number, paved: number): 'grass' | 'dirt' => (paved > 0.5 || grass < 0.5 ? 'dirt' : 'grass');

// Loudness of the rustling leaves: the nearest tree counts.
export function leavesLevel(x: number, z: number, trees: { x: number; z: number }[], near: number, far: number): number {
  let best = 0;
  for (const t of trees) best = Math.max(best, distanceGain(Math.hypot(t.x - x, t.z - z), near, far));
  return best;
}

// Loudness of the ambience loops. Silent on the start screen and in the pause menu (user 06.12.: only the music
// there). wind = folio's wind strength 0.1..1, leaves = leavesLevel of the nearest tree. Wind off for now (user 06.12.:
// "irgendwas rauscht ständig … setz Wind mal auf 0"; before: 0.075 + 0.175 × wind). Levels TESTWERT.
const WIND_LEVEL = 0;
export function ambience(o: { started: boolean; paused: boolean; wind: number; leaves: number }): { wind: number; leaves: number } {
  if (!o.started || o.paused) return { wind: 0, leaves: 0 };
  return { wind: WIND_LEVEL * o.wind, leaves: o.leaves * (0.25 + 0.45 * o.wind) };
}
