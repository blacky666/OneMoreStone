import { expect, test } from 'vitest';
import { Pending, sawKeepsGoing } from './hands';

test('sawing stops when the player leaves the saw horse or no longer holds logs', () => {
  expect(sawKeepsGoing({ carryM: 'holz', carried: 2, atSaw: true })).toBe(true);
  expect(sawKeepsGoing({ carryM: 'holz', carried: 2, atSaw: false })).toBe(false);
  expect(sawKeepsGoing({ carryM: 'stein', carried: 3, atSaw: true })).toBe(false);
  expect(sawKeepsGoing({ carryM: null, carried: 0, atSaw: true })).toBe(false);
});

test('a guest sends one hands request at a time until the host answers', () => {
  const p = new Pending(2);
  expect(p.start()).toBe(true);
  expect(p.start()).toBe(false); // second E press while waiting
  p.done();
  expect(p.start()).toBe(true);
});

test('a lost answer frees the guest after the timeout', () => {
  const p = new Pending(2);
  p.start();
  p.update(1.9);
  expect(p.busy).toBe(true);
  p.update(0.2);
  expect(p.busy).toBe(false);
});
