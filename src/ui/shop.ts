// The Bauhütte window (concept "Werte-Upgrades", "Werkzeuge", "Skillbaum"): tab "Werte & Werkzeuge" (six stats, two
// tools in three qualities) and tab "Skillbaum" (4 guilds × 5 tiers, paid with Meisterrollen). Buying goes through
// callbacks (the host decides in co-op).
import { orderBookHtml } from './orderBook';
import { STAT_DEFS } from '../config';
import { SKILLS, TIER_FROM_BUILDING, skillOpen, type Guild, type StatId } from '../game/skills';
import { TOOLS, type StatTrack, type Team, type ToolId } from '../game/team';

const num = (v: number, digits = 1): string => v.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });

// Stat value as the player reads it.
export function statText(id: StatTrack | StatId, v: number): string {
  switch (id) {
    case 'strike':
      return Math.round(v) === 1 ? '1 Schlag pro Stein' : `${Math.round(v)} Schläge pro Stein`;
    case 'carry':
      return `${Math.round(v)} Trageinheiten`;
    case 'move':
      return `${num(v)} m/s`;
    case 'place':
      return `${num(v, 2)} s pro Setzen`;
    case 'goldYield':
      return `× ${num(v, 2)} Gold`;
    case 'luck':
      return `${Math.round(v * 100)} % Fundchance`;
    default:
      return num(v, 2);
  }
}

export function toolLockReason(tool: ToolId, tier: 1 | 2, buildingName: (b: number) => string): string {
  const b = TOOLS.find((t) => t.id === tool)!.material;
  return tier === 1 ? `ab 50 % der ${buildingName(b)}` : `nach der ${buildingName(b)}`;
}

export interface ShopContext {
  building: number; // current building (skill tiers)
  toolOpen(tool: ToolId, tier: 1 | 2): boolean;
  toolUsable(tool: ToolId): boolean; // the axe needs the Zunftbrief of the Feldsteinmauer
  buildingName(b: number): string;
}

const GUILDS: Guild[] = ['Steinmetze', 'Baumeister', 'Zahlmeister', 'Fuhrwesen'];

export type ShopTabId = 'upgrades' | 'skills' | 'orders';

export class Shop {
  readonly el: HTMLElement;
  private body: HTMLElement;
  private tab: ShopTabId = 'upgrades';
  isOpen = false;

