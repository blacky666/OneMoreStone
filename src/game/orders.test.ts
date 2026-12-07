import { describe, expect, it } from 'vitest';
import { ORDERS } from '../config';
import { orderReward, ordersReady, tiersReached } from './orders';
import { Team, wage } from './team';

const order = (id: string) => ORDERS.find((o) => o.id === id)!;

describe('Auftragsbuch (concept rev 239)', () => {
  it('has the eight tasks of the concept with their tiers', () => {
    expect(ORDERS.map((o) => o.id)).toEqual(['place', 'mine', 'saw', 'rolls', 'walk', 'helpers', 'upgrades', 'finds']);
    expect(order('place').tiers).toEqual([100, 1000, 5000, 10000, 19996]);
    expect(order('walk').tiers).toEqual([1000, 10000, 50000]); // m
    expect(order('rolls').tiers).toEqual([10, 25, 50, 81]);
  });

  it('counts the tiers reached', () => {
    expect(tiersReached(order('place'), 99)).toBe(0);
    expect(tiersReached(order('place'), 100)).toBe(1);
    expect(tiersReached(order('place'), 5000)).toBe(3);
    expect(tiersReached(order('place'), 1e9)).toBe(5);
  });

  it('pays factor × Baulohn × tier, from tier 3 a splinter for stones; splinters only for rolls and finds', () => {
    expect(orderReward(order('place'), 1, 2)).toEqual({ gold: 50 * 2 * 1, splinter: false });
    expect(orderReward(order('place'), 3, 2)).toEqual({ gold: 50 * 2 * 3, splinter: true });
    expect(orderReward(order('mine'), 2, 1)).toEqual({ gold: 80, splinter: false });
    expect(orderReward(order('finds'), 1, 5)).toEqual({ gold: 0, splinter: true });
    expect(orderReward(order('rolls'), 4, 5)).toEqual({ gold: 0, splinter: true });
  });
});

describe('the team keeps count and claims', () => {
  it('claims each reached tier once, with the Baulohn of the current building', () => {
    const t = new Team();
    t.count('place', 120);
    expect(ordersReady(t)).toBe(1);
    const r = t.claimOrder('place', wage(2));
    expect(r).toEqual({ gold: 50 * wage(2), splinter: false });
    expect(t.gold).toBeCloseTo(50 * wage(2));
    expect(t.claimOrder('place', wage(2))).toBeNull(); // tier 2 not reached yet
    expect(ordersReady(t)).toBe(0);
  });

  it('a claimed splinter counts towards the Meisterrolle, and Meisterrollen count for their task', () => {
    const t = new Team();
    t.splinters = 4;
    t.finds = 5; // finds are counted by the luck finds themselves
    t.claimOrder('finds', 1);
    expect(t.rolls).toBe(1);
    expect(t.progress('rolls')).toBe(1);
  });

  it('keeps counters and claims in the save', () => {
    const t = new Team();
    t.count('walk', 1234.5);
    t.count('place', 100);
    t.claimOrder('place', 1);
    const back = Team.from(t.toJSON());
    expect(back.progress('walk')).toBeCloseTo(1234.5);
    expect(back.claimed.place).toBe(1);
    expect(Team.from({ ...t.toJSON(), counters: undefined, claimed: undefined }).progress('walk')).toBe(0);
  });
});
