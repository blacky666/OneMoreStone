// The finish flight (concept rev 239 "Abschlussfahrt"): when a building is done the camera circles it once in
// FINISH.duration s, starting from the current view and easing in and out; rockets go up from FINISH.fireworksFrom on.
// Pure timing here; main.ts drives the folio view with it and Effects draws the fireworks.
import { BLOCK, FINISH } from '../config';
import { footprint, type BuildingPlan } from './blueprint';

export class FinishFlight {
  t = 0;

  constructor(readonly building: number, readonly theta0: number) {}

  // Advances the flight; returns how many rockets go up in this step.
  update(dt: number): number {
    const before = this.t;
    this.t = Math.min(FINISH.duration, this.t + dt);
    const launched = (t: number): number =>
      t < FINISH.fireworksFrom ? 0 : Math.min(Math.floor((t - FINISH.fireworksFrom) / FINISH.rocketGap) + 1, Math.ceil((FINISH.duration - FINISH.fireworksFrom) / FINISH.rocketGap));
    return launched(this.t) - launched(before);
  }

  get theta(): number {
    const k = this.t / FINISH.duration;
    return this.theta0 + Math.PI * 2 * (0.5 - Math.cos(k * Math.PI) / 2); // ease in and out
  }

  get canSkip(): boolean {
    return this.t >= FINISH.skipAfter;
  }

  get done(): boolean {
    return this.t >= FINISH.duration;
  }
}

// Where the camera looks during the flight: middle of the footprint, half the building's height.
export function buildingCentre(plan: BuildingPlan, block = BLOCK): { x: number; y: number; z: number } {
  const r = footprint(plan);
  const s = block / BLOCK; // footprint() works in BLOCK units
  const top = Math.max(...plan.blocks.map((b) => (b.p[1] + b.s[1] / 2) * block));
  return { x: ((r.minX + r.maxX) / 2) * s, y: top / 2, z: ((r.minZ + r.maxZ) / 2) * s };
}
