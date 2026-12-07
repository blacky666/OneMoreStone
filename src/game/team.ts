// What the team owns together (host decides in co-op, stored in the save game): gold, Meisterrollen, Zunftbriefe,
// stat levels, tool tiers and learnt skills. Numbers from the concept (Konzept rev 171, "Gold, Werte-Upgrades und
// Balancing") are TESTWERTE in config.ts.
import { ORDERS, STAT_DEFS, TUNING } from '../config';
import { orderReward, tiersReached } from './orders';
import { NEW_MATERIALS, type MaterialId } from './blueprint';
import { skillById, skillOpen, type StatId } from './skills';

export type StatTrack = (typeof STAT_DEFS)[number]['id'];
export type ToolId = 'pick' | 'axe';

// Each tool in three qualities (Einfach at unlock, Verstärkt from 50 % of the material's building, Meisterlich after
// it). `material` = the building whose material the tool mines.
export const TOOLS: { id: ToolId; names: [string, string, string]; material: number }[] = [
  { id: 'pick', names: ['Holzhacke', 'Steinhacke', 'Meisterhacke'], material: 1 },
  { id: 'axe', names: ['Einfache Axt', 'Verstärkte Axt', 'Meisterliche Axt'], material: 2 },
];

export interface BuildContext {
  building: number;
  share(b: number): number;
}

export function toolTierOpen(tool: ToolId, tier: 1 | 2, c: BuildContext): boolean {
  const b = TOOLS.find((t) => t.id === tool)!.material;
  return tier === 1 ? c.share(b) >= 0.5 : c.share(b) >= 1;
}

export interface TeamJson {
  gold: number;
  rolls: number;
  letters: number;
  levels: Record<string, number>;
  tools: Record<string, number>;
  skills: string[];
  finds?: number; // luck finds so far (saves before rev 203 lack it)
  splinters?: number;
  chestStreak?: number; // empty chests in a row (saves before 07.12. lack it)
  counters?: Record<string, number>; // Auftragsbuch
  claimed?: Record<string, number>;
  times?: Record<number, number>; // active play seconds per building (measured for the concept's target times)
}

// Walking speed factor while carrying (Konzept rev 239 "Beladen laufen"): full speed up to half the capacity, then
// linearly slower down to -carrySlow at full load; "Leichter Schritt" cancels it.
export function loadFactor(load: number, capacity: number, lightStep: boolean): number {
  const half = capacity / 2;
  if (lightStep || capacity <= 0 || load <= half) return 1;
  return 1 - TUNING.carrySlow * Math.min(1, (load - half) / half);
}

