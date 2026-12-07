import { joinRoom, selfId } from 'trystero';
import type { MaterialId } from '../game/blueprint';
import type { StateMessage } from '../game/gameState';
import type { ResourcesJson } from '../game/resources';
import type { TeamJson } from '../game/team';

// Co-op without an own server (like cozyGame): WebRTC peer-to-peer via Trystero; public signalling finds the peers,
// public STUN servers find the addresses. The host's browser is the server: it decides placing and gold, the others
// send requests. Same model as the Unreal listen server.

export interface Pose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  carry: number;
  carryKind?: 'stone' | 'log' | 'plank';
  lantern?: number; // index of the lantern this player carries, -1 none
  strike?: number; // pick strike progress 0..1, -1 not striking
  tool?: 'pick' | 'axe'; // tool in the right hand
  head?: [number, number]; // head tilt and turn, rad (follows the aiming ring)
}

export interface Messages {
  state: StateMessage; // host -> joiner: the whole game
  placed: { b: number; i: number; by: string }; // host -> all
  place: { i: number; m: MaterialId }; // guest -> host
  team: TeamJson; // host -> all: purse, stats, tools, skills after every change
  world: ResourcesJson; // host -> all: mining sites and heaps (throttled)
  harvest: { node: number }; // guest -> host: a strike landed
  take: { m: MaterialId; free: number }; // guest -> host: pick up from a heap
  put: { m: MaterialId; n: number }; // guest -> host: lay back on a heap
  given: { m: MaterialId; n: number }; // host -> guest: pieces now in the guest's hands (+ taken, - put back)
  saw: Record<string, never>; // guest -> host: one log through the saw horse
  buy: { kind: 'stat' | 'tool' | 'skill' | 'order'; id: string }; // guest -> host ('order': claim an Auftragsbuch tier)
  pose: Pose; // everybody -> everybody
  lantern: { i: number; x: number; z: number; yaw: number }; // a lantern was set down (everybody -> everybody)
  lanterns: { list: number[] }; // host -> joiner: x, z, yaw per lantern
  cheat: { command: string; value: number }; // guest -> host: test menu command
  reward: { kind: 'chest' | 'row'; gold: number; splinter: 'splinter' | 'roll' | null; gem: boolean; splinters: number }; // host -> all: what the reward ladder paid
}

type Handler<K extends keyof Messages> = (data: Messages[K], from: string) => void;

export class Net {
  readonly selfId = selfId;
  readonly isHost: boolean;
  readonly code: string;
  private room: ReturnType<typeof joinRoom>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private actions = new Map<string, { send: (d: any, o?: any) => Promise<void> }>();
  private handlers = new Map<string, Handler<keyof Messages>[]>();
  onJoin: (id: string) => void = () => {};
  onLeave: (id: string) => void = () => {};

  constructor(code: string, isHost: boolean) {
    this.code = code;
    this.isHost = isHost;
    const appId = 'onemorestone-web-v2'; // v2: the concept's building model (old clients cannot join)
    this.room = joinRoom(
      { appId, rtcConfig: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }] } },
      `${appId}:${code}`,
    );
    for (const type of ['state', 'placed', 'place', 'pose', 'lantern', 'lanterns', 'team', 'world', 'harvest', 'take', 'put', 'given', 'saw', 'buy', 'cheat', 'reward'] as const) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const a = this.room.makeAction(type, { kind: 'message' }) as any;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      a.onMessage = (data: any, ctx: { peerId: string }) => this.handlers.get(type)?.forEach((h) => h(data, ctx.peerId));
      this.actions.set(type, a);
    }
    this.room.onPeerJoin = (id: string) => this.onJoin(id);
    this.room.onPeerLeave = (id: string) => this.onLeave(id);
  }

  send<K extends keyof Messages>(type: K, data: Messages[K], to?: string): void {
    this.actions.get(type)?.send(data, to ? { target: to } : undefined).catch((e) => console.warn('send failed', type, e));
  }

  on<K extends keyof Messages>(type: K, h: Handler<K>): void {
    const list = this.handlers.get(type) ?? [];
    list.push(h as Handler<keyof Messages>);
    this.handlers.set(type, list);
  }
}

// Room code from the URL (?room=ABCD joins), or a new one for the host.
export function roomFromUrl(): { code: string; isHost: boolean } {
  const p = new URLSearchParams(location.search);
  const code = p.get('room');
  if (code) return { code: code.toUpperCase(), isHost: p.has('host') };
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let c = '';
  for (let i = 0; i < 5; i++) c += letters[Math.floor(Math.random() * letters.length)];
  return { code: c, isHost: true };
}
