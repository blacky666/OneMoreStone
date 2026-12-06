// Progress over all buildings of the castle: which blocks are placed, which building is current and which section is
// active. Placing follows the user's rule (06.12.): in the active section, per carried material the next
// TUNING.placeWindow free blocks in building order can be set. Replaces the Unreal-style BuildState.
import { TUNING } from '../config';
import { carryAs, type Castle, type MaterialId } from './blueprint';

export interface PlaceEvent {
  section: boolean; // this block finished a section (one Meisterrolle)
  building: boolean; // ... and the building (one Zunftbrief)
}

export class Construction {
  building = 1; // current building, 1-based
  private done: boolean[][];

  constructor(readonly castle: Castle) {
    this.done = castle.buildings.map((b) => b.blocks.map(() => false));
  }

  private plan(b: number) {
    return this.castle.buildings[b - 1];
  }

  placed(b: number): boolean[] {
    return this.done[b - 1] ?? [];
  }

  isPlaced(b: number, i: number): boolean {
    return this.done[b - 1]?.[i] === true;
  }

  count(b: number): number {
    return this.placed(b).filter(Boolean).length;
  }

  share(b: number): number {
    const p = this.placed(b);
    return p.length ? this.count(b) / p.length : 0;
  }

  complete(b: number): boolean {
    const p = this.placed(b);
    return p.length > 0 && p.every(Boolean);
  }

  // Index of the first section with a free block (sections.length when complete).
  activeSection(b: number): number {
    const plan = this.plan(b);
    if (!plan) return 0;
    const p = this.placed(b);
    const k = plan.sections.findIndex((s) => p.slice(s.from, s.to + 1).some((x) => !x));
    return k < 0 ? plan.sections.length : k;
  }

  locked(): boolean {
    return this.building > TUNING.lastBuilding || this.building > this.castle.buildings.length;
  }

  // Block indices of the current building that can be set with material m (carried material, see carryAs).
  placeable(m: MaterialId): number[] {
    if (this.locked()) return [];
    const plan = this.plan(this.building);
    const sec = plan.sections[this.activeSection(this.building)];
    if (!sec) return [];
    const p = this.placed(this.building);
    const want = carryAs(m);
    const out: number[] = [];
    for (let i = sec.from; i <= sec.to && out.length < TUNING.placeWindow; i++) if (!p[i] && carryAs(plan.blocks[i].m) === want) out.push(i);
    return out;
  }

  // Carried materials the active section still needs, in building order of their first free block.
  neededMaterials(): MaterialId[] {
    if (this.locked()) return [];
    const plan = this.plan(this.building);
    const sec = plan.sections[this.activeSection(this.building)];
    if (!sec) return [];
    const p = this.placed(this.building);
    const out: MaterialId[] = [];
    for (let i = sec.from; i <= sec.to; i++) {
      const m = carryAs(plan.blocks[i].m);
      if (!p[i] && !out.includes(m)) out.push(m);
    }
    return out;
  }

  place(i: number): PlaceEvent | null {
    if (this.locked()) return null;
    const b = this.building;
    const block = this.plan(b).blocks[i];
    if (!block || !this.placeable(block.m).includes(i)) return null;
    const before = this.activeSection(b);
    this.done[b - 1][i] = true;
    const section = this.activeSection(b) !== before;
    const building = this.complete(b);
    if (building) this.building++;
    return { section, building };
  }

  // Takes over another state (save game, host state) so that views holding this object stay valid.
  assign(o: Construction): void {
    this.building = o.building;
    this.done = o.done.map((p) => [...p]);
  }

  // Test menu: the current building to the given share (in building order).
  buildTo(share: number): void {
    const p = this.placed(this.building);
    const n = Math.round(Math.min(1, Math.max(0, share)) * p.length);
    p.fill(false);
    for (let i = 0; i < n; i++) p[i] = true;
    if (n === p.length && n > 0) this.building++;
  }

  completeCurrent(): void {
    if (this.building > this.castle.buildings.length) return;
    this.placed(this.building).fill(true);
    this.building++;
  }

  // "<building>|<bits of building 1>|<bits of building 2>|..." with bits as '0'/'1'; unbuilt buildings stay empty.
  encode(): string {
    return [String(this.building), ...this.done.map((p) => (p.some(Boolean) ? p.map((x) => (x ? '1' : '0')).join('') : ''))].join('|');
  }

  // Whether an encoded progress fits these blueprints (a save from older blueprints does not).
  static fits(castle: Castle, s: unknown): boolean {
    const parts = typeof s === 'string' ? s.split('|') : [];
    const b = Number(parts[0]);
    if (parts.length !== castle.buildings.length + 1 || !Number.isInteger(b) || b < 1 || b > castle.buildings.length + 1) return false;
    return castle.buildings.every((plan, k) => !parts[k + 1] || parts[k + 1].length === plan.blocks.length);
  }

  static decode(castle: Castle, s: string): Construction {
    const c = new Construction(castle);
    if (!Construction.fits(castle, s)) return c;
    const parts = s.split('|');
    for (let k = 0; k < castle.buildings.length; k++) {
      const bits = parts[k + 1];
      for (let i = 0; i < bits.length; i++) c.done[k][i] = bits[i] === '1';
    }
    c.building = Number(parts[0]);
    return c;
  }
}
