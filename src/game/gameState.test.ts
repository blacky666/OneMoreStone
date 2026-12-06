import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { Castle } from './blueprint';
import { Construction } from './construction';
import { decodeState, encodeState, freshResources } from './gameState';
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

test('mining sites keep clear of the start, the water and the map edge', async () => {
  const { MAP } = await import('../config');
  const { distToRiver, ponds, RIM, river } = await import('../folio/waterBodies');
  for (let b = 1; b <= 13; b++) {
    const r = freshResources(castle, b);
    const spots = [...r.nodes, ...r.piles.filter((p) => p.x !== 0 || p.z !== 0), r.workshop, ...(r.sawHorse ? [r.sawHorse] : [])];
    for (const s of spots) {
      expect(Math.hypot(s.x - MAP.start.x, s.z - MAP.start.z), `b${b} start`).toBeGreaterThan(6);
      expect(distToRiver(s.x, s.z), `b${b} river`).toBeGreaterThan(river().width / 2 + RIM);
      for (const p of ponds()) expect(Math.hypot(s.x - p.x, s.z - p.z), `b${b} pond`).toBeGreaterThan(Math.max(p.rx, p.rz) + RIM);
      expect(Math.max(Math.abs(s.x), Math.abs(s.z)), `b${b} edge`).toBeLessThan(88);
    }
  }
});

test('a save from older blueprints (other block count) starts a fresh game as a whole, not with old gold and letters', () => {
  const c = new Construction(castle);
  c.completeCurrent();
  c.buildTo(0.4);
  const team = Team.from({ gold: 99, rolls: 2, letters: 1, levels: {}, tools: {}, skills: [] });
  const msg = JSON.parse(JSON.stringify(encodeState(c, team, freshResources(castle, 2))));
  const parts = msg.construction.split('|');
  parts[2] = parts[2].slice(0, 98); // the Holzfällerhütte had 98 blocks before Konzept rev 203
  msg.construction = parts.join('|');
  const d = decodeState(castle, msg);
  expect(d.construction.building).toBe(1);
  expect(d.team.gold).toBe(0);
  expect(d.team.letters).toBe(0);
  expect(d.resources.building).toBe(1);
});
