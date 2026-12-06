// Small rules around the player's hands that main.ts uses each frame (review fixes, stage 1).
import type { MaterialId } from './blueprint';

// Sawing at the saw horse goes on only while the player stands there and still holds logs.
export function sawKeepsGoing(o: { carryM: MaterialId | null; carried: number; atSaw: boolean }): boolean {
  return o.atSaw && o.carryM === 'holz' && o.carried > 0;
}

// Guest: one hands request (take, put, place, saw) at a time until the host answers; a lost answer frees it after
// `timeout` s so the guest never stays stuck.
export class Pending {
  busy = false;
  private left = 0;
  constructor(private timeout: number) {}
  start(): boolean {
    if (this.busy) return false;
    this.busy = true;
    this.left = this.timeout;
    return true;
  }
  done(): void {
    this.busy = false;
  }
  update(dt: number): void {
    if (!this.busy) return;
    this.left -= dt;
    if (this.left <= 0) this.busy = false;
  }
}
