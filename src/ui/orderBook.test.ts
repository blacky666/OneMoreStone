import { expect, test } from 'vitest';
import { orderBookHtml } from './orderBook';
import { Team } from '../game/team';

test('the book shows each task with its next tier, the reward and a claim button when a tier is reached', () => {
  const t = new Team();
  t.count('place', 150);
  t.count('walk', 420);
  const html = orderBookHtml(t, 1);
  expect(html).toContain('Steine setzen');
  expect(html).toContain('data-claim="place"'); // 100 reached
  expect(html).toContain('+50 Gold'); // 50 × Baulohn 1 × tier 1
  expect(html).toContain('420 / 1.000 m'); // walking in metres, German thousands
  expect(html).not.toContain('data-claim="walk"');
  expect(html).toContain('kommt mit den Helfern');
});

test('a finished task says so', () => {
  const t = new Team();
  t.count('saw', 600);
  t.claimOrder('saw', 1);
  t.claimOrder('saw', 1);
  expect(orderBookHtml(t, 1)).toContain('Alle Stufen erledigt');
});
