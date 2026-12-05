// What the team owns together: one purse (gold, Meisterrollen), upgrade levels, bought skills. Shared in co-op (the
// host decides), stored in the save game. Port of FOMSTeamProgress and DA_Tuning from the Unreal prototype
// (archiv/unreal/projekt/Source/OneMoreStone/Core/OMSTeamProgress.cpp, Tools/Scripts/build_tuning.py).
// Every number below is a TESTWERT except carry level 0 = 3 stones and the pickaxe tier names (user values).

export type Stat = 'hits' | 'carry' | 'barrow' | 'scaffold' | 'move' | 'place' | 'helper' | 'climb' | 'goldMul';

export interface Upgrade {
  id: string;
  name: string;
  stat: Stat;
  baseCost: number;
  rate: number;
  values: number[]; // stat value per level, index 0 = what you start with
  levelNames?: string[];
}

export const UPGRADES: Upgrade[] = [
  { id: 'pickaxe', name: 'Hacke', stat: 'hits', baseCost: 15, rate: 3.0, values: [8, 6, 4, 3], levelNames: ['Holz', 'Feuerstein', 'Eisen', 'Stahl'] },
  { id: 'carry', name: 'Tragkraft', stat: 'carry', baseCost: 10, rate: 1.8, values: [3, 4, 5, 6] },
  { id: 'move', name: 'Lauftempo', stat: 'move', baseCost: 12, rate: 1.8, values: [5.0, 5.5, 6.0, 6.5] },
  { id: 'place', name: 'Setz-Tempo', stat: 'place', baseCost: 12, rate: 1.8, values: [1.0, 0.8, 0.6, 0.45] },
  { id: 'helper', name: 'Steinbrecher-Geselle', stat: 'helper', baseCost: 50, rate: 2.2, values: [0, 12, 9, 6], levelNames: ['kein', 'Geselle', 'fleißiger Geselle', 'Meistergeselle'] },
  { id: 'barrow', name: 'Schubkarren', stat: 'barrow', baseCost: 60, rate: 2.0, values: [0, 12, 18], levelNames: ['kein', 'Schubkarren', 'großer Schubkarren'] },
  { id: 'scaffold', name: 'Gerüst', stat: 'scaffold', baseCost: 80, rate: 1.0, values: [0, 1], levelNames: ['kein', 'Gerüst'] },
];

export interface Skill {
  id: string;
  parent: string | null;
  name: string;
  branch: 'Steinbruch' | 'Bau' | 'Handel';
  cost: number; // Meisterrollen
  stat: Stat;
  value: number;
  mul: boolean; // multiplicative, else additive
  text: string; // effect for the tooltip
}

export const SKILLS: Skill[] = [
  { id: 'quarryHits', parent: null, name: 'Kräftiger Schlag', branch: 'Steinbruch', cost: 1, stat: 'hits', value: -1, mul: false, text: '1 Schlag weniger pro Stein' },
  { id: 'helperPace', parent: 'quarryHits', name: 'Antreiber', branch: 'Steinbruch', cost: 2, stat: 'helper', value: 0.8, mul: true, text: 'Geselle 20 % schneller' },
  { id: 'masterBlow', parent: 'helperPace', name: 'Meisterhieb', branch: 'Steinbruch', cost: 3, stat: 'hits', value: -1, mul: false, text: '1 Schlag weniger pro Stein' },
  { id: 'fastHands', parent: null, name: 'Flinke Hände', branch: 'Bau', cost: 1, stat: 'place', value: 0.8, mul: true, text: 'Setzen 20 % schneller' },
  { id: 'climber', parent: 'fastHands', name: 'Kletterer', branch: 'Bau', cost: 2, stat: 'climb', value: 1.25, mul: true, text: 'Klettern 25 % schneller' },
  { id: 'strongBack', parent: 'climber', name: 'Starker Rücken', branch: 'Bau', cost: 3, stat: 'carry', value: 1, mul: false, text: '1 Stein mehr tragen' },
  { id: 'haggle', parent: null, name: 'Feilschen', branch: 'Handel', cost: 1, stat: 'goldMul', value: 0.25, mul: false, text: '+25 % Gold pro Stein' },
  { id: 'masterTrade', parent: 'haggle', name: 'Meisterlohn', branch: 'Handel', cost: 2, stat: 'goldMul', value: 0.25, mul: false, text: '+25 % Gold pro Stein' },
  { id: 'guildWage', parent: 'masterTrade', name: 'Zunftlohn', branch: 'Handel', cost: 3, stat: 'goldMul', value: 0.25, mul: false, text: '+25 % Gold pro Stein' },
];

