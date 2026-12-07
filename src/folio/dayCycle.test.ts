import { expect, test } from 'vitest';
import { DAY } from '../config';
import { DayCycles, nightFactor, presets } from './core';

const at = (minute: number): DayCycles => new DayCycles(minute / 20);

test('15 min day and 5 min night (user 07.12.): dusk 1, deep night 3, dawn 1', () => {
  expect(DAY).toEqual({ light: 15, dusk: 1, night: 3, dawn: 1 });
  expect(new DayCycles(null).duration).toBe(20 * 60);
});

test('full daylight through the first 15 minutes, full night in minute 16 to 19', () => {
  for (const m of [0, 3, 6, 14.9]) expect(at(m).properties.lightIntensity).toBeCloseTo(presets.day.lightIntensity);
  expect(at(6).properties.lightColor.getHexString()).toBe(presets.day.lightColor.getHexString());
  for (const m of [16, 17.5, 18.99]) expect(at(m).properties.lightIntensity).toBeCloseTo(presets.night.lightIntensity);
  expect(at(15.5).properties.lightColor.getHexString()).toBe(presets.dusk.lightColor.getHexString());
  expect(at(19.5).properties.lightColor.getHexString()).toBe(presets.dawn.lightColor.getHexString());
});

test('lanterns burn from the middle of dusk to the middle of dawn: 4 of 20 min', () => {
  expect(at(15.4).isNight()).toBe(false);
  expect(at(15.6).isNight()).toBe(true);
  expect(at(19.4).isNight()).toBe(true);
  expect(at(19.6).isNight()).toBe(false);
  expect(at(1).isNight()).toBe(false);
});

test('lantern light pools fade in around the middle of dusk and out around the middle of dawn, dark by day', () => {
  for (const m of [0, 7, 14.9, 15.2]) expect(nightFactor(m / 20)).toBe(0);
  expect(nightFactor(15.5 / 20)).toBeCloseTo(0.5);
  for (const m of [15.8, 17, 19.2]) expect(nightFactor(m / 20)).toBe(1);
  expect(nightFactor(19.5 / 20)).toBeCloseTo(0.5);
  expect(nightFactor(19.8 / 20)).toBe(0);
});

test('the sun stands where his would in the same phase: our keyframes map onto his (folio 1:1)', () => {
  const his = (m: number): number => at(m).sunProgress();
  expect(his(0)).toBeCloseTo(0.9); // start of full day = his day keyframe 0.9
  expect(his(15)).toBeCloseTo(0.15); // end of full day
  expect(his(15.5)).toBeCloseTo(0.25); // dusk
  expect(his(16)).toBeCloseTo(0.35); // night begins
  expect(his(19)).toBeCloseTo(0.6); // night ends
  expect(his(19.5)).toBeCloseTo(0.8); // dawn
  expect(his(17.5)).toBeCloseTo(0.475);
});
