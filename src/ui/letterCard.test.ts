import { expect, test } from 'vitest';
import { letterCard } from './letterCard';

test('the Zunftbrief names the building, its build time, what it unlocks and the next building', () => {
  const html = letterCard({ name: 'Feldsteinmauer', number: 1, time: '12 min 3 s', unlock: 'Axt freigeschaltet', next: 'Holzfällerhütte' });
  expect(html).toContain('Feldsteinmauer');
  expect(html).toContain('Gebäude 1 fertig');
  expect(html).toContain('12 min 3 s');
  expect(html).toContain('Axt freigeschaltet');
  expect(html).toContain('Als Nächstes: Holzfällerhütte');
});

test('the last building has no next one', () => {
  const html = letterCard({ name: 'Große Burg', number: 13, time: '1 h', unlock: 'Zunftbrief erhalten', next: null });
  expect(html).not.toContain('Als Nächstes');
});
