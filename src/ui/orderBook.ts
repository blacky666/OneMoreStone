// Tab "Auftragsbuch" of the Bauhütte window (concept rev 239, user 07.12.: claimed in the book): per task the count
// towards the next tier, the tiers as dots, the reward of the next tier and "Abholen" when a tier is reached.
import { ORDERS } from '../config';
import { orderReward, tiersReached } from '../game/orders';
import type { Team } from '../game/team';

const num = (n: number): string => Math.floor(n).toLocaleString('de-DE');

export function orderBookHtml(t: Team, wage: number): string {
  const rows = ORDERS.map((o) => {
    const count = t.progress(o.id);
    const claimed = t.claimed[o.id] ?? 0;
    const reached = tiersReached(o, count);
    const unit = o.unit ? ` ${o.unit}` : '';
    const dots = o.tiers.map((_, k) => `<i class="${k < claimed ? 'done' : k < reached ? 'ready' : ''}"></i>`).join('');
    if (claimed >= o.tiers.length) {
      return `<div class="order finished"><b>${o.name}</b><span class="dots">${dots}</span><span class="state">Alle Stufen erledigt</span></div>`;
    }
    const k = claimed + 1;
    const r = orderReward(o, k, wage);
    const prize = [r.gold > 0 ? `+${num(r.gold)} Gold` : '', r.splinter ? '1 Rollen-Splitter' : ''].filter(Boolean).join(' und ');
    const goal = o.tiers[claimed];
    const action = reached >= k
      ? `<button class="buy" data-claim="${o.id}">Abholen: ${prize}</button>`
      : `<span class="state">${o.note ?? `Stufe ${k}: ${prize}`}</span>`;
    return `<div class="order${reached >= k ? ' ready' : ''}"><b>${o.name}</b><span class="dots">${dots}</span>`
      + `<div class="pbar"><div style="width:${Math.min(100, (count / goal) * 100)}%"></div></div>`
      + `<span class="count">${num(Math.min(count, goal))} / ${num(goal)}${unit}</span>${action}</div>`;
  }).join('');
  return `<p class="orders-intro">Einmalige Aufträge in Stufen. Erreichte Stufen hier abholen.</p><div class="orders">${rows}</div>`;
}
