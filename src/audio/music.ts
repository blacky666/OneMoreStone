// Title music: loops on the start screen, fades out when the game starts. Browsers block audio until the player
// interacts with the page, so a blocked start is retried on the first click or key press. The mute button
// (bottom right) is remembered in localStorage.
const MUTE_KEY = 'onemorestone-muted';
const FADE_OUT = 3; // seconds, TESTWERT

export class TitleMusic {
  private audio = new Audio(`${import.meta.env.BASE_URL}audio/title.mp3`);
  private wanted = true; // false once the game has started
  muted = localStorage.getItem(MUTE_KEY) === '1';

  constructor(private button: HTMLElement) {
    this.audio.loop = true;
    this.audio.preload = 'auto';
    this.audio.volume = 0.6; // TESTWERT
    this.button.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setMuted(!this.muted);
    });
    for (const type of ['pointerdown', 'mousedown'] as const) this.button.addEventListener(type, (e) => e.stopPropagation());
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

  get playing(): boolean {
    return !this.audio.paused;
  }

  play(): void {
    this.tryPlay();
  }

  private tryPlay(): void {
    if (!this.wanted || this.muted || !this.audio.paused) return;
    this.audio.play().catch(() => {
      /* blocked until the first interaction */
    });
  }

  setMuted(m: boolean): void {
    this.muted = m;
    localStorage.setItem(MUTE_KEY, m ? '1' : '0');
    if (m) this.audio.pause();
    else this.tryPlay();
    this.render();
  }

  // Game started: fade out and stop.
  stop(): void {
    this.wanted = false;
    if (this.audio.paused) return;
    const v0 = this.audio.volume;
    const t0 = performance.now();
    const step = (): void => {
      const k = Math.min(1, (performance.now() - t0) / 1000 / FADE_OUT);
      this.audio.volume = v0 * (1 - k);
      if (k < 1) requestAnimationFrame(step);
      else this.audio.pause();
    };
    requestAnimationFrame(step);
  }

  private render(): void {
    this.button.classList.toggle('muted', this.muted);
    this.button.title = this.muted ? 'Ton an' : 'Ton aus';
  }
}