// Seconds as "m:ss min" (rounded to whole seconds).
export function playTime(s: number): string {
  const t = Math.round(s);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} min`;
}

export class Team {
  gold = 0;
  times: Record<number, number> = {};
  rolls = 0;
  letters = 0; // Zunftbriefe = finished buildings
  levels: Record<string, number> = {};
  tools: Record<string, number> = {};
  skills: string[] = [];
  finds = 0;
  splinters = 0; // Rollen-Splitter towards the next Meisterrolle
  chestStreak = 0; // empty chests since the last splinter (pity, concept rev 239)
  counters: Record<string, number> = {}; // Auftragsbuch: stones placed, mined, planks, Meisterrollen, metres walked ...
  claimed: Record<string, number> = {}; // Auftragsbuch: tiers claimed per task

  static from(j: TeamJson): Team {
    const t = new Team();
    t.gold = j.gold;
    t.rolls = j.rolls;
    t.letters = j.letters;
    t.levels = { ...j.levels };
    t.tools = { ...j.tools };
    t.skills = [...j.skills];
    t.finds = j.finds ?? 0;
    t.splinters = j.splinters ?? 0;
    t.chestStreak = j.chestStreak ?? 0;
    t.counters = { ...(j.counters ?? {}) };
    t.claimed = { ...(j.claimed ?? {}) };
    t.times = { ...(j.times ?? {}) };
    return t;
  }

  toJSON(): TeamJson {
    return { gold: this.gold, rolls: this.rolls, letters: this.letters, levels: { ...this.levels }, tools: { ...this.tools }, skills: [...this.skills], finds: this.finds, splinters: this.splinters, chestStreak: this.chestStreak, counters: { ...this.counters }, claimed: { ...this.claimed }, times: { ...this.times } };
  }

  addTime(building: number, dt: number): void {
    this.times[building] = (this.times[building] ?? 0) + dt;
  }

  level(id: string): number {
    return this.levels[id] ?? 0;
  }

  tool(id: ToolId): number {
    return this.tools[id] ?? 0;
  }

  has(skill: string): boolean {
    return this.skills.includes(skill);
  }

  // Strikes per stone (pick) or log (axe): Schlagkraft strikes, divided by the tool tier speed and the mining-speed
  // skills, rounded up, at least 1.
  strikes(tool: ToolId): number {
    return Math.max(1, Math.ceil(this.stat('strike') / (TUNING.toolSpeed ** this.tool(tool) * this.stat('mineSpeed')) - 1e-9));
  }

  statCost(id: StatTrack): number {
    const d = STAT_DEFS.find((x) => x.id === id)!;
    return d.baseCost * d.rate ** this.level(id) * (this.has('feilschen') ? 0.9 : 1);
  }

  buyStat(id: StatTrack): boolean {
    if (id === 'strike' && this.stat('strike') <= 1) return false; // already one strike per stone
    const cost = this.statCost(id);
    if (this.gold < cost) return false;
    this.gold -= cost;
    this.levels[id] = this.level(id) + 1;
    return true;
  }

  // Price of the next tier, -1 at the top.
  // A luck find while mining: every 10th is a Rollen-Splitter, 5 of them make a Meisterrolle ('roll'); the others are
  // gems (bonus gold, paid by the caller).
  find(): 'gem' | 'splinter' | 'roll' {
    this.finds++;
    if (this.finds % TUNING.splinterEvery !== 0) return 'gem';
    return this.addSplinter();
  }

  // One Rollen-Splitter (a find or a chest); 5 of them make a Meisterrolle.
  addSplinter(): 'splinter' | 'roll' {
    this.splinters++;
    if (this.splinters < TUNING.splintersPerRoll) return 'splinter';
    this.splinters -= TUNING.splintersPerRoll;
    this.gainRoll();
    return 'roll';
  }

  // A Meisterrolle (section, five splinters); counted for the Auftragsbuch.
  gainRoll(): void {
    this.rolls++;
    this.count('rolls');
  }

  count(id: string, n = 1): void {
    this.counters[id] = (this.counters[id] ?? 0) + n;
  }

  // Auftragsbuch count of a task (finds are the luck finds themselves)
  progress(id: string): number {
    return id === 'finds' ? this.finds : (this.counters[id] ?? 0);
  }

  // Claims the next reached tier of a task; null if there is none.
  claimOrder(id: string, wage: number): { gold: number; splinter: boolean } | null {
    const o = ORDERS.find((x) => x.id === id);
    if (!o) return null;
    const k = (this.claimed[id] ?? 0) + 1;
    if (tiersReached(o, this.progress(id)) < k) return null;
    this.claimed[id] = k;
    const r = orderReward(o, k, wage);
    this.gold += r.gold;
    if (r.splinter) this.addSplinter();
    return r;
  }

  toolCost(id: ToolId): number {
    const f = TUNING.toolCost[this.tool(id)];
    return f === undefined ? -1 : f * wage(TOOLS.find((t) => t.id === id)!.material);
  }

  buyTool(id: ToolId, open: boolean): boolean {
    const cost = this.toolCost(id);
    if (!open || cost < 0 || this.gold < cost) return false;
    this.gold -= cost;
    this.tools[id] = this.tool(id) + 1;
    return true;
  }

  canBuySkill(id: string, building: number): boolean {
    const s = skillById(id);
    return !!s && !this.has(id) && this.rolls >= s.cost && skillOpen(id, this.skills, building);
  }

  buySkill(id: string, building: number): boolean {
    if (!this.canBuySkill(id, building)) return false;
    this.rolls -= skillById(id)!.cost;
    this.skills.push(id);
    return true;
  }

  // Stat value: base from the level, then the skills (additive first, then multiplicative).
  stat(id: StatId): number {
    let base: number;
    switch (id) {
      case 'strike':
        base = Math.max(1, TUNING.strikeBase - this.level('strike'));
        break;
      case 'carry':
        base = TUNING.carryCapacity + this.level('carry');
        break;
      case 'move':
        base = TUNING.moveSpeed * Math.min(TUNING.moveCap, 1 + 0.05 * this.level('move'));
        break;
      case 'place':
        base = Math.max(TUNING.placeMin, TUNING.placeTime * 0.95 ** this.level('place'));
        break;
      case 'goldYield':
        base = 1 + 0.1 * this.level('goldYield');
        break;
      case 'luck':
        base = 0.01 * this.level('luck');
        break;
      case 'doubleYield':
        base = 0;
        break;
      default:
        base = 1; // mineSpeed, goldMul
    }
    let add = 0;
    let mul = 1;
    for (const sid of this.skills) {
      const e = skillById(sid)?.effect;
      if (!e || !('stat' in e) || e.stat !== id) continue;
      add += e.add ?? 0;
      mul *= e.mul ?? 1;
    }
    const v = (base + add) * mul;
    return id === 'place' ? Math.max(TUNING.placeMin, v) : v;
  }
}

// Baulohn of a building: L_g = 1.5^(g−1).
export function wage(building: number): number {
  return 1.5 ** (building - 1);
}

// Gold for one placed block: L_g · F_m · (1 + 0.1·L_Goldertrag) · B · (1 + 0.05·R) with L_g = 1.5^(g−1), F_m = 2 for
// the building's new material, B = product of the gold skills, R = 0 (no prestige yet). Not rounded: the purse keeps
// fractions, the HUD shows whole gold.
export function goldForBlock(building: number, m: MaterialId, team: Team): number {
  const fm = NEW_MATERIALS[building]?.includes(m) ? 2 : 1;
  return wage(building) * fm * team.stat('goldYield') * team.stat('goldMul');
}
