// Music. Main menu: the menu loop (public/audio/menu.mp3, 64 s, seamless; user 05.12.) or the title song, as chosen in
// the settings. In the game: the 15 background tracks play in order (playlist.ts), the bar next to the mute button
// shows "1 / 15 – name" with back / play-pause / next. Going back to the main menu pauses the background track.
// Browsers block audio until the player interacts with the page, so a blocked start is retried on the first click or
// key press. Mute and the last track are remembered in localStorage.
import { BGM, trackLabel, wrapTrack } from './playlist';
import type { MenuMusic } from '../game/settings';

const MUTE_KEY = 'onemorestone-muted';
const TRACK_KEY = 'onemorestone-track';
const FADE_OUT = 3; // seconds, TESTWERT
const VOLUME = 0.6; // TESTWERT
// The menu loop's mp3 starts with the encoder delay (ffprobe start_time 0.023021 s); the music itself is 64.000 s.
// Web Audio loops a decoded buffer sample-exact, an <audio loop> leaves a gap.
const LOOP_DELAY = 0.023021;
const LOOP_LENGTH = 64;

export interface MusicUi {
  mute: HTMLElement;
  bar: HTMLElement; // track bar, shown in the game
  label: HTMLElement;
  prev: HTMLElement;
  play: HTMLElement;
  next: HTMLElement;
}

type Mode = 'menu' | 'game';

export class TitleMusic {
  private title = new Audio(`${import.meta.env.BASE_URL}audio/title.mp3`);
  private bgm = new Audio();
  private ctx: AudioContext | null = null;
  private loopGain: GainNode | null = null;
  private loopSource: AudioBufferSourceNode | null = null;
  private loopBuffer: Promise<AudioBuffer | null> | null = null;
  private mode: Mode = 'menu';
  private started = false; // the page was clicked (splash)
  private volume = VOLUME;
  private fade = 1; // fade-out factor of the menu music
  menuMusic: MenuMusic = 'menu';
  track = wrapTrack(Number(localStorage.getItem(TRACK_KEY)) || 0);
  muted = localStorage.getItem(MUTE_KEY) === '1';
  paused = false; // background track paused with the play/pause button

