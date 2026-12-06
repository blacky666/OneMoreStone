import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { Castle } from './blueprint';
import { Construction } from './construction';
import { decodeState, encodeState } from './gameState';
import { occupancy, Resources } from './resources';
import { Team } from './team';

const castle = JSON.parse(readFileSync('public/castle.json', 'utf8')) as Castle;

test('guest state after building 1: decode gives building 2, both plans, piles and nodes', () => {
  const c = new Construction(castle);
  c.completeCurrent();
  c.buildTo(0.4);
  const team = Team.from({ gold: 99, rolls: 2, letters: 1, levels: {}, tools: {}, skills: [] });
  const r = new Resources(castle);
  r.layout(2, occupancy(castle, 2, 3));
  r.pile('holz')!.count = 6;
  const msg = JSON.parse(JSON.stringify(encodeState(c, team, r)));
  const d = decodeState(castle, msg);
  expect(d.construction.building).toBe(2);
  expect(d.construction.placed(1).every(Boolean)).toBe(true);
  expect(d.construction.placed(2)).toEqual(c.placed(2));
  expect(d.team.toJSON()).toEqual(team.toJSON());
  expect(d.resources.encode()).toEqual(r.encode());
});

test('a broken state message gives a fresh game, no crash', () => {
  const d = decodeState(castle, { construction: 'x', team: null, resources: null } as never);
  expect(d.construction.building).toBe(1);
  expect(d.team.gold).toBe(0);
  expect(d.resources.nodes.length).toBeGreaterThan(0);
});