// Stats without an upgrade track start here (DA_Tuning "Base.*").
const BASE: Partial<Record<Stat, number>> = { climb: 2.0, goldMul: 1.0 };

export function upgradeCost(id: string, level: number): number {
  const u = UPGRADES.find((x) => x.id === id)!;
  return Math.round(u.baseCost * u.rate ** level);
}

export interface ProgressJson {
  gold: number;
  rolls: number;
  levels: Record<string, number>;
  skills: string[];
}

export class TeamProgress {
  gold = 0;
  rolls = 0;
  levels: Record<string, number> = {};
  skills: string[] = [];

  static from(j: ProgressJson): TeamProgress {
    const p = new TeamProgress();
    p.gold = j.gold;
    p.rolls = j.rolls;
    p.levels = { ...j.levels };
    p.skills = [...j.skills];
    return p;
  }

  toJSON(): ProgressJson {
    return { gold: this.gold, rolls: this.rolls, levels: { ...this.levels }, skills: [...this.skills] };
  }

  level(id: string): number {
    return this.levels[id] ?? 0;
  }

  // Cost of the next level, -1 at the last level.
  nextCost(id: string): number {
    const u = UPGRADES.find((x) => x.id === id);
    if (!u) return -1;
    const l = this.level(id);
    return l >= u.values.length - 1 ? -1 : upgradeCost(id, l);
  }

  buyUpgrade(id: string): boolean {
    const cost = this.nextCost(id);
    if (cost < 0 || this.gold < cost) return false;
    this.gold -= cost;
    this.levels[id] = this.level(id) + 1;
    return true;
  }

  has(skill: string): boolean {
    return this.skills.includes(skill);
  }

  canBuySkill(id: string): boolean {
    const s = SKILLS.find((x) => x.id === id);
    return !!s && !this.has(id) && this.rolls >= s.cost && (s.parent === null || this.has(s.parent));
  }

  buySkill(id: string): boolean {
    if (!this.canBuySkill(id)) return false;
    this.rolls -= SKILLS.find((x) => x.id === id)!.cost;
    this.skills.push(id);
    return true;
  }

  // Track value at its level (or the base value), then skills: additive first, then multiplicative.
  stat(stat: Stat): number {
    const u = UPGRADES.find((x) => x.stat === stat);
    return this.withSkills(stat, u ? u.values[Math.min(this.level(u.id), u.values.length - 1)] : (BASE[stat] ?? 0));
  }

  // The stat at a given level of a track with all bought skills (for "before -> after" in the shop).
  statAtLevel(id: string, level: number): number {
    const u = UPGRADES.find((x) => x.id === id)!;
    return this.withSkills(u.stat, u.values[Math.min(level, u.values.length - 1)]);
  }

  private withSkills(stat: Stat, base: number): number {
    let add = 0;
    let mul = 1;
    for (const id of this.skills) {
      const s = SKILLS.find((x) => x.id === id);
      if (!s || s.stat !== stat) continue;
      if (s.mul) mul *= s.value;
      else add += s.value;
    }
    // "no helper" stays 0 whatever the skills say
    if (stat === 'helper' && base === 0) return 0;
    return (base + add) * mul;
  }
}
