// One save slot in the browser (localStorage), written by the host: autosave every TUNING.autosave seconds and when
// the page is left. Same content as the Unreal UOMSSaveGame: team progress, placed stones, the heap, lantern spots.
import type { ProgressJson } from './progress';

export interface SaveData {
  v: 1;
  building: string; // building name, a save of another building is ignored
  placed: string; // "0101..." per slot
  team: ProgressJson;
  pile: number;
  lanterns: number[]; // x, z, yaw per lantern
  savedAt: number; // ms since epoch
}

const KEY = 'onemorestone-save-v1';

export function readSave(storage: Pick<Storage, 'getItem'> = localStorage): SaveData | null {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as SaveData;
    return d.v === 1 && typeof d.placed === 'string' && d.team ? d : null;
  } catch {
    return null;
  }
}

export function writeSave(d: SaveData, storage: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    storage.setItem(KEY, JSON.stringify(d));
  } catch (e) {
    console.warn('save failed', e);
  }
}

export function clearSave(storage: Pick<Storage, 'removeItem'> = localStorage): void {
  storage.removeItem(KEY);
}
