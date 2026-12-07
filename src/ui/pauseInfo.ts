// Right side of the pause menu (menu design P, user 07.12.): the current building with one card per section and its
// progress, the open Meisterrollen and the play time of this building. Only what the game already tracks.
import type { BuildingPlan } from '../game/blueprint';

export interface PauseInfoInput {
  plan: BuildingPlan;
  buildings: number; // number of buildings of the castle
  placed: boolean[]; // placed blocks of this building
  active: number; // index of the section being built
  rolls: number;
  time: string; // play time of this building, already formatted
}

export function pauseInfo(p: PauseInfoInput): string {
  const done = p.placed.filter(Boolean).length;
  const last = p.plan.sections.length - 1;
  const cards = p.plan.sections.map((s, i) => {
    const total = s.to - s.from + 1;
    const n = p.placed.slice(s.from, s.to + 1).filter(Boolean).length;
    const reward = i === last ? '1 Meisterrolle und der Zunftbrief' : '1 Meisterrolle';
    return `<div class="sec${i === p.active ? ' now' : ''}"><div class="sec-head"><b>Abschnitt ${i + 1} · ${s.name}</b><span>${n} / ${total}</span></div>`
      + `<div class="pbar"><div style="width:${Math.round((n / total) * 100)}%"></div></div><small>Belohnung: ${reward}</small></div>`;
  }).join('');
  const rolls = p.rolls === 1 ? '1 Meisterrolle offen' : `${p.rolls} Meisterrollen offen`;
  return `<div class="pinfo-head"><b>${p.plan.name}</b><span>Gebäude ${p.plan.number} von ${p.buildings} · ${done} / ${p.placed.length} Steine</span></div>`
    + `<div class="pinfo-cols"><div class="pinfo-secs">${cards}</div><div class="pinfo-side">`
    + `<div class="paper"><h3>Meisterrollen</h3><p>${rolls}</p><small>Einlösen im Skillbaum der Bauhütte</small></div>`
    + `<div class="paper"><h3>Dieses Gebäude</h3><div class="kv"><span>Gespielt</span><b>${p.time}</b></div></div>`
    + `</div></div>`;
}
