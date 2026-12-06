// Sound effects and ambience, first test (user 06.12.: the eleven sounds of SOUNDS.md "Für einen ersten Test
// reicht"). Files: public/audio/sfx, made by tools/audio/convert_sfx.py from the ComfyUI output (variants level
// matched, loops with a crossfaded seam). Web Audio: one buffer per file, a random variant (never the last one) with a
// slightly random pitch; wind and leaves loop sample-exact. The context opens on the splash click (browser rule).
import { pickVariant } from './sfxLogic';

type Shot = 'pick_hit' | 'rock_crack' | 'stone_to_pile' | 'stone_pickup' | 'stone_place' | 'milestone' | 'step_grass' | 'step_dirt' | 'buy_coins';
type Loop = 'wind_soft' | 'leaves_rustle';

// variants per sound (files <name>_01 …) and mix level, TESTWERT each
const SHOTS: Record<Shot, { variants: number; gain: number }> = {
  pick_hit: { variants: 5, gain: 0.7 },
  rock_crack: { variants: 3, gain: 0.8 },
  stone_to_pile: { variants: 4, gain: 0.5 },
  stone_pickup: { variants: 3, gain: 0.6 },
  stone_place: { variants: 4, gain: 0.7 },
  milestone: { variants: 1, gain: 0.6 },
  step_grass: { variants: 6, gain: 0.25 },
  step_dirt: { variants: 6, gain: 0.25 },
  buy_coins: { variants: 2, gain: 0.6 },
};
// Loop length in seconds as convert_sfx.py printed it; the mp3 starts with the encoder delay (ffprobe start_time).
const LOOPS: Record<Loop, number> = { wind_soft: 24.5, leaves_rustle: 24.494563 };
const LOOP_DELAY = 0.023021;
const PITCH = 0.06; // ± share of random pitch per shot, TESTWERT

export class Sfx {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private last = new Map<Shot, number>();
  private loops = new Map<Loop, GainNode>();
  private volume = 1;
  private muted = false;
  private log: string[] = []; // test hook: the last sounds started

  // splash click: open the context and load all files
  unlock(): void {
    if (this.ctx) return;
    this.ctx = new AudioContext();
    this.out = this.ctx.createGain();
    this.out.connect(this.ctx.destination);
    this.applyVolume();
    const names = [
      ...Object.entries(SHOTS).flatMap(([n, s]) => (s.variants > 1 ? Array.from({ length: s.variants }, (_, i) => `${n}_${String(i + 1).padStart(2, '0')}`) : [n])),
      ...Object.keys(LOOPS),
    ];
    for (const n of names) {
      fetch(`${import.meta.env.BASE_URL}audio/sfx/${n}.mp3`)
        .then((r) => r.arrayBuffer())
        .then((b) => this.ctx!.decodeAudioData(b))
        .then((buf) => {
          this.buffers.set(n, buf);
          if (n in LOOPS) this.startLoop(n as Loop, buf);
        })
        .catch(() => {});
    }
  }

  // 0..1 each, from the settings
  setVolume(master: number, sfx: number): void {
    this.volume = master * sfx;
    this.applyVolume();
  }

  setMuted(m: boolean): void {
    if (m === this.muted) return;
    this.muted = m;
    this.applyVolume();
  }

  private applyVolume(): void {
    if (this.out) this.out.gain.value = this.muted ? 0 : this.volume;
  }

  // a one shot; `level` scales it (distance, 0 = silent)
  play(name: Shot, level = 1): void {
    if (!this.ctx || !this.out || level <= 0.001 || this.muted) return;
    const s = SHOTS[name];
    const v = pickVariant(s.variants, this.last.get(name) ?? -1);
    this.last.set(name, v);
    const buf = this.buffers.get(s.variants > 1 ? `${name}_${String(v + 1).padStart(2, '0')}` : name);
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = 1 + (Math.random() * 2 - 1) * PITCH;
    const g = this.ctx.createGain();
    g.gain.value = s.gain * level;
    src.connect(g).connect(this.out);
    src.start();
    this.log.push(name);
    if (this.log.length > 100) this.log.shift();
  }

  private startLoop(name: Loop, buf: AudioBuffer): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    // decoders that keep the encoder delay give a longer buffer: loop over the sound only
    const delay = buf.duration > LOOPS[name] + 0.01 ? LOOP_DELAY : 0;
    src.loopStart = delay;
    src.loopEnd = delay + LOOPS[name];
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(g).connect(this.out!);
    src.start(0, delay);
    this.loops.set(name, g);
  }

  // every frame: loudness of wind and leaves (0..1), smoothed so changes never click
  ambience(wind: number, leaves: number): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.loops.get('wind_soft')?.gain.setTargetAtTime(wind, t, 0.5);
    this.loops.get('leaves_rustle')?.gain.setTargetAtTime(leaves, t, 0.5);
  }

  // test hook
  get state(): { ready: number; loops: Record<string, number>; volume: number; log: string[]; ctx: string } {
    const loops: Record<string, number> = {};
    for (const [k, g] of this.loops) loops[k] = g.gain.value;
    return { ready: this.buffers.size, loops, volume: this.out?.gain.value ?? 0, log: [...this.log], ctx: this.ctx?.state ?? 'none' };
  }
}
