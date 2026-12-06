// Test menu (port of SOMSCheatMenu / OMSCheats from the Unreal prototype). Only with ?cheat=<code> in the URL; then
// an icon top right (next to the multiplayer icon) and F1 open it. The host runs the commands; a guest sends them to
// the host, except the ones that only touch the own figure (hands, speed, teleport).
// Only the SHA-256 of the code is in the repo; the code itself is kept outside (user 05.12.).
export const CHEAT_HASH = '5d26b38d2e5d8a7d1ca893b512910bf8dccdb0e58e15e0c824fbecdf4d12c018';
export const CHEAT_PARAM = 'cheat';

export async function cheatsEnabled(search: string, hash = CHEAT_HASH): Promise<boolean> {
  const code = new URLSearchParams(search).get(CHEAT_PARAM);
  if (!code || !globalThis.crypto?.subtle) return false;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return hex === hash;
}

export type CheatCommand = 'Gold' | 'Rolls' | 'FillHands' | 'FillPiles' | 'Build' | 'NextBuilding' | 'ResetAll' | 'MaxStats' | 'Speed' | 'ToSite' | 'ToResources' | 'ToWorkshop';

// Commands that only change the own player; everything else is decided by the host.
export const LOCAL_CHEATS: ReadonlySet<CheatCommand> = new Set(['FillHands', 'Speed', 'ToSite', 'ToResources', 'ToWorkshop']);

export interface CheatEntry {
  caption: string;
  command: CheatCommand;
  value: number;
}

export const CHEAT_GROUPS: { title: string; entries: CheatEntry[] }[] = [
  { title: 'Gold', entries: [{ caption: '+100', command: 'Gold', value: 100 }, { caption: '+1.000', command: 'Gold', value: 1000 }, { caption: '+10.000', command: 'Gold', value: 10000 }] },
  { title: 'Meisterrollen', entries: [{ caption: '+1', command: 'Rolls', value: 1 }, { caption: '+5', command: 'Rolls', value: 5 }] },
  { title: 'Material', entries: [{ caption: 'Hände füllen', command: 'FillHands', value: 0 }, { caption: 'Haufen voll', command: 'FillPiles', value: 30 }] },
  {
    title: 'Gebäude',
    entries: [
      { caption: '25 %', command: 'Build', value: 25 },
      { caption: '50 %', command: 'Build', value: 50 },
      { caption: '90 %', command: 'Build', value: 90 },
      { caption: '100 %', command: 'Build', value: 100 },
      { caption: 'Nächstes Gebäude', command: 'NextBuilding', value: 0 },
    ],
  },
  { title: 'Fortschritt', entries: [{ caption: 'Werte +10 Stufen', command: 'MaxStats', value: 10 }, { caption: 'Alles zurücksetzen', command: 'ResetAll', value: 0 }] },
  { title: 'Spieltempo', entries: [{ caption: 'x1', command: 'Speed', value: 1 }, { caption: 'x3', command: 'Speed', value: 3 }, { caption: 'x10', command: 'Speed', value: 10 }] },
  {
    title: 'Hinbringen',
    entries: [
      { caption: 'Zum Bauplatz', command: 'ToSite', value: 0 },
      { caption: 'Zu den Abbauorten', command: 'ToResources', value: 0 },
      { caption: 'Zur Bauhütte', command: 'ToWorkshop', value: 0 },
    ],
  },
];
