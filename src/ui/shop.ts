// The Bauhütte window: tab "Werkzeuge & Verbesserungen" (one row per upgrade track: level, effect before -> after, cost,
// buy button) and tab "Skillbaum" (three branches of three nodes, paid with Meisterrollen). Port of SOMSShop and
// SOMSSkillTree from the Unreal prototype. Buying goes through callbacks (the host decides in co-op).
import { SKILLS, UPGRADES, type Stat, type TeamProgress } from '../game/progress';

const num = (v: number, digits = 1): string => v.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });

// Stat value as the player reads it.
export function statText(stat: Stat, v: number): string {
  switch (stat) {
    case 'hits':
      return `${Math.round(v)} Schläge pro Stein`;
    case 'carry':
      return `${Math.round(v)} Steine tragen`;
    case 'move':
      return `${num(v)} m/s`;
    case 'place':
      return `${num(v, 2)} s pro Stein`;
    case 'helper':
      return v > 0 ? `alle ${num(v)} s ein Stein` : 'kein Geselle';
    case 'barrow':
      return v > 0 ? `${Math.round(v)} Steine` : 'keine';
    case 'scaffold':
      return v > 0 ? 'Gerüst steht' : 'kein Gerüst';
    case 'climb':
      return `${num(v)} m/s klettern`;
    case 'goldMul':
      return `× ${num(v, 2)} Gold`;
  }
}

export class Shop {
  readonly el: HTMLElement;
  private body: HTMLElement;
  private tab: 'upgrades' | 'skills' = 'upgrades';
  isOpen = false;

  constructor(
    private progress: () => TeamProgress,
    private available: (upgradeId: string) => boolean, // tracks whose feature exists in this build
    private onBuyUpgrade: (id: string) => void,
    private onBuySkill: (id: string) => void,
  ) {
    this.el = document.getElementById('shop')!;
    this.body = document.getElementById('shopBody')!;
    document.getElementById('shopClose')!.addEventListener('click', () => this.close());
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) this.close();
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-tab],[data-buy],[data-skill]');
      if (!t) return;
      if (t.dataset.tab) {
        this.tab = t.dataset.tab as typeof this.tab;
        this.render();
      } else if (t.dataset.buy) this.onBuyUpgrade(t.dataset.buy);
      else if (t.dataset.skill) this.onBuySkill(t.dataset.skill);
    });
    for (const type of ['pointerdown', 'mousedown', 'wheel'] as const) this.el.addEventListener(type, (e) => e.stopPropagation());
  }

  open(): void {
    this.isOpen = true;
    this.el.classList.add('open');
    this.render();
  }

  close(): void {
    this.isOpen = false;
    this.el.classList.remove('open');
  }

  render(): void {
    if (!this.isOpen) return;
    const p = this.progress();
    document.querySelectorAll<HTMLElement>('#shop [data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === this.tab));
    document.getElementById('shopPurse')!.innerHTML = `<span>Gold <b>${Math.floor(p.gold + 1e-9)}</b></span><span>Meisterrollen <b>${p.rolls}</b></span>`;
    this.body.innerHTML = this.tab === 'upgrades' ? this.upgradesHtml(p) : this.skillsHtml(p);
  }

  private upgradesHtml(p: TeamProgress): string {
    return UPGRADES.map((u) => {
      const lvl = p.level(u.id);
      const max = u.values.length - 1;
      const levelName = u.levelNames ? `${u.levelNames[lvl]} · Stufe ${lvl} von ${max}` : `Stufe ${lvl} von ${max}`;
      const now = statText(u.stat, p.statAtLevel(u.id, lvl));
      const cost = p.nextCost(u.id);
      let effect: string;
      let button: string;
      if (!this.available(u.id)) {
        effect = now;
        button = `<button class="buy" disabled>kommt bald</button>`;
      } else if (cost < 0) {
        effect = now;
        button = `<button class="buy" disabled>höchste Stufe</button>`;
      } else {
        const next = statText(u.stat, p.statAtLevel(u.id, lvl + 1));
        const nextName = u.levelNames ? u.levelNames[lvl + 1] : `Stufe ${lvl + 1}`;
        effect = `${now} <span class="arrow">→</span> <b>${next}</b>${u.levelNames ? ` <small>(${nextName})</small>` : ''}`;
        button = `<button class="buy" data-buy="${u.id}" ${p.gold < cost ? 'disabled' : ''}>${cost} Gold</button>`;
      }
      return `<div class="row${this.available(u.id) ? '' : ' soon'}">
        <div class="name">${u.name}<small>${levelName}</small></div>
        <div class="effect">${effect}</div>
        ${button}
      </div>`;
    }).join('');
  }

  private skillsHtml(p: TeamProgress): string {
    const branches = ['Steinbruch', 'Bau', 'Handel'] as const;
    const cols = branches.map((b) => {
      const nodes = SKILLS.filter((s) => s.branch === b)
        .map((s) => {
          const owned = p.has(s.id);
          const can = p.canBuySkill(s.id);
          const locked = !owned && s.parent !== null && !p.has(s.parent);
          const state = owned ? 'owned' : can ? 'can' : locked ? 'locked' : 'poor';
          const label = owned ? 'gelernt' : locked ? 'erst den vorigen lernen' : `${s.cost} ${s.cost === 1 ? 'Meisterrolle' : 'Meisterrollen'}`;
          return `<button class="node ${state}" ${can ? `data-skill="${s.id}"` : 'disabled'}>
            <span class="nname">${s.name}</span><span class="ntext">${s.text}</span><span class="ncost">${label}</span>
          </button>`;
        })
        .join('<div class="link"></div>');
      return `<div class="branch"><h3>${b}</h3>${nodes}</div>`;
    });
    return `<p class="skillhint">Meisterrollen gibt es für jeden Bauabschnitt. Jeder Zweig wird von oben nach unten gelernt.</p><div class="tree">${cols.join('')}</div>`;
  }
}
