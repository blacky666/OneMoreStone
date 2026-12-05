// Steinbrecher-Geselle (port of AOMSQuarryHelper): once bought he stands at the rock and mines one stone every
// `helper` seconds (12 / 9 / 6 s, skill Antreiber × 0.8, TESTWERTE in progress.ts) onto the heap. At a full heap he
// waits and the stone comes as soon as there is room again.

// He swings the pick in a steady rhythm: one strike (same speed as the player's, ~0.53 s), then a short rest.
export const HELPER_SWING_PERIOD = 1.2; // s per strike incl. rest, TESTWERT
const STRIKE_TIME = 1 / 1.9; // s, the player's strike (Player.update: swing -= dt * 1.9)

export class HelperClock {
  private timer = 0;

  // Advance by dt; returns how many stones are finished now (never more than `room`).
  update(dt: number, interval: number, room: number): number {
    if (interval <= 0) {
      this.timer = 0;
      return 0;
    }
    this.timer += dt;
    let n = 0;
    while (this.timer >= interval && n < room) {
      this.timer -= interval;
      n++;
    }
    if (this.timer > interval) this.timer = interval; // waiting at a full heap: one stone ready, no backlog
    return n;
  }
}

// Strike progress 0..1 at `time`, -1 while resting between strikes.
export function helperStrikeT(time: number, period: number): number {
  const local = ((time % period) + period) % period;
  return local < STRIKE_TIME ? local / STRIKE_TIME : -1;
}
