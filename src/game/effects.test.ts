import { expect, test } from 'vitest';
import { FIREWORK_COLOURS, chipStyle, flightShape, rocketLaunch } from './effects';

test('strikes knock off what the node is made of: stone chips and sparks, wood chips, leaves', () => {
  expect(chipStyle('rock')).toEqual({ colour: '#c8bfd6', sparks: true });
  expect(chipStyle('tree')).toEqual({ colour: '#b36d45', sparks: false }); // folio palette "wood"
  expect(chipStyle('brush')).toEqual({ colour: '#91ad78', sparks: false }); // folio palette "sage"
});

test('fireworks go up in turn from each corner, in the four guild colours of menu design P', () => {
  const spots = [{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 1, z: 1 }, { x: 0, z: 1 }];
  const r = [0, 1, 2, 3, 4].map((i) => rocketLaunch(i, spots));
  expect(r.map((l) => l.spot)).toEqual([spots[0], spots[1], spots[2], spots[3], spots[0]]);
  expect(r.slice(0, 4).map((l) => l.colour)).toEqual(FIREWORK_COLOURS);
  expect(new Set(r.map((l) => l.colour)).size).toBe(4);
  expect(r[4].colour).not.toBe(r[0].colour); // corner and colour do not repeat together every round
});

test('a placed block flies in the shape of its material (user 07.12.: wood flew as a stone)', () => {
  expect(flightShape('stein')).toBe('stone');
  expect(flightShape('quader')).toBe('stone');
  expect(flightShape('holz')).toBe('log');
  expect(flightShape('balken')).toBe('log');
  expect(flightShape('brett')).toBe('plank');
});
