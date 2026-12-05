import { describe, expect, it } from 'vitest';
import { CHEAT_GROUPS, CHEAT_HASH, cheatsEnabled } from './cheats';

describe('cheats', () => {
  it('are only enabled when the URL code matches the stored hash (the code itself is not in the repo)', async () => {
    const abc = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'; // sha256("abc")
    expect(await cheatsEnabled('?cheat=abc', abc)).toBe(true);
    expect(await cheatsEnabled('?room=ABCDE&host&cheat=abc', abc)).toBe(true);
    expect(await cheatsEnabled('?cheat=abd', abc)).toBe(false);
    expect(await cheatsEnabled('?room=ABCDE', abc)).toBe(false);
    expect(CHEAT_HASH).toMatch(/^[0-9a-f]{64}$/);
  });

  it('offers the commands of the Unreal test menu that exist in the web version', () => {
    const commands = CHEAT_GROUPS.flatMap((g) => g.entries.map((e) => e.command));
    for (const c of ['Gold', 'Rolls', 'FillHands', 'FillPiles', 'Build', 'ResetLevel', 'MaxUpgrades', 'ResetProgress', 'Speed', 'ToQuarry', 'ToSite']) {
      expect(commands).toContain(c);
    }
  });
});
