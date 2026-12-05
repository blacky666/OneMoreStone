import { describe, expect, it } from 'vitest';
import { HelperClock, helperStrikeT, HELPER_SWING_PERIOD } from './helper';

describe('Steinbrecher-Geselle', () => {
  it('mines nothing until he is bought (interval 0)', () => {
    const c = new HelperClock();
    expect(c.update(100, 0, 10)).toBe(0);
  });

  it('finishes one stone per interval (Unreal test: 3 stones after 6.6 s at 2 s)', () => {
    const c = new HelperClock();
    let n = 0;
    for (let t = 0; t < 6.6; t += 0.1) n += c.update(0.1, 2, 99);
    expect(n).toBe(3);
  });

  it('waits at a full heap and delivers as soon as there is room again', () => {
    const c = new HelperClock();
    expect(c.update(30, 12, 0)).toBe(0); // heap full for 30 s
    expect(c.update(0.01, 12, 5)).toBe(1); // room again: the waiting stone comes at once
    expect(c.update(11.9, 12, 5)).toBe(0); // then the normal interval
  });

  it('never delivers more stones than the heap has room for', () => {
    const c = new HelperClock();
    expect(c.update(60, 2, 3)).toBe(3);
  });

  it('swings in a steady rhythm: a strike, then a short rest', () => {
    expect(helperStrikeT(0, HELPER_SWING_PERIOD)).toBe(0);
    expect(helperStrikeT(HELPER_SWING_PERIOD * 0.25, HELPER_SWING_PERIOD)).toBeGreaterThan(0);
    expect(helperStrikeT(HELPER_SWING_PERIOD * 0.99, HELPER_SWING_PERIOD)).toBe(-1);
    expect(helperStrikeT(HELPER_SWING_PERIOD * 1.0001, HELPER_SWING_PERIOD)).toBeLessThan(0.01);
  });
});
