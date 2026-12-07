// The Zunftbrief window after the finish flight (menu design P): which building is done, how long it took, what the
// letter unlocks and which building comes next. Only what the game already knows.
export interface LetterCardInput {
  name: string;
  number: number;
  time: string; // build time, already formatted
  unlock: string;
  next: string | null; // name of the next building, null after the last
}

export function letterCard(p: LetterCardInput): string {
  return `<b class="letter-name">${p.name}</b><span class="letter-sub">Gebäude ${p.number} fertig</span>`
    + `<div class="kv"><span>Gebaut in</span><b>${p.time}</b></div>`
    + `<p class="letter-unlock">${p.unlock}</p>`
    + (p.next ? `<small>Als Nächstes: ${p.next}</small>` : '');
}
