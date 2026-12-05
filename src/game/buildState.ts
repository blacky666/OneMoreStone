import { TUNING } from '../config';

// A building plan as written by archiv/unreal/projekt/Tools/Blender/build_<name>.py (metres, Blender axes, Z up).
export interface BuildingJson {
  name: string;
  stone_size: [number, number, number];
  segments: string[];
  slots: SlotJson[];
  docks: DockJson[];
}

export interface SlotJson {
  segment: number;
  pos: [number, number, number];
  axis_x: [number, number, number];
  axis_z: [number, number, number];
  scale: [number, number, number];
  course: number;
  supports: number[];
}

export interface DockJson {
  type: string;
  pos: [number, number, number];
  dir: [number, number, number];
  top_height: number;
  length: number;
}

// Which slots are placed. Same rules as FOMSBuildState in the Unreal prototype: a slot is placeable when it belongs to
// the active segment (the first one not complete) and all its supports are placed.
export class BuildState {
  readonly placed: boolean[];
  private activeSegment = 0;

  constructor(readonly building: BuildingJson) {
    this.placed = building.slots.map(() => false);
    this.advance();
  }

  get count(): number {
    return this.placed.filter(Boolean).length;
  }

  get total(): number {
    return this.placed.length;
  }

  get active(): number {
    return this.activeSegment;
  }

  get complete(): boolean {
    return this.count === this.total;
  }

  isPlaceable(slot: number): boolean {
    const s = this.building.slots[slot];
    if (!s || this.placed[slot] || s.segment !== this.activeSegment) return false;
    return s.supports.every((i) => this.placed[i]);
  }

  place(slot: number): boolean {
    if (!this.isPlaceable(slot)) return false;
    this.placed[slot] = true;
    this.advance();
    return true;
  }

  // Replaces the whole state (late joiner receives the host's list).
  load(placed: boolean[]): void {
    for (let i = 0; i < this.placed.length; i++) this.placed[i] = placed[i] === true;
    this.activeSegment = 0;
    this.advance();
  }

  // Test menu: start over and place the first placeable slot until the share of all stones is reached.
  buildTo(share: number): void {
    this.load([]);
    const n = Math.round(Math.min(1, Math.max(0, share)) * this.total);
    for (let k = 0; k < n; k++) {
      const next = this.placed.findIndex((_, i) => this.isPlaceable(i));
      if (next < 0) break;
      this.place(next);
    }
  }

  private advance(): void {
    const segs = this.building.segments.length;
    while (this.activeSegment < segs) {
      const open = this.building.slots.some((s, i) => s.segment === this.activeSegment && !this.placed[i]);
      if (open) return;
      this.activeSegment++;
    }
  }
}

// Gold for one placed stone: max(1, round(base * (1 + factor * min(course, cap)))).
// Not rounded (deviation from the Unreal int64 purse, 05.12.): with rounding a +25 % skill gave nothing on 1-gold
// stones ("upgrades without a noticeable effect" is an anti-goal). The purse keeps fractions, the HUD shows whole gold.
export function goldForStone(course: number, multiplier = 1): number {
  const counted = Math.min(course, TUNING.courseBonusCap);
  return TUNING.baseGold * (1 + TUNING.courseFactor * counted) * multiplier;
}

// Placed-stone counts that award a Meisterrolle: section k = round(first * growth^k); a rest below half a section
// joins the last one; the building's end is always a milestone (OMSEconomy::MilestoneThresholds).
export function milestones(total: number): number[] {
  const out: number[] = [];
  let sum = 0;
  for (let k = 0; sum < total; k++) {
    const len = Math.max(1, Math.round(TUNING.milestoneFirst * Math.pow(TUNING.milestoneGrowth, k)));
    if (total - (sum + len) < len * 0.5) {
      out.push(total);
      break;
    }
    sum += len;
    out.push(sum);
  }
  return out;
}
