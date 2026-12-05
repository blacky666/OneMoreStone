import { describe, expect, it } from 'vitest';
import { clearSave, readSave, writeSave, type SaveData } from './save';

const memory = (): Storage => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) } as Storage;
};

describe('save game', () => {
  const data: SaveData = { v: 1, building: 'smithy', placed: '0110', team: { gold: 12, rolls: 1, levels: { carry: 1 }, skills: ['haggle'] }, pile: 3, lanterns: [1, 2, 0], savedAt: 1 };

  it('writes and reads one slot', () => {
    const s = memory();
    expect(readSave(s)).toBeNull();
    writeSave(data, s);
    expect(readSave(s)).toEqual(data);
    clearSave(s);
    expect(readSave(s)).toBeNull();
  });

  it('ignores broken or foreign data', () => {
    const s = memory();
    s.setItem('onemorestone-save-v1', '{broken');
    expect(readSave(s)).toBeNull();
    s.setItem('onemorestone-save-v1', JSON.stringify({ v: 2 }));
    expect(readSave(s)).toBeNull();
  });
});