  constructor(private ui: MusicUi) {
    this.title.loop = true;
    this.title.preload = 'auto';
    this.bgm.preload = 'none';
    this.bgm.addEventListener('ended', () => this.skip(1));
    const button = (el: HTMLElement, fn: () => void): void => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        fn();
      });
      for (const type of ['pointerdown', 'mousedown'] as const) el.addEventListener(type, (e) => e.stopPropagation());
    };
    button(ui.mute, () => this.setMuted(!this.muted));
    button(ui.prev, () => this.skip(-1));
    button(ui.play, () => this.setPaused(!this.paused));
    button(ui.next, () => this.skip(1));
    const retry = (): void => {
      if (this.started) this.tryPlay();
      removeEventListener('pointerdown', retry, true);
      removeEventListener('keydown', retry, true);
    };
    addEventListener('pointerdown', retry, true);
    addEventListener('keydown', retry, true);
    this.applyVolume();
    this.render();
  }

  // the menu music (main menu) or the current background track (game) is audible
  get playing(): boolean {
    if (this.mode === 'game') return !this.bgm.paused;
    return this.menuMusic === 'title' ? !this.title.paused : !!this.loopSource && this.ctx?.state === 'running';
  }

  // First page interaction (splash click): the menu music starts.
  play(): void {
    this.started = true;
    this.tryPlay();
  }

  // 0..1 each, from the settings
  setVolume(master: number, music: number): void {
    this.volume = VOLUME * master * music;
    this.applyVolume();
  }

  setMenuMusic(m: MenuMusic): void {
    if (m === this.menuMusic) return;
    this.stopMenuMusic();
    this.menuMusic = m;
    this.tryPlay();
  }

  // Game started or continued: fade the menu music out, then the background track plays.
  toGame(): void {
    if (this.mode === 'game') return;
    this.mode = 'game';
    const t0 = performance.now();
    const step = (): void => {
      if (this.mode !== 'game') return;
      const k = Math.min(1, (performance.now() - t0) / 1000 / FADE_OUT);
      this.fade = 1 - k;
      this.applyVolume();
      if (k < 1) requestAnimationFrame(step);
      else {
        this.stopMenuMusic();
        this.fade = 1;
        this.render();
        this.tryPlay();
      }
    };
    if (!this.started || this.muted) this.fade = 0;
    requestAnimationFrame(step);
  }

  // Back to the main menu: the background track pauses, the menu music plays.
  toMenu(): void {
    if (this.mode === 'menu') return;
    this.mode = 'menu';
    this.bgm.pause();
    this.fade = 1;
    this.applyVolume();
    this.render();
    this.tryPlay();
  }

  private applyVolume(): void {
    this.bgm.volume = this.volume;
    this.title.volume = this.volume * this.fade;
    if (this.loopGain) this.loopGain.gain.value = this.volume * this.fade;
  }

  private stopMenuMusic(): void {
    this.title.pause();
    this.loopSource?.stop();
    this.loopSource = null;
  }

  private tryPlay(): void {
    if (this.muted || !this.started) return;
    if (this.mode === 'game') {
      if (this.paused) return;
      if (!this.bgm.src) this.load();
      if (this.bgm.paused) this.bgm.play().catch(() => {});
      return;
    }
    if (this.menuMusic === 'title') {
      if (this.title.paused) this.title.play().catch(() => {});
      return;
    }
    void this.startLoop();
  }

  private async startLoop(): Promise<void> {
    if (this.loopSource) return;
    this.ctx ??= new AudioContext();
    if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => {});
    this.loopBuffer ??= fetch(`${import.meta.env.BASE_URL}audio/menu.mp3`)
      .then((r) => r.arrayBuffer())
      .then((b) => this.ctx!.decodeAudioData(b))
      .catch(() => null);
    const buffer = await this.loopBuffer;
    if (!buffer || this.loopSource || this.mode !== 'menu' || this.menuMusic !== 'menu' || this.muted) return;
    this.loopGain ??= this.ctx.createGain();
    this.loopGain.connect(this.ctx.destination);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    // decoders that keep the encoder delay give a longer buffer: loop over the music only
    const delay = buffer.duration > LOOP_LENGTH + 0.01 ? LOOP_DELAY : 0;
    src.loopStart = delay;
    src.loopEnd = delay + LOOP_LENGTH;
    src.connect(this.loopGain);
    src.start(0, delay);
    this.loopSource = src;
    this.applyVolume();
  }

  private load(): void {
    this.bgm.src = `${import.meta.env.BASE_URL}${BGM[this.track].file}`;
  }

  // back (-1) / next (+1); plays the new track right away unless muted or paused
  skip(step: number): void {
    this.track = wrapTrack(this.track + step);
    localStorage.setItem(TRACK_KEY, String(this.track));
    this.load();
    this.render();
    if (this.mode === 'game') this.tryPlay();
  }

  // test hook: jump to `left` seconds before the end of the current background track
  seekToEnd(left: number): void {
    if (this.bgm.duration) this.bgm.currentTime = Math.max(0, this.bgm.duration - left);
  }

  setPaused(p: boolean): void {
    this.paused = p;
    if (p) this.bgm.pause();
    else this.tryPlay();
    this.render();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    localStorage.setItem(MUTE_KEY, m ? '1' : '0');
    if (m) {
      this.stopMenuMusic();
      this.bgm.pause();
    } else this.tryPlay();
    this.render();
  }

  private render(): void {
    this.ui.mute.classList.toggle('muted', this.muted);
    this.ui.mute.title = this.muted ? 'Ton an' : 'Ton aus';
    this.ui.bar.classList.toggle('show', this.mode === 'game');
    this.ui.label.textContent = trackLabel(this.track);
    this.ui.bar.classList.toggle('paused', this.paused);
    this.ui.play.title = this.paused ? 'Weiter' : 'Pause';
  }
}
