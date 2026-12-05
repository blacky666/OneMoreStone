// Music (user 05.12.): the start menu plays the title song; starting the game fades it out and the 15 background tracks
// play in order (playlist.ts), the bar next to the mute button shows "1 / 15 – name" with back / play-pause / next.
// Opening the menu in the game (pause, main menu) fades the current track out and pauses it, the menu loop
// (public/audio/menu.mp3, 64 s, seamless) plays quietly; back in the game the track resumes where it stopped.
// Browsers block audio until the player interacts with the page, so a blocked start is retried on the first click or
// key press. Mute and the last track are remembered in localStorage.
import { BGM, trackLabel, wrapTrack } from './playlist';

const MUTE_KEY = 'onemorestone-muted';
const TRACK_KEY = 'onemorestone-track';
const FADE_OUT = 3; // seconds, TESTWERT
const VOLUME = 0.6; // TESTWERT
const MENU_FADE = 1; // seconds the track fades out when the menu opens, TESTWERT
const RESUME_FADE = 2.5; // seconds the track fades back in and the loop out on "Weiter" (user 05.12.: was too hard), TESTWERT
const LOOP_VOLUME = 0.4; // menu loop "leise im Hintergrund" (user 05.12.): share of the music volume, TESTWERT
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

type Mode = 'title' | 'game' | 'menu';

export class TitleMusic {
  private title = new Audio(`${import.meta.env.BASE_URL}audio/title.mp3`);
  private bgm = new Audio();
  private ctx: AudioContext | null = null;
  private loopGain: GainNode | null = null;
  private loopSource: AudioBufferSourceNode | null = null;
  private loopBuffer: Promise<AudioBuffer | null> | null = null;
  private current: Mode = 'title';
  private started = false; // the page was clicked (splash)
  private volume = VOLUME;
  private titleFade = 1;
  private bgmFade = 1;
  private loopFade = 1;
  private fadeToken = 0; // a new fade or mode change cancels the running fade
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

  get mode(): Mode {
    return this.current;
  }

  // the music of the current mode is audible
  get playing(): boolean {
    if (this.current === 'title') return !this.title.paused;
    if (this.current === 'game') return !this.bgm.paused;
    return !!this.loopSource && this.ctx?.state === 'running';
  }

  // First page interaction (splash click): the title song starts; the audio context for the menu loop is opened now,
  // inside the click, because the menu later opens on Esc where the browser gives no click.
  play(): void {
    this.started = true;
    this.ctx ??= new AudioContext();
    void this.ctx.resume().catch(() => {});
    this.loadLoop();
    this.tryPlay();
  }

  // 0..1 each, from the settings
  setVolume(master: number, music: number): void {
    this.volume = VOLUME * master * music;
    this.applyVolume();
  }

  // Into the game: from the start menu the title song fades out, from the menu the loop stops and the track resumes.
  toGame(): void {
    if (this.current === 'game') return;
    const from = this.current;
    this.current = 'game';
    if (from === 'menu') {
      // the track fades back in where it stopped while the loop fades out
      this.bgmFade = 0;
      this.applyVolume();
      this.tryPlay();
      this.fade(RESUME_FADE, (k) => {
        this.bgmFade = 1 - k;
        this.loopFade = k;
      }, () => {
        this.stopLoop();
        this.loopFade = 1;
      });
      this.render();
      return;
    }
    this.stopLoop();
    this.bgmFade = 1;
    if (from === 'title' && this.started && !this.muted && !this.title.paused) {
      this.fade(FADE_OUT, (k) => (this.titleFade = k), () => {
        this.title.pause();
        this.titleFade = 1;
        this.tryPlay();
      });
    } else {
      this.fadeToken++;
      this.title.pause();
      this.tryPlay();
    }
    this.applyVolume();
    this.render();
  }

  // Menu opened in the game: the track fades out and pauses, the loop plays quietly.
  toMenu(): void {
    if (this.current !== 'game') return;
    this.current = 'menu';
    this.fadeToken++;
    this.loopFade = 1;
    this.title.pause();
    this.titleFade = 1;
    const level = this.bgmFade; // from where a running fade-in got to
    this.fade(MENU_FADE, (k) => (this.bgmFade = level * k), () => {
      this.bgm.pause();
      this.bgmFade = 1;
    });
    this.tryPlay();
    this.render();
  }

  private fade(seconds: number, set: (k: number) => void, done: () => void): void {
    const token = ++this.fadeToken;
    const t0 = performance.now();
    const step = (): void => {
      if (token !== this.fadeToken) return;
      const k = Math.min(1, (performance.now() - t0) / 1000 / seconds);
      set(1 - k);
      this.applyVolume();
      if (k < 1) requestAnimationFrame(step);
      else {
        done();
        this.applyVolume();
      }
    };
    requestAnimationFrame(step);
  }

  private applyVolume(): void {
    this.bgm.volume = this.volume * this.bgmFade;
    this.title.volume = this.volume * this.titleFade;
    if (this.loopGain) this.loopGain.gain.value = this.volume * LOOP_VOLUME * this.loopFade;
  }

  private stopLoop(): void {
    this.loopSource?.stop();
    this.loopSource = null;
  }

  private tryPlay(): void {
    if (this.muted || !this.started) return;
    if (this.current === 'title') {
      if (this.title.paused) this.title.play().catch(() => {});
    } else if (this.current === 'game') {
      if (this.paused) return;
      if (!this.bgm.src) this.load();
      if (this.bgm.paused) this.bgm.play().catch(() => {});
    } else void this.startLoop();
  }

  private loadLoop(): void {
    this.loopBuffer ??= fetch(`${import.meta.env.BASE_URL}audio/menu.mp3`)
      .then((r) => r.arrayBuffer())
      .then((b) => this.ctx!.decodeAudioData(b))
      .catch(() => null);
  }

  private async startLoop(): Promise<void> {
    if (this.loopSource) return;
    this.ctx ??= new AudioContext();
    if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => {});
    this.loadLoop();
    const buffer = await this.loopBuffer;
    if (!buffer || this.loopSource || this.current !== 'menu' || this.muted) return;
    if (!this.loopGain) {
      this.loopGain = this.ctx.createGain();
      this.loopGain.connect(this.ctx.destination);
    }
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
    if (this.current === 'game') this.tryPlay();
  }

  // test hook: jump to `left` seconds before the end of the current background track
  seekToEnd(left: number): void {
    if (this.bgm.duration) this.bgm.currentTime = Math.max(0, this.bgm.duration - left);
  }

  // test hook: current volumes of the background track and the menu loop
  get levels(): { track: number; loop: number } {
    return { track: this.bgm.volume, loop: this.loopGain?.gain.value ?? 0 };
  }

  // test hook: playback position of the background track
  get position(): number {
    return this.bgm.currentTime;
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
      this.title.pause();
      this.stopLoop();
      this.bgm.pause();
    } else this.tryPlay();
    this.render();
  }

  private render(): void {
    this.ui.mute.classList.toggle('muted', this.muted);
    this.ui.mute.title = this.muted ? 'Ton an' : 'Ton aus';
    this.ui.bar.classList.toggle('show', this.current === 'game');
    this.ui.label.textContent = trackLabel(this.track);
    this.ui.bar.classList.toggle('paused', this.paused);
    this.ui.play.title = this.paused ? 'Weiter' : 'Pause';
  }
}
