import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, cycle, loadSettings, saveSettings, type Settings } from './settings';

const memory = (): Storage => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) } as Storage;
};

describe('settings', () => {
  it('starts with the defaults when nothing is saved', () => {
    expect(loadSettings(memory())).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps saved values and clamps hand-edited ones into range', () => {
    const s = memory();
    saveSettings({ ...DEFAULT_SETTINGS, volumeMusic: 0.4, mouseSensitivity: 2 }, s);
    expect(loadSettings(s).volumeMusic).toBeCloseTo(0.4);
    expect(loadSettings(s).mouseSensitivity).toBeCloseTo(2);
    s.setItem('onemorestone-settings', JSON.stringify({ volumeMaster: 7, mouseSensitivity: 0, renderScale: 0.3, menuMusic: 'x' }));
    const l: Settings = loadSettings(s);
    expect(l.volumeMaster).toBe(1);
    expect(l.mouseSensitivity).toBeCloseTo(0.1);
    expect(l.renderScale).toBe(DEFAULT_SETTINGS.renderScale); // not one of the choices
    expect(l.menuMusic).toBe(DEFAULT_SETTINGS.menuMusic);
  });

  it('ignores a broken save', () => {
    const s = memory();
    s.setItem('onemorestone-settings', '{nope');
    expect(loadSettings(s)).toEqual(DEFAULT_SETTINGS);
  });

  it('steps through choices and wraps', () => {
    expect(cycle([0.5, 0.75, 1], 1, 1)).toBe(0.5);
    expect(cycle([0.5, 0.75, 1], 0.5, -1)).toBe(1);
    expect(cycle(['a', 'b'], 'zz', 1)).toBe('a');
  });
});
