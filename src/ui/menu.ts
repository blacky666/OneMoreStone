// Main menu, pause menu and settings window, after the Unreal version (SOMSMainMenu, SOMSPauseMenu,
// SOMSSettingsPanel): pages in a column at the left over the running scene, the pause menu over a veil, one settings
// window with the tabs Grafik / Audio / Steuerung. In the browser changes apply at once and are saved (no "Übernehmen").
import { DEFAULT_SETTINGS, RENDER_SCALES, SENSITIVITY, cycle, saveSettings, type Settings } from '../game/settings';

const byId = (id: string): HTMLElement => document.getElementById(id)!;

export type MenuPage = 'menuMain' | 'menuNewPage' | 'menuHostPage' | 'menuJoinPage';

export function showMenuPage(page: MenuPage): void {
  for (const el of document.querySelectorAll('.menu-page')) el.classList.toggle('open', el.id === page);
}

export const currentMenuPage = (): string => document.querySelector('.menu-page.open')?.id ?? 'menuMain';

type Tab = 'graphics' | 'audio' | 'controls';

// Fixed keys of the strafe control (the Unreal version could rebind; here they are shown only).
const KEYS: [string, string][] = [
  ['Laufen', 'W A S D'],
  ['Figur und Ansicht drehen', 'Maus'],
  ['Nur die Ansicht drehen', 'Mittlere Maustaste ziehen'],
  ['Zoomen', 'Mausrad'],
  ['Abbauen, Stein setzen', 'Linksklick'],
  ['Aufheben, Bauhütte, Laterne', 'E'],
  ['Maus frei für die Symbole', 'Alt halten'],
  ['Pause', 'Esc'],
];

export class SettingsWindow {
  private el = byId('settings');
  private body = byId('settingsBody');
  private tab: Tab = 'graphics';
  onClose: (() => void) | null = null;

  constructor(private settings: Settings, private apply: (s: Settings) => void) {
    for (const b of byId('settingsTabs').querySelectorAll('button')) {
      b.addEventListener('click', () => this.show((b as HTMLElement).dataset.tab as Tab));
    }
    byId('settingsBack').addEventListener('click', () => this.close());
    byId('settingsDefaults').addEventListener('click', () => this.defaults());
    // keep clicks, drags and wheel inside the window away from the game camera
    for (const t of ['pointerdown', 'mousedown', 'wheel'] as const) this.el.addEventListener(t, (e) => e.stopPropagation());
  }

  get isOpen(): boolean {
    return this.el.classList.contains('open');
  }

  open(): void {
    this.el.classList.add('open');
    this.show('graphics');
  }

  close(): void {
    if (!this.isOpen) return;
    this.el.classList.remove('open');
    this.onClose?.();
  }

  private change(patch: Partial<Settings>): void {
    Object.assign(this.settings, patch);
    saveSettings(this.settings);
    this.apply(this.settings);
    this.render();
  }

  // "Standard": the defaults of the open tab
  private defaults(): void {
    const d = DEFAULT_SETTINGS;
    if (this.tab === 'graphics') this.change({ renderScale: d.renderScale, showFps: d.showFps, finishFlight: d.finishFlight });
    else if (this.tab === 'audio') this.change({ volumeMaster: d.volumeMaster, volumeMusic: d.volumeMusic, volumeSfx: d.volumeSfx });
    else this.change({ mouseSensitivity: d.mouseSensitivity });
  }

  private show(tab: Tab): void {
    this.tab = tab;
    for (const b of byId('settingsTabs').querySelectorAll('button')) b.classList.toggle('active', (b as HTMLElement).dataset.tab === tab);
    this.render();
  }

  private render(): void {
    const s = this.settings;
    this.body.replaceChildren();
    const section = (text: string): void => {
      const h = document.createElement('div');
      h.className = 'set-section';
      h.textContent = text;
      this.body.append(h);
    };
    const row = (label: string, control: HTMLElement): void => {
      const r = document.createElement('div');
      r.className = 'set-row';
      const l = document.createElement('span');
      l.textContent = label;
      r.append(l, control);
      this.body.append(r);
    };
    const stepper = (text: string, step: (dir: 1 | -1) => void): HTMLElement => {
      const w = document.createElement('div');
      w.className = 'stepper';
      const prev = document.createElement('button');
      prev.textContent = '‹';
      prev.addEventListener('click', () => step(-1));
      const v = document.createElement('span');
      v.textContent = text;
      const next = document.createElement('button');
      next.textContent = '›';
      next.addEventListener('click', () => step(1));
      w.append(prev, v, next);
      return w;
    };
    const slider = (value: number, min: number, max: number, stepSize: number, label: (v: number) => string, set: (v: number) => void): HTMLElement => {
      const w = document.createElement('div');
      w.className = 'slider';
      const input = document.createElement('input');
      Object.assign(input, { type: 'range', min: String(min), max: String(max), step: String(stepSize), value: String(value) });
      const out = document.createElement('span');
      out.textContent = label(value);
      input.addEventListener('input', () => (out.textContent = label(Number(input.value))));
      input.addEventListener('change', () => set(Number(input.value)));
      w.append(input, out);
      return w;
    };
    const pct = (v: number): string => `${Math.round(v * 100)} %`;

    if (this.tab === 'graphics') {
      section('Anzeige');
      row('Renderauflösung', stepper(s.renderScale >= 1 ? '100 % (nativ)' : pct(s.renderScale), (d) => this.change({ renderScale: cycle(RENDER_SCALES, s.renderScale, d) })));
      section('Bild');
      row('FPS anzeigen', stepper(s.showFps ? 'An' : 'Aus', () => this.change({ showFps: !s.showFps })));
      row('Abschlussfahrt', stepper(s.finishFlight ? 'An' : 'Aus', () => this.change({ finishFlight: !s.finishFlight })));
    } else if (this.tab === 'audio') {
      section('Lautstärke');
      row('Gesamt', slider(s.volumeMaster, 0, 1, 0.05, pct, (v) => this.change({ volumeMaster: v })));
      row('Musik', slider(s.volumeMusic, 0, 1, 0.05, pct, (v) => this.change({ volumeMusic: v })));
      row('Geräusche', slider(s.volumeSfx, 0, 1, 0.05, pct, (v) => this.change({ volumeSfx: v })));
    } else {
      section('Maus');
      row('Mausempfindlichkeit', slider(s.mouseSensitivity, SENSITIVITY.min, SENSITIVITY.max, 0.1, (v) => `${v.toFixed(1)}×`, (v) => this.change({ mouseSensitivity: v })));
      section('Tastenbelegung');
      for (const [what, key] of KEYS) {
        const k = document.createElement('kbd');
        k.className = 'key';
        k.textContent = key;
        row(what, k);
      }
    }
  }
}
