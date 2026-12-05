import { describe, expect, it } from 'vitest';
import { GREET, greetPose } from './greet';

describe('title menu greeting', () => {
  it('stands still between greetings', () => {
    const p = greetPose(GREET.pause * 0.5);
    expect(p.lift).toBe(0);
    expect(p.waveArm).toBeNull();
  });

  it('waves the free arm in the first greeting of the cycle', () => {
    const p = greetPose(GREET.pause + GREET.wave * 0.5);
    expect(p.waveArm).not.toBeNull();
    expect(p.waveArm!.x).toBeLessThan(-2); // raised above the shoulder
    expect(p.lift).toBe(0);
  });

  it('hops gently twice in a row, feet on the ground between and at the end', () => {
    const start = GREET.pause * 2 + GREET.wave;
    expect(greetPose(start + GREET.hop * 0.5).lift).toBeCloseTo(GREET.hopHeight);
    expect(greetPose(start + GREET.hop * 1.0).lift).toBeLessThan(0.01);
    expect(greetPose(start + GREET.hop * 1.5).lift).toBeCloseTo(GREET.hopHeight);
    expect(greetPose(start + GREET.hop * 1.999).lift).toBeLessThan(0.01);
    expect(greetPose(start + GREET.hop * 0.5).waveArm).toBeNull();
  });

  it('repeats', () => {
    const cycle = GREET.pause * 2 + GREET.wave + GREET.hop * GREET.hops;
    expect(greetPose(cycle + GREET.pause + GREET.wave * 0.5)).toEqual(greetPose(GREET.pause + GREET.wave * 0.5));
  });
});
