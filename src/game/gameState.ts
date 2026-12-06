// The whole shared game state as one message (host -> joiner) and back. A broken message gives a fresh game.
import type { Castle } from './blueprint';
import { Construction } from './construction';
import { occupancy, Resources, type ResourcesJson } from './resources';
import { Team, type TeamJson } from './team';

export interface StateMessage {
  construction: string;
  team: TeamJson;
  resources: ResourcesJson;
}

export function encodeState(c: Construction, team: Team, r: Resources): StateMessage {
  return { construction: c.encode(), team: team.toJSON(), resources: r.encode() };
}

// Where mining sites must not stand: near the blocks of every building up to the current one (resources.ts).
export const SITE_MARGIN = 3; // m, TESTWERT (own choice)

export function freshResources(castle: Castle, building: number): Resources {
  const r = new Resources(castle);
  r.layout(Math.min(building, castle.buildings.length), occupancy(castle, Math.min(building, castle.buildings.length), SITE_MARGIN));
  return r;
}

export function decodeState(castle: Castle, m: StateMessage): { construction: Construction; team: Team; resources: Resources } {
  const construction = Construction.decode(castle, m?.construction);
  let team = new Team();
  try {
    if (m?.team && typeof m.team.gold === 'number') team = Team.from({ levels: {}, tools: {}, skills: [], letters: 0, rolls: 0, ...m.team });
  } catch {
    team = new Team();
  }
  let resources: Resources;
  try {
    if (!m?.resources || !Array.isArray(m.resources.nodes) || !Array.isArray(m.resources.piles)) throw new Error('no resources');
    resources = Resources.decode(castle, m.resources);
  } catch {
    resources = freshResources(castle, construction.building);
  }
  return { construction, team, resources };
}
