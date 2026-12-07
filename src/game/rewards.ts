// The reward ladder (concept rev 239): "Reihe geschlossen" (bonus gold and a find chance per finished row of stones),
// chests at 25/50/75 % of each section (gold, a chance of a Rollen-Splitter, pity after 5 empty ones) and the three
// progress bars (next upgrade, next chest, next Meisterrolle). Pure rules; main.ts pays and shows them.
import { REWARDS } from '../config';
import type { BuildingPlan } from './blueprint';

// Rows of a building: per section, the stones in bands of height from the bottom up; thin layers are joined until a row
// has REWARDS.rowMin stones (user 07.12.), a thin rest at the top goes to the row below.
export function buildRows(plan: BuildingPlan): number[][] {
  const bottom = (i: number): number => plan.blocks[i].p[1] - plan.blocks[i].s[1] / 2;
  const rows: number[][] = [];
  for (const s of plan.sections) {
    const ids = Array.from({ length: s.to - s.from + 1 }, (_, k) => s.from + k).sort((a, b) => bottom(a) - bottom(b));
    const layers: number[][] = [];
    for (const i of ids) {
      const last = layers[layers.length - 1];
      if (last && bottom(i) - bottom(last[last.length - 1]) <= REWARDS.rowGap) last.push(i);
      else layers.push([i]);
    }
    const own: number[][] = [];
    let cur: number[] = [];
    for (const l of layers) {
      cur.push(...l);
      if (cur.length >= REWARDS.rowMin) {
        own.push(cur);
        cur = [];
      }
    }
    if (cur.length) {
      if (own.length) own[own.length - 1].push(...cur);
      else own.push(cur);
    }
    rows.push(...own.map((r) => r.sort((a, b) => a - b)));
  }
  return rows;
}

export function rowFindChance(luckLevel: number): number {
  return REWARDS.rowFind + REWARDS.rowFindPerLuck * luckLevel;
}

// Stone counts of the chest marks of a section (each once, 100 % is the Meisterrolle).
function chestCounts(total: number): number[] {
  return [...new Set(REWARDS.chestMarks.map((m) => Math.ceil(total * m - 1e-9)))].filter((c) => c > 0 && c < total);
}

// Chests reached when the section goes from `before` to `after` placed stones.
export function chestsCrossed(before: number, after: number, total: number): number {
  return chestCounts(total).filter((c) => before < c && after >= c).length;
}

export function openChest(roll: number, emptyStreak: number): { splinter: boolean; streak: number } {
  const splinter = emptyStreak >= REWARDS.chestPity || roll < REWARDS.chestSplinter;
  return { splinter, streak: splinter ? 0 : emptyStreak + 1 };
}

// Share of the way from the last mark to the next one (chest marks, then the end of the section).
export function nextChestShare(inSection: number, total: number): number {
  const marks = [0, ...chestCounts(total), total];
  for (let k = 1; k < marks.length; k++) if (inSection < marks[k]) return (inSection - marks[k - 1]) / (marks[k] - marks[k - 1]);
  return 1;
}

export interface BarsInput {
  gold: number;
  cheapest: number; // price of the cheapest stat upgrade
  inSection: number;
  sectionTotal: number;
}

export function progressBars(p: BarsInput): { upgrade: number; stage: number; roll: number } {
  return {
    upgrade: p.cheapest > 0 ? Math.min(1, p.gold / p.cheapest) : 1,
    stage: nextChestShare(p.inSection, p.sectionTotal),
    roll: p.sectionTotal > 0 ? p.inSection / p.sectionTotal : 0,
  };
}
