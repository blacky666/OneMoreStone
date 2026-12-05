import { describe, expect, it } from 'vitest';
import { CHEAT_GROUPS, cheatsEnabled } from './cheats';

describe('cheats', () => {
  it('are only enabled with the right code in the URL', () => {
    expect(cheatsEnabled('?cheat=steinmetz')).toBe(true);
    expect(cheatsEnabled('?room=ABCDE&host&cheat=steinmetz')).toBe(true);
    expect(cheatsEnabled('?cheat=falsch')).toBe(false);
    expect(cheatsEnabled('?room=ABCDE')).toBe(false);
  });

  it('offers the commands of the Unreal test menu that exist in the web version', () => {
    const commands = CHEAT_GROUPS.flatMap((g) => g.entries.map((e) => e.command));
    for (const c of ['Gold', 'Rolls', 'FillHands', 'FillPiles', 'Build', 'ResetLevel', 'MaxUpgrades', 'ResetProgress', 'Speed', 'ToQuarry', 'ToSite']) {
      expect(commands).toContain(c);
    }
  });
});
