// The whole shared game state as one message (host -> joiner) and back. A broken message gives a fresh game.
import { MAP } from '../config';
import { distToRiver, ponds, RIM, river } from '../folio/waterBodies';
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

// Where mining sites must not stand: near the blocks of every building up to the current one (resources.ts), on the
// start, in or at the water, at the map edge.
export const SITE_MARGIN = 3; // m, TESTWERT (own choice)
const START_CLEAR = 8; // m kept free around the start, TESTWERT (own choice)
const EDGE = 86; // m from the map centre (terrain 192 m), TESTWERT (own choice)

export function siteBlocked(castle: Castle, building: number): (x: number, z: number) => boolean {
  const occ = occupancy(castle, building, SITE_MARGIN);
  const water = ponds();
  const half = river().width / 2 + RIM + 1;
  return (x, z) =>
    occ(x, z) ||
    Math.hypot(x - MAP.start.x, z - MAP.start.z) < START_CLEAR ||
    Math.max(Math.abs(x), Math.abs(z)) > EDGE ||
    distToRiver(x, z) < half ||
    water.some((p) => Math.hypot(x - p.x, z - p.z) < Math.max(p.rx, p.rz) + RIM + 1);
}

export function freshResources(castle: Castle, building: number): Resources {
  const b = Math.min(building, castle.buildings.length);
  const r = new Resources(castle);
  r.layout(b, siteBlocked(castle, b));
  return r;
}

export function decodeState(castle: Castle, m: StateMessage): { construction: Construction; team: Team; resources: Resources } {
  // Progress from older blueprints: start over as a whole, gold and Zunftbriefe belong to that progress.
  if (!Construction.fits(castle, m?.construction)) return { construction: new Construction(castle), team: new Team(), resources: freshResources(castle, 1) };
  const construction = Construction.decode(castle, m.construction);
  let team = new Team();
  try {
    if (m?.team && typeof m.team.gold === 'number') team = Team.from({ ...{ levels: {}, tools: {}, skills: [], letters: 0, rolls: 0 }, ...(m.team as Partial<TeamJson>), gold: m.team.gold });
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
