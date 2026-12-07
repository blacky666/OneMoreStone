import { describe, expect, it } from 'vitest';
import { BGM, trackLabel, wrapTrack } from './playlist';

describe('background music playlist', () => {
  it('has the 30 tracks in order, with readable names (user 07.12.: 15 new ones)', () => {
    expect(BGM).toHaveLength(30);
    expect(BGM[0].name).toBe('Morning Meadow');
    expect(BGM[1].name).toBe('Tea by the Tower');
    expect(BGM[2].name).toBe('Clouds over the Quarry');
    expect(BGM[14].name).toBe('Starlit Courtyard');
    expect(BGM[0].file).toBe('audio/bgm/01-morning-meadow.mp3');
    expect(BGM[15].name).toBe('Sunny Side Reggae');
    expect(BGM[23].name).toBe('Jangle and Mortar');
    expect(BGM[24].name).toBe('Rock and Roll Rooftops');
    expect(BGM[29].name).toBe('Surfside Sandcastles');
    expect(BGM[29].file).toBe('audio/bgm/30-surfside-sandcastles.mp3');
  });

  it('wraps around when skipping past either end', () => {
    expect(wrapTrack(30)).toBe(0);
    expect(wrapTrack(-1)).toBe(29);
    expect(wrapTrack(3)).toBe(3);
  });

  it('shows "1 / 30 – name"', () => {
    expect(trackLabel(0)).toBe('1 / 30 – Morning Meadow');
  });
});
