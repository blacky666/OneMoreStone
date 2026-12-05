import { describe, expect, it } from 'vitest';
import { TeamProgress, upgradeCost } from './progress';

describe('TeamProgress', () => {
  it('prices follow base x rate^level (Unreal OMSEconomy::UpgradeCost)', () => {
    expect(upgradeCost('pickaxe', 0)).toBe(15);
    expect(upgradeCost('pickaxe', 1)).toBe(45);
    expect(upgradeCost('carry', 2)).toBe(32); // 10 * 1.8^2 = 32.4
  });

  it('buys an upgrade only with enough gold and up to the last level', () => {
    const p = new TeamProgress();
    expect(p.buyUpgrade('pickaxe')).toBe(false);
    p.gold = 1000;
    expect(p.buyUpgrade('pickaxe')).toBe(true);
    expect(p.gold).toBe(985);
    expect(p.stat('hits')).toBe(6);
    p.buyUpgrade('pickaxe');
    p.buyUpgrade('pickaxe');
    expect(p.stat('hits')).toBe(3);
    expect(p.nextCost('pickaxe')).toBe(-1);
    expect(p.buyUpgrade('pickaxe')).toBe(false);
  });

  it('starts at the user values and the tuning base values', () => {
    const p = new TeamProgress();
    expect(p.stat('carry')).toBe(3);
    expect(p.stat('hits')).toBe(8);
    expect(p.stat('move')).toBe(5);
    expect(p.stat('place')).toBe(1);
    expect(p.stat('climb')).toBe(2);
    expect(p.stat('goldMul')).toBe(1);
    expect(p.stat('helper')).toBe(0);
  });

  it('skills need rolls and their parent, then apply additive before multiplicative', () => {
    const p = new TeamProgress();
    expect(p.buySkill('quarryHits')).toBe(false);
    p.rolls = 10;
    expect(p.buySkill('helperPace')).toBe(false); // parent missing
    expect(p.buySkill('quarryHits')).toBe(true);
    expect(p.rolls).toBe(9);
    expect(p.stat('hits')).toBe(7);
    expect(p.buySkill('quarryHits')).toBe(false); // owned
    p.buySkill('fastHands');
    expect(p.stat('place')).toBeCloseTo(0.8);
    p.buySkill('haggle');
    expect(p.stat('goldMul')).toBeCloseTo(1.25);
  });

  it('round-trips through JSON (save game and co-op sync)', () => {
    const p = new TeamProgress();
    p.gold = 500;
    p.rolls = 3;
    p.buyUpgrade('carry');
    p.buySkill('haggle');
    const q = TeamProgress.from(JSON.parse(JSON.stringify(p.toJSON())));
    expect(q.toJSON()).toEqual(p.toJSON());
    expect(q.stat('carry')).toBe(4);
  });
});
