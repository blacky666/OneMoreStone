import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Castle } from './blueprint';
import { Construction } from './construction';
import { Resources } from './resources';
import { clearSave, readSave, writeSave, type SaveData } from './save';
import { Team } from './team';

const memory = (): Storage => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) } as Storage;
};
const castle = JSON.parse(readFileSync('public/castle.json', 'utf8')) as Castle;

describe('save game v2', () => {
  const res = new Resources(castle);
  res.layout(1, () => false);
  const data: SaveData = { v: 2, construction: new Construction(castle).encode(), team: new Team().toJSON(), resources: res.encode(), lanterns: [1, 2, 0], savedAt: 1 };

  it('round trip', () => {
    const s = memory();
    expect(readSave(s)).toBeNull();
    writeSave(data, s);
    expect(readSave(s)).toEqual(data);
    clearSave(s);
    expect(readSave(s)).toBeNull();
  });

  it('ignores a v1 save under the old key and a v:1 record under the new key', () => {
    const s = memory();
    s.setItem('onemorestone-save-v1', JSON.stringify({ v: 1, building: 'smithy', placed: '01', team: {}, pile: 0, lanterns: [], savedAt: 1 }));
    expect(readSave(s)).toBeNull();
    s.setItem('onemorestone-save-v2', JSON.stringify({ v: 1, placed: '01' }));
    expect(readSave(s)).toBeNull();
  });

  it('survives broken JSON and missing fields', () => {
    const s = memory();
    s.setItem('onemorestone-save-v2', '{');
    expect(readSave(s)).toBeNull();
    s.setItem('onemorestone-save-v2', JSON.stringify({ v: 2, construction: '1|', team: null }));
    expect(readSave(s)).toBeNull();
  });

  it('writing removes the old v1 key', () => {
    const s = memory();
    s.setItem('onemorestone-save-v1', '{}');
    writeSave(data, s);
    expect(s.getItem('onemorestone-save-v1')).toBeNull();
  });
});
