import { describe, expect, it } from 'vitest';
import { joinCode } from './room';

describe('join code', () => {
  it('takes a bare room code, any case, with spaces around', () => {
    expect(joinCode('  qzjmp ')).toBe('QZJMP');
  });

  it('takes the code out of an invitation link', () => {
    expect(joinCode('https://blacky666.github.io/OneMoreStoneWeb/?room=ABCDE')).toBe('ABCDE');
    expect(joinCode('https://x.y/?day=0.4&room=fghjk&host')).toBe('FGHJK');
  });

  it('refuses anything else', () => {
    expect(joinCode('')).toBeNull();
    expect(joinCode('hallo welt')).toBeNull();
    expect(joinCode('AB')).toBeNull();
  });
});
