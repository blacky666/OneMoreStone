import { expect, test } from 'vitest';
import type { BuildingPlan } from '../game/blueprint';
import { pauseInfo } from './pauseInfo';

const plan = {
  number: 2,
  name: 'Holzfällerhütte',
  sections: [
    { name: 'Steinsockel', from: 0, to: 3 },
    { name: 'Holzwände', from: 4, to: 7 },
  ],
} as unknown as BuildingPlan;

test('pause info: building, overall count and one card per section with its progress (design P)', () => {
  const placed = [true, true, true, true, true, false, false, false];
  const html = pauseInfo({ plan, buildings: 13, placed, active: 1, rolls: 2, time: '3:05 min' });
  expect(html).toContain('Holzfällerhütte');
  expect(html).toContain('Gebäude 2 von 13 · 5 / 8 Steine');
  expect(html).toContain('Abschnitt 1 · Steinsockel');
  expect(html).toContain('4 / 4');
  expect(html).toContain('Abschnitt 2 · Holzwände');
  expect(html).toContain('1 / 4');
  expect(html).toContain('width:25%');
  expect(html.match(/sec now/g)).toHaveLength(1); // only the active section is highlighted
  expect(html).toContain('Belohnung: 1 Meisterrolle und der Zunftbrief'); // last section
  expect(html).toContain('2 Meisterrollen');
  expect(html).toContain('3:05 min');
});

test('pause info: one roll reads singular', () => {
  const html = pauseInfo({ plan, buildings: 13, placed: Array(8).fill(false), active: 0, rolls: 1, time: '0:00 min' });
  expect(html).toContain('1 Meisterrolle offen');
});
