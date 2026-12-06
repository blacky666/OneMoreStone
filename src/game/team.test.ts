import { expect, test } from 'vitest';
import { Team, goldForBlock, toolTierOpen, type TeamJson } from './team';

const json = (j: Partial<TeamJson>): TeamJson => ({ gold: 0, rolls: 0, letters: 0, levels: {}, tools: {}, skills: [], ...j });

test('gold: building 1 stone 2, building 2 stone 1.5 and plank 3', () => {
  const t = new Team();
  expect(goldForBlock(1, 'stein', t)).toBeCloseTo(2);
  expect(goldForBlock(2, 'stein', t)).toBeCloseTo(1.5);
  expect(goldForBlock(2, 'brett', t)).toBeCloseTo(3);
});

test('Goldertrag level 2 and Trinkgeld multiply', () => {
  const t = Team.from(json({ levels: { goldYield: 2 }, skills: ['trinkgeld'] }));
  expect(goldForBlock(1, 'stein', t)).toBeCloseTo(2 * 1.2 * 1.2);
});

test('stat prices follow base * rate^level', () => {
  expect(Team.from(json({ levels: { carry: 2 } })).statCost('carry')).toBeCloseTo(25 * 1.25 ** 2);
  expect(new Team().statCost('strike')).toBeCloseTo(10);
});

test('buyStat takes the gold and raises the level', () => {
  const t = Team.from(json({ gold: 30 }));
  expect(t.buyStat('carry')).toBe(true);
  expect(t.gold).toBeCloseTo(5);
  expect(t.stat('carry')).toBe(4);
  expect(t.buyStat('carry')).toBe(false);
});

test('carry starts at 3 and Starker Rücken adds 2', () => {
  expect(new Team().stat('carry')).toBe(3);
  expect(Team.from(json({ skills: ['starkerRuecken'] })).stat('carry')).toBe(5);
});

test('strike: 1 damage, +1 per level', () => {
  expect(new Team().stat('strike')).toBe(1);
  expect(Team.from(json({ levels: { strike: 3 } })).stat('strike')).toBe(4);
});

test('place time never below 0.2 s', () => {
  expect(Team.from(json({ levels: { place: 100 } })).stat('place')).toBeCloseTo(0.2);
});

test('move capped at +100 % before skills', () => {
  expect(Team.from(json({ levels: { move: 100 } })).stat('move')).toBeCloseTo(10);
  expect(Team.from(json({ levels: { move: 100 }, skills: ['leichterSchritt'] })).stat('move')).toBeCloseTo(11.5);
});

test('axe tier 1 opens at 50 % of building 2, tier 2 after it', () => {
  const ctx = (building: number, share: number) => ({ building, share: (b: number) => (b < building ? 1 : b === building ? share : 0) });
  expect(toolTierOpen('axe', 1, ctx(2, 0.49))).toBe(false);
  expect(toolTierOpen('axe', 1, ctx(2, 0.5))).toBe(true);
  expect(toolTierOpen('axe', 2, ctx(2, 0.99))).toBe(false);
  expect(toolTierOpen('axe', 2, ctx(3, 0))).toBe(true);
  expect(toolTierOpen('pick', 1, ctx(1, 0.5))).toBe(true);
});

test('buyTool needs the tier open and the gold', () => {
  const t = Team.from(json({ gold: 1000 }));
  expect(t.buyTool('pick', false)).toBe(false);
  const cost = t.toolCost('pick');
  expect(t.buyTool('pick', true)).toBe(true);
  expect(t.gold).toBeCloseTo(1000 - cost);
  expect(t.tools.pick).toBe(1);
});

test('tool prices: Verstärkt 40 and Meisterlich 200 times the Baulohn of the building the tool comes with (Konzept rev 203)', () => {
  const t = new Team();
  expect(t.toolCost('pick')).toBeCloseTo(40);
  expect(Team.from(json({ tools: { pick: 1 } })).toolCost('pick')).toBeCloseTo(200);
  expect(t.toolCost('axe')).toBeCloseTo(60);
  expect(Team.from(json({ tools: { axe: 1 } })).toolCost('axe')).toBeCloseTo(300);
  expect(Team.from(json({ tools: { axe: 2 } })).toolCost('axe')).toBe(-1);
});

test('buySkill refuses a tier II skill before building 4', () => {
  const t = Team.from(json({ rolls: 5, skills: ['festerGriff'] }));
  expect(t.buySkill('zweiAufEinmal', 2)).toBe(false);
  expect(t.rolls).toBe(5);
  expect(t.buySkill('trinkgeld', 2)).toBe(true);
  expect(t.rolls).toBe(4);
});

test('Feilschen makes stats 10 % cheaper', () => {
  expect(Team.from(json({ skills: ['feilschen'] })).statCost('goldYield')).toBeCloseTo(45);
});

test('json round trip', () => {
  const j = json({ gold: 12.5, rolls: 2, letters: 1, levels: { luck: 1 }, tools: { pick: 2 }, skills: ['feilschen'], finds: 23, splinters: 2 });
  expect(Team.from(j).toJSON()).toEqual(j);
});

test('luck: every 10th find is a roll splinter, 5 splinters make a Meisterrolle, the others are gems (Konzept rev 203)', () => {
  const t = new Team();
  const kinds = Array.from({ length: 50 }, () => t.find());
  expect(kinds.filter((k) => k === 'gem')).toHaveLength(45);
  expect(kinds[9]).toBe('splinter');
  expect(kinds[49]).toBe('roll');
  expect(t.rolls).toBe(1);
  expect(t.splinters).toBe(0);
  expect(Team.from(t.toJSON()).finds).toBe(50);
});

test('a save without finds and splinters starts both at 0', () => {
  const t = Team.from(json({}));
  expect(t.finds).toBe(0);
  expect(t.splinters).toBe(0);
});
