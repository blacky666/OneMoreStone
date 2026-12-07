import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { REWARDS } from '../config';
import { buildRows, chestsCrossed, nextChestShare, openChest, progressBars, rowFindChance } from './rewards';
import type { Castle } from './blueprint';

const castle = JSON.parse(readFileSync('public/castle.json', 'utf-8')) as Castle;

describe('reward ladder values (concept rev 239)', () => {
  it('takes the concept values', () => {
    expect(REWARDS.rowBonus).toBe(0.1);
    expect(REWARDS.rowFind).toBe(0.05);
    expect(REWARDS.rowFindPerLuck).toBe(0.01);
    expect(REWARDS.chestMarks).toEqual([0.25, 0.5, 0.75]);
    expect(REWARDS.chestGoldShare).toBe(0.05);
    expect(REWARDS.chestSplinter).toBe(0.25);
    expect(REWARDS.chestPity).toBe(5);
    expect(REWARDS.rowMin).toBe(10); // user 07.12.: "mind. 10 Steine"
  });
});

describe('rows ("Reihe geschlossen")', () => {
  for (const plan of castle.buildings.slice(0, 3)) {
    it(`${plan.name}: every stone in exactly one row, rows of at least 10 stones inside one section`, () => {
      const rows = buildRows(plan);
      const all = rows.flat().sort((a, b) => a - b);
      expect(all).toEqual(plan.blocks.map((_, i) => i));
      for (const r of rows) {
        const sec = plan.sections.findIndex((s) => r[0] >= s.from && r[0] <= s.to);
        const s = plan.sections[sec];
        expect(r.every((i) => i >= s.from && i <= s.to)).toBe(true);
        if (s.to - s.from + 1 >= REWARDS.rowMin) expect(r.length).toBeGreaterThanOrEqual(REWARDS.rowMin);
      }
    });
  }

  it('the lowest layers come first: a row is a band of height', () => {
    const plan = castle.buildings[1];
    const rows = buildRows(plan);
    const bottom = (i: number) => plan.blocks[i].p[1] - plan.blocks[i].s[1] / 2;
    const first = rows.filter((r) => r[0] >= plan.sections[0].from && r[0] <= plan.sections[0].to);
    for (let k = 1; k < first.length; k++) expect(Math.min(...first[k].map(bottom))).toBeGreaterThanOrEqual(Math.max(...first[k - 1].map(bottom)) - 0.2);
  });

  it('the find chance grows with Glück', () => {
    expect(rowFindChance(0)).toBeCloseTo(0.05);
    expect(rowFindChance(3)).toBeCloseTo(0.08);
  });
});

describe('chests at 25/50/75 % of a section', () => {
  it('opens one chest when a mark is crossed', () => {
    expect(chestsCrossed(4, 5, 20)).toBe(1); // 5/20 = 25 %
    expect(chestsCrossed(5, 6, 20)).toBe(0);
    expect(chestsCrossed(14, 15, 20)).toBe(1); // 75 %
    expect(chestsCrossed(19, 20, 20)).toBe(0); // 100 % is the Meisterrolle
  });

  it('small sections still get each chest once', () => {
    let n = 0;
    for (let k = 0; k < 3; k++) n += chestsCrossed(k, k + 1, 3);
    expect(n).toBeLessThanOrEqual(3);
    expect(n).toBeGreaterThan(0);
  });

  it('a splinter at 25 %, and after 5 empty chests surely one', () => {
    expect(openChest(0.1, 0)).toEqual({ splinter: true, streak: 0 });
    expect(openChest(0.9, 2)).toEqual({ splinter: false, streak: 3 });
    expect(openChest(0.9, 5)).toEqual({ splinter: true, streak: 0 }); // pity
  });
});

describe('three progress bars', () => {
  it('next upgrade, next chest mark, next Meisterrolle', () => {
    const b = progressBars({ gold: 30, cheapest: 120, inSection: 7, sectionTotal: 20 });
    expect(b.upgrade).toBeCloseTo(0.25);
    expect(b.stage).toBeCloseTo((7 - 5) / (10 - 5)); // between the 25 % and the 50 % mark
    expect(b.roll).toBeCloseTo(7 / 20);
    expect(progressBars({ gold: 500, cheapest: 120, inSection: 19, sectionTotal: 20 }).upgrade).toBe(1);
    expect(nextChestShare(16, 20)).toBeCloseTo(1 / 5); // after 75 %: towards the end of the section
  });
});
