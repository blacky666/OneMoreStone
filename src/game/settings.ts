// Player settings (the "Einstellungen" of main and pause menu), after the Unreal version's UOMSUserSettings: only the
// values that do something in the browser version. Stored in localStorage; hand-edited values are clamped.
export type MenuMusic = 'menu' | 'title';

export interface Settings {
  // Grafik
  renderScale: number; // render resolution, share of the screen's pixel ratio
  showFps: boolean;
  // Audio (0..1)
  volumeMaster: number;
  volumeMusic: number;
  menuMusic: MenuMusic; // what plays in the main menu (user 05.12.: the menu loop is new, maybe the title song stays)
  // Steuerung
  mouseSensitivity: number; // factor on the strafe turning (STRAFE.sensitivity)
}

export const RENDER_SCALES = [0.5, 0.75, 1];
export const MENU_MUSIC: MenuMusic[] = ['menu', 'title'];
export const SENSITIVITY = { min: 0.1, max: 4 }; // Unreal: MinSensitivity / MaxSensitivity

export const DEFAULT_SETTINGS: Settings = {
  renderScale: 1,
  showFps: true, // the browser version always showed it so far
  volumeMaster: 1,
  volumeMusic: 1,
  menuMusic: 'menu',
  mouseSensitivity: 1,
};

const KEY = 'onemorestone-settings';
const clamp = (v: unknown, lo: number, hi: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;

export function loadSettings(storage: Pick<Storage, 'getItem'> = localStorage): Settings {
  let raw: Partial<Record<keyof Settings, unknown>> = {};
  try {
    raw = JSON.parse(storage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    raw = {};
  }
  const d = DEFAULT_SETTINGS;
  return {
    renderScale: RENDER_SCALES.includes(raw.renderScale as number) ? (raw.renderScale as number) : d.renderScale,
    showFps: typeof raw.showFps === 'boolean' ? raw.showFps : d.showFps,
    volumeMaster: clamp(raw.volumeMaster, 0, 1, d.volumeMaster),
    volumeMusic: clamp(raw.volumeMusic, 0, 1, d.volumeMusic),
    menuMusic: MENU_MUSIC.includes(raw.menuMusic as MenuMusic) ? (raw.menuMusic as MenuMusic) : d.menuMusic,
    mouseSensitivity: clamp(raw.mouseSensitivity, SENSITIVITY.min, SENSITIVITY.max, d.mouseSensitivity),
  };
}

export function saveSettings(s: Settings, storage: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    storage.setItem(KEY, JSON.stringify(s));
  } catch {
    // private mode: settings last for this visit only
  }
}

// The next choice after `current` (wraps; an unknown value goes to the first), direction -1 goes back.
export function cycle<T>(choices: T[], current: T, direction: 1 | -1): T {
  const i = choices.indexOf(current);
  if (i < 0) return choices[0];
  return choices[(i + direction + choices.length) % choices.length];
}
