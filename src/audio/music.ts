// Music. Start screen: the title song loops. In the game: the 15 background tracks play in order (playlist.ts), the
// bar next to the mute button shows "1 / 15 – name" with back / play-pause / next. Browsers block audio until the player
// interacts with the page, so a blocked start is retried on the first click or key press. Mute and the last track are
// remembered in localStorage.
import { BGM, trackLabel, wrapTrack } from './playlist';

const MUTE_KEY = 'onemorestone-muted';
const TRACK_KEY = 'onemorestone-track';
const FADE_OUT = 3; // seconds, TESTWERT
const VOLUME = 0.6; // TESTWERT

export interface MusicUi {
  mute: HTMLElement;
  bar: HTMLElement; // track bar, shown in the game
  label: HTMLElement;
  prev: HTMLElement;
  play: HTMLElement;
  next: HTMLElement;
}

export class TitleMusic {
  private audio = new Audio(`${import.meta.env.BASE_URL}audio/title.mp3`);
  private bgm = new Audio();
  private inGame = false;
  private wanted = true; // title wanted until the game starts
  track = wrapTrack(Number(localStorage.getItem(TRACK_KEY)) || 0);
  muted = localStorage.getItem(MUTE_KEY) === '1';
  paused = false; // background track paused with the play/pause button

  constructor(private ui: MusicUi) {
    this.audio.loop = true;
    this.audio.preload = 'auto';
    this.audio.volume = VOLUME;
    this.bgm.volume = VOLUME;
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
      this.tryPlay();
      removeEventListener('pointerdown', retry, true);
      removeEventListener('keydown', retry, true);
    };
    addEventListener('pointerdown', retry, true);
    addEventListener('keydown', retry, true);
    this.render();
    this.tryPlay();
  }

  // the title song (start screen) or the current background track (game)
  get playing(): boolean {
    return this.inGame ? !this.bgm.paused : !this.audio.paused;
  }

  play(): void {
    this.tryPlay();
  }

  private get current(): HTMLAudioElement {
    return this.inGame ? this.bgm : this.audio;
  }

  private tryPlay(): void {
    if (this.muted || (!this.inGame && !this.wanted) || (this.inGame && this.paused)) return;
    if (this.inGame && !this.bgm.src) this.load();
    const a = this.current;
    if (!a.paused) return;
    a.play().catch(() => {
      /* blocked until the first interaction */
    });
  }

  private load(): void {
    this.bgm.src = `${import.meta.env.BASE_URL}${BGM[this.track].file}`;
  }

  // back (-1) / next (+1); plays the new track right away unless muted
  skip(step: number): void {
    this.track = wrapTrack(this.track + step);
    localStorage.setItem(TRACK_KEY, String(this.track));
    this.load();
    this.render();
    if (this.inGame) this.tryPlay();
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
      this.audio.pause();
      this.bgm.pause();
    } else this.tryPlay();
    this.render();
  }

  // Game started: fade the title song out, then the background tracks start.
  stop(): void {
    this.wanted = false;
    const begin = (): void => {
      this.audio.pause();
      this.inGame = true;
      this.render();
      this.tryPlay();
    };
    if (this.audio.paused) return begin();
    const v0 = this.audio.volume;
    const t0 = performance.now();
    const step = (): void => {
      const k = Math.min(1, (performance.now() - t0) / 1000 / FADE_OUT);
      this.audio.volume = v0 * (1 - k);
      if (k < 1) requestAnimationFrame(step);
      else begin();
    };
    requestAnimationFrame(step);
  }

  private render(): void {
    this.ui.mute.classList.toggle('muted', this.muted);
    this.ui.mute.title = this.muted ? 'Ton an' : 'Ton aus';
    this.ui.bar.classList.toggle('show', this.inGame);
    this.ui.label.textContent = trackLabel(this.track);
    this.ui.bar.classList.toggle('paused', this.paused);
    this.ui.play.title = this.paused ? 'Weiter' : 'Pause';
  }
}
