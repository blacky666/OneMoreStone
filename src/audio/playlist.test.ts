import { describe, expect, it } from 'vitest';
import { BGM, trackLabel, wrapTrack } from './playlist';

describe('background music playlist', () => {
  it('has the 15 tracks in order, with readable names', () => {
    expect(BGM).toHaveLength(15);
    expect(BGM[0].name).toBe('Morning Meadow');
    expect(BGM[1].name).toBe('Tea by the Tower');
    expect(BGM[2].name).toBe('Clouds over the Quarry');
    expect(BGM[14].name).toBe('Starlit Courtyard');
    expect(BGM[0].file).toBe('audio/bgm/01-morning-meadow.mp3');
  });

  it('wraps around when skipping past either end', () => {
    expect(wrapTrack(15)).toBe(0);
    expect(wrapTrack(-1)).toBe(14);
    expect(wrapTrack(3)).toBe(3);
  });

  it('shows "1 / 15 – name"', () => {
    expect(trackLabel(0)).toBe('1 / 15 – Morning Meadow');
  });
});
