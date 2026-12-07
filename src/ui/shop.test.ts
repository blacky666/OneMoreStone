import { expect, test } from 'vitest';
import { statText, toolLockReason } from './shop';

test('stat texts in German', () => {
  expect(statText('strike', 8)).toBe('8 Schläge pro Stein');
  expect(statText('strike', 1)).toBe('1 Schlag pro Stein');
  expect(statText('carry', 3)).toBe('3 Trageinheiten');
  expect(statText('move', 5)).toBe('5,0 m/s');
  expect(statText('place', 1)).toBe('1,00 s pro Setzen');
  expect(statText('goldYield', 1.1)).toBe('× 1,10 Gold');
  expect(statText('luck', 0.01)).toBe('1 % Fundchance');
});

test('a locked tool tier shows why', () => {
  const name = (b: number) => ['Feldsteinmauer', 'Holzfällerhütte'][b - 1];
  expect(toolLockReason('axe', 1, name)).toBe('ab 50 % der Holzfällerhütte');
  expect(toolLockReason('axe', 2, name)).toBe('nach der Holzfällerhütte');
  expect(toolLockReason('pick', 1, name)).toBe('ab 50 % der Feldsteinmauer');
});
