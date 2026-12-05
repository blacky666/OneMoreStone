import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BuildState, goldForStone, milestones, type BuildingJson } from './buildState';

const smithy = JSON.parse(readFileSync(new URL('../../public/smithy.json', import.meta.url), 'utf-8')) as BuildingJson;

describe('BuildState', () => {
  it('only the active segment with supports placed is placeable', () => {
    const s = new BuildState(smithy);
    const roof = smithy.slots.findIndex((x) => x.segment === 3);
    expect(s.isPlaceable(roof)).toBe(false);
    const ground = smithy.slots.findIndex((x) => x.segment === 0 && x.supports.length === 0);
    expect(s.place(ground)).toBe(true);
    expect(s.place(ground)).toBe(false);
  });

  it('the smithy can be built to the end placing the first placeable slot each step', () => {
    const s = new BuildState(smithy);
    for (let n = 0; n < smithy.slots.length; n++) {
      const next = smithy.slots.findIndex((_, i) => s.isPlaceable(i));
      expect(next).toBeGreaterThanOrEqual(0);
      s.place(next);
    }
    expect(s.complete).toBe(true);
    expect(s.count).toBe(444);
  });

  it('buildTo sets the building to a share of its stones from scratch (test menu)', () => {
    const s = new BuildState(smithy);
    s.buildTo(0.5);
    expect(s.count).toBe(222);
    s.buildTo(0.25);
    expect(s.count).toBe(111);
    s.buildTo(1);
    expect(s.complete).toBe(true);
    s.buildTo(0);
    expect(s.count).toBe(0);
  });
});

describe('economy (same formulas as the Unreal prototype)', () => {
  it('gold grows with the course up to the cap', () => {
    expect(goldForStone(0)).toBe(1);
    expect(goldForStone(15)).toBe(4.75);
    expect(goldForStone(30)).toBe(4.75);
  });

  it('keeps fractions so a +25 % bonus counts on 1-gold stones', () => {
    expect(goldForStone(0, 1.25)).toBe(1.25);
  });

  it('smithy milestones as in the handbook', () => {
    expect(milestones(444)).toEqual([30, 65, 105, 151, 203, 263, 332, 444]);
  });
});