  constructor(
    private team: () => Team,
    private ctx: () => ShopContext,
    private onBuyStat: (id: StatTrack) => void,
    private onBuyTool: (id: ToolId) => void,
    private onBuySkill: (id: string) => void,
    private onClaim: (id: string) => void = () => {},
    private wage: () => number = () => 1,
  ) {
    this.el = document.getElementById('shop')!;
    this.body = document.getElementById('shopBody')!;
    document.getElementById('shopClose')!.addEventListener('click', () => this.close());
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) this.close();
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-tab],[data-stat],[data-tool],[data-skill],[data-claim]');
      if (!t) return;
      if (t.dataset.tab) {
        this.tab = t.dataset.tab as typeof this.tab;
        this.render();
      } else if (t.dataset.stat) this.onBuyStat(t.dataset.stat as StatTrack);
      else if (t.dataset.tool) this.onBuyTool(t.dataset.tool as ToolId);
      else if (t.dataset.skill) this.onBuySkill(t.dataset.skill);
      else if (t.dataset.claim) this.onClaim(t.dataset.claim);
    });
    for (const type of ['pointerdown', 'mousedown', 'wheel'] as const) this.el.addEventListener(type, (e) => e.stopPropagation());
  }

  // tab: open on this tab (the boards inside the Bauhütte), otherwise the last one
  open(tab?: ShopTabId): void {
    if (tab) this.tab = tab;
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
    const t = this.team();
    document.querySelectorAll<HTMLElement>('#shop [data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === this.tab));
    document.getElementById('shopPurse')!.innerHTML = `<span>Gold <b>${Math.floor(t.gold + 1e-9)}</b></span><span>Meisterrollen <b>${t.rolls}</b></span><span>Zunftbriefe <b>${t.letters}</b></span>`;
    this.body.innerHTML = this.tab === 'upgrades' ? this.statsHtml(t) + this.toolsHtml(t) : this.tab === 'skills' ? this.skillsHtml(t) : orderBookHtml(t, this.wage());
  }

  private statsHtml(t: Team): string {
    return STAT_DEFS.map((d) => {
      const lvl = t.level(d.id);
      const now = statText(d.id, t.stat(d.id));
      const probe = Object.assign(Object.create(Object.getPrototypeOf(t)), t, { levels: { ...t.levels, [d.id]: lvl + 1 } }) as Team;
      const next = statText(d.id, probe.stat(d.id));
      const cost = Math.ceil(t.statCost(d.id));
      const capped = now === next;
      const effect = capped ? now : `${now} <span class="arrow">→</span> <b>${next}</b>`;
      const button = capped ? `<button class="buy" disabled>höchste Stufe</button>` : `<button class="buy" data-stat="${d.id}" ${t.gold < t.statCost(d.id) ? 'disabled' : ''}>${cost} Gold</button>`;
      return `<div class="row"><div class="name">${d.name}<small>Stufe ${lvl}</small></div><div class="effect">${effect}</div>${button}</div>`;
    }).join('');
  }

  private toolsHtml(t: Team): string {
    const c = this.ctx();
    return TOOLS.map((tool) => {
      const tier = t.tool(tool.id);
      const usable = c.toolUsable(tool.id);
      const cost = t.toolCost(tool.id);
      let effect: string;
      let button: string;
      if (!usable) {
        effect = 'kommt mit dem Zunftbrief der Feldsteinmauer';
        button = `<button class="buy" disabled>gesperrt</button>`;
      } else if (cost < 0) {
        effect = `${tool.names[tier]}: Abbau × ${num(1.5 ** tier, 2)}`;
        button = `<button class="buy" disabled>höchste Stufe</button>`;
      } else if (!c.toolOpen(tool.id, (tier + 1) as 1 | 2)) {
        effect = `${tool.names[tier]} <span class="arrow">→</span> ${tool.names[tier + 1]} <small>(${toolLockReason(tool.id, (tier + 1) as 1 | 2, c.buildingName)})</small>`;
        button = `<button class="buy" disabled>${cost} Gold</button>`;
      } else {
        effect = `${tool.names[tier]} <span class="arrow">→</span> <b>${tool.names[tier + 1]}</b> <small>(Abbau × ${num(1.5 ** (tier + 1), 2)})</small>`;
        button = `<button class="buy" data-tool="${tool.id}" ${t.gold < cost ? 'disabled' : ''}>${cost} Gold</button>`;
      }
      return `<div class="row${usable ? '' : ' soon'}"><div class="name">${tool.id === 'pick' ? 'Spitzhacke' : 'Axt'}<small>${tool.names[tier]}</small></div><div class="effect">${effect}</div>${button}</div>`;
    }).join('');
  }

  private skillsHtml(t: Team): string {
    const c = this.ctx();
    const cols = GUILDS.map((g) => {
      let html = `<div class="branch"><h3>${g}</h3>`;
      for (let tier = 1; tier <= 5; tier++) {
        const from = TIER_FROM_BUILDING[tier as 1 | 2 | 3 | 4 | 5];
        const closed = c.building < from;
        html += `<div class="tier${closed ? ' closed' : ''}">Stufe ${'I II III IV V'.split(' ')[tier - 1]}${closed ? ` · ab Gebäude ${from}` : ''}</div>`;
        for (const s of SKILLS.filter((x) => x.guild === g && x.tier === tier)) {
          const owned = t.has(s.id);
          const can = t.canBuySkill(s.id, c.building);
          const open = skillOpen(s.id, t.skills, c.building);
          const state = owned ? 'owned' : closed ? 'closed' : can ? 'can' : open ? 'poor' : 'locked';
          const label = owned ? 'gelernt' : closed ? `ab Gebäude ${from}` : !open ? 'erst eine Fähigkeit der Stufe davor' : `${s.cost} ${s.cost === 1 ? 'Meisterrolle' : 'Meisterrollen'}`;
          const later = s.implemented ? '' : '<span class="nlater">wirkt ab einer späteren Etappe</span>';
          html += `<button class="node ${state}" ${can ? `data-skill="${s.id}"` : 'disabled'}><span class="nname">${closed ? '?' : s.name}</span>${closed ? '' : `<span class="ntext">${s.text}</span>${later}`}<span class="ncost">${label}</span></button>`;
        }
      }
      return html + '</div>';
    });
    return `<p class="skillhint">Meisterrollen gibt es für jeden fertigen Bauabschnitt. Eine Stufe braucht eine Fähigkeit der Stufe davor in derselben Zunft.</p><div class="tree">${cols.join('')}</div>`;
  }
}
