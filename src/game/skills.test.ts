import { expect, test } from 'vitest';
import { SKILLS, skillOpen } from './skills';

test('37 skills, 94 rolls in total, guild sizes 9/10/9/9', () => {
  expect(SKILLS).toHaveLength(37);
  expect(SKILLS.reduce((n, s) => n + s.cost, 0)).toBe(94);
  expect(SKILLS.filter((s) => s.guild === 'Baumeister')).toHaveLength(10);
  for (const g of ['Steinmetze', 'Zahlmeister', 'Fuhrwesen'] as const) expect(SKILLS.filter((s) => s.guild === g)).toHaveLength(9);
});

test('ids are unique', () => {
  expect(new Set(SKILLS.map((s) => s.id)).size).toBe(SKILLS.length);
});

test('tier II opens at building 4 and needs a tier I skill of the same guild', () => {
  expect(skillOpen('zweiAufEinmal', ['festerGriff'], 3)).toBe(false);
  expect(skillOpen('zweiAufEinmal', ['festerGriff'], 4)).toBe(true);
  expect(skillOpen('zweiAufEinmal', ['feilschen'], 4)).toBe(false);
});

test('every tier I skill is open from building 1', () => {
  for (const s of SKILLS.filter((x) => x.tier === 1)) expect(skillOpen(s.id, [], 1)).toBe(true);
});

test('tiers III, IV, V open at buildings 7, 10, 11', () => {
  expect(skillOpen('meisterquader', ['zweiAufEinmal'], 6)).toBe(false);
  expect(skillOpen('meisterquader', ['zweiAufEinmal'], 7)).toBe(true);
  expect(skillOpen('ganzeReihe', ['meisterquader'], 10)).toBe(true);
  expect(skillOpen('steinmetzGrossmeister', ['ganzeReihe'], 10)).toBe(false);
  expect(skillOpen('steinmetzGrossmeister', ['ganzeReihe'], 11)).toBe(true);
});

test('the skills with an effect in this build', () => {
  expect(SKILLS.filter((s) => s.implemented).map((s) => s.id).sort()).toEqual(
    ['doppelteAusbeute', 'feilschen', 'festerGriff', 'geruestUndLeitern', 'leichterSchritt', 'starkerRuecken', 'trinkgeld'],
  );
});
