// One save slot in the browser (localStorage), written by the host: autosave every TUNING.autosave seconds and when
// the page is left. v2 = the concept's building model (construction of all buildings, team, mining sites and heaps,
// lantern spots). A v1 save (Unreal-style smithy) is not read; the old key is deleted on the first v2 save.
import type { ResourcesJson } from './resources';
import type { TeamJson } from './team';

export interface SaveData {
  v: 2;
  construction: string; // Construction.encode()
  team: TeamJson;
  resources: ResourcesJson;
  lanterns: number[]; // x, z, yaw per lantern
  savedAt: number; // ms since epoch
}

const KEY = 'onemorestone-save-v2';
const OLD_KEY = 'onemorestone-save-v1';

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;

export function readSave(storage: Pick<Storage, 'getItem'> = localStorage): SaveData | null {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as SaveData;
    const ok = isObj(d) && d.v === 2 && typeof d.construction === 'string' && isObj(d.team) && typeof d.team.gold === 'number' && isObj(d.resources) && Array.isArray(d.resources.nodes) && Array.isArray(d.resources.piles) && Array.isArray(d.lanterns);
    return ok ? d : null;
  } catch {
    return null;
  }
}

export function writeSave(d: SaveData, storage: Pick<Storage, 'setItem' | 'removeItem'> = localStorage): void {
  try {
    storage.setItem(KEY, JSON.stringify(d));
    storage.removeItem(OLD_KEY);
  } catch (e) {
    console.warn('save failed', e);
  }
}

export function clearSave(storage: Pick<Storage, 'removeItem'> = localStorage): void {
  storage.removeItem(KEY);
  storage.removeItem(OLD_KEY);
}
