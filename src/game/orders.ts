// Auftragsbuch (concept rev 239): one-off tasks in tiers, counted for the team; a reached tier is claimed in the book
// (user 07.12.). Pure rules; Team keeps the counters, the Bauhütte window shows them.
import { ORDERS } from '../config';

export type Order = (typeof ORDERS)[number];

export function tiersReached(o: Order, count: number): number {
  return o.tiers.filter((t) => count >= t).length;
}

// Reward of tier k (1-based) with the Baulohn of the building being built.
export function orderReward(o: Order, k: number, wage: number): { gold: number; splinter: boolean } {
  return { gold: o.gold * wage * k, splinter: o.splinterFrom !== undefined && k >= o.splinterFrom };
}

// Tiers reached but not claimed yet, over all tasks.
export function ordersReady(t: { progress(id: string): number; claimed: Record<string, number> }): number {
  return ORDERS.reduce((n, o) => n + Math.max(0, tiersReached(o, t.progress(o.id)) - (t.claimed[o.id] ?? 0)), 0);
}
