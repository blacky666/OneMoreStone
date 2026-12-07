import * as THREE from 'three/webgpu';
import { TitleMusic } from './audio/music';
import { MAP, REWARDS, STAT_DEFS, TUNING, WORKSHOP_VIEW } from './config';
import { buildRows, chestsCrossed, openChest, progressBars, rowFindChance } from './game/rewards';
import { MATERIAL, footprint, loadCastle, type MaterialId } from './game/blueprint';
import { Construction, type PlaceEvent } from './game/construction';
import { decodeState, encodeState, freshResources, siteBlocked } from './game/gameState';
import { Resources, nodeCentre, pileClearings, sitePatches, strikeCount, toolFor, type NodeKind } from './game/resources';
import { Pending, sawKeepsGoing } from './game/hands';
import { Team, goldForBlock, loadFactor, playTime, toolTierOpen, wage, type StatTrack, type ToolId } from './game/team';
import { ordersReady } from './game/orders';
import { CastleSite } from './world/castleSite';
import { ResourceView } from './world/resourceView';
import { Sfx } from './audio/sfx';
import { ambience, distanceGain, leavesLevel, surface } from './audio/sfxLogic';
import { Effects, flightShape, rocketLaunch } from './game/effects';
import { FinishFlight, buildingCentre } from './game/finishFlight';
import { approachShare, blueprintLayout } from './game/workshopView';
import { WorkshopInterior, type ShopTab } from './world/workshopInterior';
import { WORKSHOP_COLLIDERS } from './game/workshop';
import { PointerLock, AIM, headTilt, headTurn, moveRing, recapture, ringShown, turnByMouse } from './game/strafe';
import { loadSettings, type Settings } from './game/settings';
import { greetPose } from './game/greet';
import { SettingsWindow, currentMenuPage, showMenuPage } from './ui/menu';
import { joinCode } from './net/room';
import { Player, setWrist, showCarry, strikeArms, strikePose, toolBar, type CarryShape, type FigureParts, type Obstacle } from './game/player';
import { clearSave, readSave, writeSave } from './game/save';
import { Shop } from './ui/shop';
import { pauseInfo } from './ui/pauseInfo';
import { letterCard } from './ui/letterCard';
import { showBuild } from './ui/buildInfo';
import { clearOfBlocks, siteLanternSpots } from './game/siteLanterns';
import { ICONS, Markers } from './ui/markers';
import { CheatMenu } from './ui/cheatMenu';
import { CHEAT_PARAM, LOCAL_CHEATS, cheatsEnabled, type CheatCommand } from './game/cheats';
import { Net, roomFromUrl, type Messages, type Pose } from './net/net';
import { F } from './folio/core';
import { MeshDefaultMaterial, paletteMaterial } from './folio/material';
import { createWorld } from './folio/world';
import { texture, vec2 } from 'three/tsl';

// Loading screen: the start overlay shows a bar until every file is loaded and the first frames are drawn.
const loadBar = document.getElementById('loadBar')!;
let loadShown = 0;
THREE.DefaultLoadingManager.onProgress = (_url, loaded, total) => {
  // files are requested one after another, so the total grows; never let the bar run backwards
  loadShown = Math.max(loadShown, Math.min(0.95, loaded / total));
  loadBar.style.width = `${loadShown * 100}%`;
};

// Credits window (start screen).
const creditsEl = document.getElementById('credits')!;
const setCredits = (open: boolean): void => void creditsEl.classList.toggle('open', open);
document.getElementById('menuCredits')!.addEventListener('click', () => setCredits(true));
document.getElementById('creditsClose')!.addEventListener('click', () => setCredits(false));
creditsEl.addEventListener('click', (e) => e.target === creditsEl && setCredits(false));
addEventListener('keydown', (e) => e.code === 'Escape' && setCredits(false));

// Title music plays on the start screen already while the game loads.
const byId = (id: string): HTMLElement => document.getElementById(id)!;
const settings: Settings = loadSettings();
showBuild(document.getElementById('buildInfo')!);
const music = new TitleMusic({ mute: byId('muteBtn'), bar: byId('musicBar'), label: byId('musicTrack'), prev: byId('musicPrev'), play: byId('musicPlay'), next: byId('musicNext') });
music.setVolume(settings.volumeMaster, settings.volumeMusic);
const sfx = new Sfx();
sfx.setVolume(settings.volumeMaster, settings.volumeSfx);

// Splash: a still image shown first. Its click is the page interaction browsers need before they play audio, so the
// title music starts here while the game keeps loading behind the start screen.
const splash = document.getElementById('splash')!;
const leaveSplash = (): void => {
  if (splash.classList.contains('gone')) return;
  splash.classList.add('gone');
  music.play();
  sfx.unlock();
};
splash.addEventListener('click', leaveSplash);
addEventListener('keydown', (e) => (e.code === 'Enter' || e.code === 'Space') && leaveSplash());

async function main(): Promise<void> {
  const world = await createWorld();
  const scene = F.scene;
  const palette = paletteMaterial();

  // Our models (tools/blender/build_models.py), palette coloured like his.
  const [figureScene, pickScene, axeScene, stoneScene, rockScene, workshopScene, oakScene] = await Promise.all([
    world.gltf('../models/figure.glb'),
    world.gltf('../models/pickaxe.glb'),
    world.gltf('../models/axe.glb'),
    world.gltf('../models/stone.glb'),
    world.gltf('../models/rock.glb'),
    world.gltf('../models/workshop.glb'),
    world.gltf('oakTrees/oakTreesVisual.glb'),
  ]);
  const meshOf = (g: THREE.Object3D): THREE.Mesh => {
    let m: THREE.Mesh | null = null;
    g.traverse((c) => {
      if (!m && (c as THREE.Mesh).isMesh) m = c as THREE.Mesh;
    });
    return m as unknown as THREE.Mesh;
  };
  const stoneGeo = meshOf(stoneScene).geometry;
  // Wood for ladders: the palette's wood cell (index 14) as a flat colour through the same material.
  const wood = new MeshDefaultMaterial({ colorNode: texture(F.resources.paletteTexture, vec2((14 * 4 + 2) / 128, 0.5)).rgb });

  // Tunic colours per player: palette cells crimson, sky, sage, orange (the tunic is modelled in crimson, cell 19).
  const TUNIC = [19, 3, 9, 15];
  const cellU = (i: number): number => (i * 4 + 2) / 128;
  const makeFigure = (variant = 0): FigureParts => {
    const root = new THREE.Group();
    const part = (name: string): THREE.Object3D => {
      const src = figureScene.getObjectByName(name)!;
      const o = src.clone();
      o.traverse((c) => {
        const m = c as THREE.Mesh;
        if (m.isMesh) {
          if (variant > 0) {
            m.geometry = m.geometry.clone();
            const uv = m.geometry.attributes.uv as THREE.BufferAttribute;
            for (let i = 0; i < uv.count; i++) if (Math.abs(uv.getX(i) - cellU(TUNIC[0])) < 1e-3) uv.setX(i, cellU(TUNIC[variant % TUNIC.length]));
          }
          m.material = palette;
          m.castShadow = true;
          m.receiveShadow = true;
        }
      });
      root.add(o);
      return o;
    };
    part('body');
    const head = part('head');
    const armL = part('armL');
    const armR = part('armR');
    const legL = part('legL');
    const legR = part('legR');
    // Tools in the right hand: handle forward, head standing upright in the swing plane.
    // model: handle along +Y, head along X -> arm space: handle forward (+Z), head vertical (+Y)
    const inHand = (src: THREE.Object3D): THREE.Object3D => {
      const t = src.children[0].clone();
      t.traverse((c) => {
        const m = c as THREE.Mesh;
        if (m.isMesh) {
          m.material = palette;
          m.castShadow = true;
        }
      });
      t.position.set(0, -0.54, 0.02);
      t.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
      armR.add(t);
      return t;
    };
    const pick = inHand(pickScene);
    const axe = inHand(axeScene);
    axe.rotateY(Math.PI); // about the handle: the edge leads in the downward chop (seen in side frames)
    axe.visible = false;
    const carry = new THREE.InstancedMesh(stoneGeo, palette, 8); // carry 6 at the last upgrade + 1 skill, with room
    carry.count = 0;
    carry.castShadow = true;
    carry.frustumCulled = false;
    root.add(carry);
    const carryLog = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), wood, 16); // logs and planks
    carryLog.count = 0;
    carryLog.castShadow = true;
    carryLog.frustumCulled = false;
    root.add(carryLog);
    scene.add(root);
    return { root, armL, armR, legL, legR, head, pick, axe, carry, carryLog };
  };

  // ---- the castle (concept "Stein für Stein"): plans, progress, mining sites ------------------------------------------
  const castle = await loadCastle();
  const construction = new Construction(castle);
  let team = new Team();
  let resources = freshResources(castle, 1);
  const castleSite = new CastleSite(scene, castle, construction, { stoneGeo, palette, wood });
  const resourceView = new ResourceView(scene, { rockMesh: meshOf(rockScene), stoneGeo, palette, wood, treeVisual: oakScene, foliage: world.extraFoliage });
  const effects = new Effects(scene, stoneGeo, palette, wood);
  const planOf = (b: number) => castle.buildings[Math.min(b, castle.buildings.length) - 1];
  const centreOf = (b: number): THREE.Vector3 => {
    const f = footprint(planOf(b));
    return new THREE.Vector3((f.minX + f.maxX) / 2, 0, (f.minZ + f.maxZ) / 2);
  };

  // Bauhütte: stands beside the mining sites of the current building and moves with them; open front towards the
  // building. Collision: posts, back wall, bench, the stones outside (model metres).
  const workshop = meshOf(workshopScene).clone();
  workshop.material = palette;
  workshop.castShadow = true;
  workshop.receiveShadow = true;
  scene.add(workshop);
  const interior = new WorkshopInterior(workshop);
  const workshopFront = new THREE.Vector3();
  const workshopCircles: Obstacle[] = WORKSHOP_COLLIDERS.map(() => ({ x: 0, z: 0, r: 0 }));
  const placeWorkshop = (): void => {
    const w = resources.workshop;
    workshop.position.set(w.x, 0, w.z);
    workshop.rotation.y = w.yaw; // model front = +Z, towards the building
    workshop.updateMatrixWorld();
    workshopFront.set(0, 0, 1.6).applyMatrix4(workshop.matrixWorld);
    WORKSHOP_COLLIDERS.forEach(([x, z, r], i) => {
      // model y (Blender) -> glTF -z
      const p = new THREE.Vector3(x, 0, -z).applyMatrix4(workshop.matrixWorld);
      Object.assign(workshopCircles[i], { x: p.x, z: p.z, r });
    });
    placeSiteLanterns();
  };
  // Lanterns at the corners of the current building (concept rev 239); they burn at night like the movable ones.
  const siteLanternCircles: Obstacle[] = world.siteLanterns.map(() => ({ x: 0, z: 0, r: 0 }));
  function placeSiteLanterns(): void {
    const b = Math.min(construction.building, castle.buildings.length);
    const blocks = clearOfBlocks(castle, b, 0.6);
    const things = [...resources.nodes, ...resources.piles, ...(resources.sawHorse ? [resources.sawHorse] : [])];
    const w = resources.workshop;
    const free = (x: number, z: number): boolean => blocks(x, z) && things.every((t) => Math.hypot(x - t.x, z - t.z) > 1.6)
      && Math.hypot(x - w.x, z - w.z) > TUNING.workshopHalf * Math.SQRT2 + 0.6;
    siteLanternSpots(castle.buildings[b - 1], free).forEach((p, i) => {
      const l = world.siteLanterns[i];
      if (!l) return;
      l.position.x = p.x;
      l.position.z = p.z;
      Object.assign(siteLanternCircles[i], { x: p.x, z: p.z, r: 0.45 * l.scale.x });
    });
  }
  placeWorkshop();
  resourceView.sync(resources);

  // Way markers at the screen edge: building site, mining sites, Bauhütte (user 05.12.).
  const markSite = new THREE.Vector3();
  const markRes = new THREE.Vector3();
  const markWood = new THREE.Vector3();
  let woodShown = false;
  const markShop = new THREE.Vector3();
  const markers = new Markers(
    [
      { pos: markRes, icon: ICONS.quarry, title: 'Felsen' },
      { pos: markWood, icon: ICONS.forest, title: 'Wald', active: () => woodShown },
      { pos: markSite, icon: ICONS.site, title: 'Bauplatz' },
      { pos: markShop, icon: ICONS.workshop, title: 'Bauhütte' },
    ],
    document.getElementById('hud')!,
  );
  const updateMarkers = (): void => {
    markSite.copy(centreOf(construction.building)).setY(1.5);
    const rocks = nodeCentre(resources.nodes, 'rock');
    if (rocks) markRes.set(rocks.x, 1, rocks.z);
    const wood = nodeCentre(resources.nodes, 'tree');
    woodShown = wood !== null;
    if (wood) markWood.set(wood.x, 1.5, wood.z);
    markShop.set(resources.workshop.x, 1.5, resources.workshop.z);
  };

  const myFig = makeFigure();
  const player = new Player(myFig, () => F.view.spherical.theta);
  // Strafe control is the test default (user 05.12.); ?steuerung=alt gives the previous one (git tag steuerung-v1).
  const strafeOn = new URLSearchParams(location.search).get('steuerung') !== 'alt';
  player.strafe = strafeOn;
  player.lookYaw = F.view.spherical.theta;
  player.depthAt = world.depthAt;
  player.bridgeAt = world.bridgeAt;
  player.feet.set(MAP.start.x, 0, MAP.start.z);
  player.yaw = Math.PI; // towards the Feldsteinmauer (north)
  const circles = (): Obstacle[] => [...world.trunks, ...workshopCircles, ...resourceView.obstacles(), ...lanternCircles, ...siteLanternCircles];
  player.update(0, [], [...world.trunks, ...workshopCircles], []);

  // ---- lanterns: the small ones can be picked up (E) and set down elsewhere to light the site (user 04.12.) -----------
  const lanternGround = world.lanterns.map((l) => l.position.y);
  const lanternCircles: Obstacle[] = world.lanterns.map((l) => ({ x: l.position.x, z: l.position.z, r: 0.45 * l.scale.x }));
  let heldLantern = -1;
  const setLantern = (i: number, x: number, z: number, yaw: number): void => {
    const l = world.lanterns[i];
    if (!l) return;
    l.position.set(x, lanternGround[i], z);
    l.rotation.y = yaw;
    Object.assign(lanternCircles[i], { x, z, r: 0.45 * l.scale.x });
  };
  const holdLanternAt = (i: number, root: THREE.Vector3, yaw: number): void => {
    const l = world.lanterns[i];
    if (!l) return;
    l.position.set(root.x + Math.sin(yaw) * 0.55, lanternGround[i] + root.y + 0.3, root.z + Math.cos(yaw) * 0.55);
    l.rotation.y = yaw;
    lanternCircles[i].r = 0;
  };
  const nearestLantern = (): number => {
    let best = -1;
    let bd = 1.6;
    const heldByOthers = new Set([...others.values()].map((o) => o.pose.lantern ?? -1));
    world.lanterns.forEach((l, i) => {
      const d = Math.hypot(l.position.x - player.feet.x, l.position.z - player.feet.z);
      if (d < bd && !heldByOthers.has(i) && player.feet.y < 0.3) {
        bd = d;
        best = i;
      }
    });
    return best;
  };
  F.view.snap(player.feet);

  // ---- game state ---------------------------------------------------------------------------------------------------
  let carried = 0; // pieces in the hands
  let carryM: MaterialId | null = null; // their material (one at a time, user 06.12.)
  let swingTimer = 0;
  let miningNode: number | null = null; // the node the current swing will hit
  let sawTimer = -1; // s left at the saw horse, -1 = not sawing
  let buyPending = false; // guest: something was requested from the host
  const request = new Pending(TUNING.requestTimeout); // guest: one take/put/place/saw at a time
  let worldDirty = false; // host: mining sites or heaps changed since the last 'world' message
  const weightOf = (m: MaterialId | null): number => (m ? MATERIAL[m].weight || 1 : 1);
  const carryCap = (): number => team.stat('carry');
  const freeTE = (): number => carryCap() - carried * weightOf(carryM);
  const shapeOf = (m: MaterialId | null): CarryShape => (m === 'brett' ? 'plank' : m && MATERIAL[m].kind === 'log' ? 'log' : 'stone');
  const setHands = (m: MaterialId | null, n: number): void => {
    carried = Math.max(0, n);
    carryM = carried > 0 ? m : null;
  };
  // Sounds away from the player fade with distance (heap, building site), TESTWERT 3..25 m.
  const heard = (at: THREE.Vector3): number => distanceGain(player.feet.distanceTo(at), 3, 25);
  // Footsteps: grass or dirt from the terrain paint; on stones and ladders the dirt step (step_stone/ladder come later).
  player.onStep = (climbing) => {
    const g = world.groundAt(player.feet.x, player.feet.z);
    sfx.play(!climbing && player.feet.y < 0.3 && surface(g.grass, g.paved) === 'grass' ? 'step_grass' : 'step_dirt');
  };
  // A strike lands: chips fly towards the player, the node twitches; the host counts the damage.
  player.onImpact = () => {
    if (miningNode === null) return;
    const id = miningNode;
    miningNode = null;
    const n = resources.nodes.find((x) => x.id === id);
    if (!n) return;
    const at = new THREE.Vector3(n.x, 0, n.z);
    const toPlayer = new THREE.Vector3(player.feet.x - n.x, 0, player.feet.z - n.z).normalize();
    sfx.play('pick_hit');
    effects.hit(at.clone().addScaledVector(toPlayer, n.kind === 'rock' ? 1.0 : 0.4).setY(0.7), toPlayer, n.kind, 10, 8);
    resourceView.shake(id, 0.12);
    if (net.isHost) harvest(id);
    else net.send('harvest', { node: id });
  };
  // Host: one strike on a node with the team's damage; a finished piece flies onto its heap.
  // Strikes per piece on a node of this kind (the brush always takes brushHp axe strikes).
  const strikesNeeded = (kind: NodeKind): number => (kind === 'brush' ? TUNING.brushHp : team.strikes(toolFor(kind)));

  function harvest(id: number): void {
    const n = resources.nodes.find((x) => x.id === id);
    if (!n) return;
    if (n.kind !== 'rock' && team.letters < 1) return;
    const m = resources.hit(id, strikesNeeded(n.kind), Math.random() < team.stat('doubleYield'));
    worldDirty = true;
    if (!m) return;
    team.count('mine');
    sfx.play('rock_crack', heard(new THREE.Vector3(n.x, 0, n.z)));
    const pile = resources.pile(m)!;
    effects.fly(new THREE.Vector3(n.x, 1.2, n.z), () => new THREE.Vector3(pile.x, 0.6, pile.z), () => sfx.play('stone_to_pile', heard(new THREE.Vector3(pile.x, 0, pile.z))), undefined, m === 'holz' ? 'log' : 'stone');
    if (Math.random() < team.stat('luck')) {
      const f = luckFind();
      showToast(findText(f, team.splinters));
      if (f.splinter === 'roll') sfx.play('milestone');
      sendTeam();
    }
  }

  let holdSlot = -1;
  let holdTime = 0;
  let mouseDown = false;
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const aimPoint = new THREE.Vector3();
  const cursor = new THREE.Vector2(0, 0);
  const raycaster = new THREE.Raycaster();
  let closeup: [THREE.Vector3, THREE.Vector3] | null = null; // screenshot camera override
  // Finish flight (concept rev 239): camera round the finished building, fireworks, then the Zunftbrief window.
  let flight: FinishFlight | null = null;
  let flightZoom = 0; // zoom before the flight, restored after
  let rocketNo = 0;
  const letterEl = document.getElementById('letter')!;
  // Bauhütte from inside (user 07.12.): share of the way in (smoothed), inside view reached, left with Esc
  let approachK = 0;
  let inside = false;
  let insideLeft = false; // Esc: stay out until the player stepped back
  let boardHover: ShopTab | null = null;
  let blueprintKey = '';
  let dragX = 0;
  const pickRay = new THREE.Raycaster();
  const flightSkip = document.getElementById('flightSkip')!;

  // ---- co-op --------------------------------------------------------------------------------------------------------
  const { code, isHost } = roomFromUrl();
  const cheatsOn = await cheatsEnabled(location.search);
  const cheatCode = new URLSearchParams(location.search).get(CHEAT_PARAM);
  const keep = `${['day', 'steuerung'].map((k) => location.search.match(new RegExp(`[?&]${k}=[^&]*`))?.[0].replace('?', '&') ?? '').join('')}${cheatsOn && cheatCode ? `&${CHEAT_PARAM}=${encodeURIComponent(cheatCode)}` : ''}`;
  if (isHost) history.replaceState(null, '', `?room=${code}&host${keep}`);
  const net = new Net(code, isHost);
  const others = new Map<string, { fig: FigureParts; pose: Pose; walk: number }>();

  const toast = document.getElementById('toast')!;
  let toastTimer = 0;
  let toastAt = -1e9;
  const showToast = (text: string, seconds = 2.5): void => {
    // two messages at the same moment (a row and a section closed by one stone) are shown together
    const now = performance.now();
    if (now - toastAt < 400 && toast.classList.contains('show') && toast.textContent && !toast.textContent.includes(text) && toast.textContent.length + text.length < 110) text = `${toast.textContent} · ${text}`;
    toastAt = now;
    toast.textContent = text;
    toast.classList.add('show');
    toastTimer = Math.max(seconds, toastTimer);
  };
  const sendTeam = (): void => net.send('team', team.toJSON());
  const sendWorld = (): void => {
    worldDirty = false;
    net.send('world', resources.encode());
  };
  const LETTER_UNLOCK: Record<number, string> = { 1: 'Axt freigeschaltet', 2: 'Schaufel und erste Helferplätze freigeschaltet' };
  const showLetter = (b: number): void => {
    const plan = castle.buildings[b - 1];
    document.getElementById('letterBody')!.innerHTML = letterCard({ name: plan.name, number: plan.number, time: playTime(team.times[b] ?? 0),
      unlock: LETTER_UNLOCK[b] ?? 'Zunftbrief erhalten', next: castle.buildings[b]?.name ?? null });
    letterEl.classList.add('open');
  };
  const closeLetter = (): void => {
    if (!letterEl.classList.contains('open')) return;
    letterEl.classList.remove('open');
    pointerLock?.lock(); // the click or key that closed it is the gesture the browser needs
  };
  // Building b is finished: the flight round it, or straight the Zunftbrief when switched off in the settings.
  const startFinish = (b: number): void => {
    if (!settings.finishFlight || !castle.buildings[b - 1]) {
      showLetter(b);
      return;
    }
    flight = new FinishFlight(b, F.view.spherical.theta);
    flightZoom = F.view.zoom.baseRatio;
    F.view.zoom.baseRatio = 0; // fully out: folio's widest view
    rocketNo = 0;
    document.body.classList.add('flight');
  };
  const endFlight = (): void => {
    if (!flight) return;
    const b = flight.building;
    F.view.spherical.theta = flight.theta0;
    F.view.zoom.baseRatio = flightZoom;
    F.view.updateOptimalArea();
    flight = null;
    document.body.classList.remove('flight');
    flightSkip.classList.remove('show');
    showLetter(b);
  };
  const relayout = (): void => {
    const b = Math.min(construction.building, castle.buildings.length);
    resources.layout(b, siteBlocked(castle, b));
    placeWorkshop();
    worldDirty = true;
  };
  // A luck find (mining, or a closed row): a gem pays TUNING.luckGold stones, every 10th find is a Rollen-Splitter.
  type Find = { gem: boolean; splinter: 'splinter' | 'roll' | null };
  const luckFind = (): Find => {
    const kind = team.find();
    if (kind !== 'gem') return { gem: false, splinter: kind };
    team.gold += goldForBlock(construction.building, 'stein', team) * TUNING.luckGold;
    return { gem: true, splinter: null };
  };
  const findText = (f: Find, splinters: number): string =>
    f.gem ? 'Edelstein gefunden!' : f.splinter === 'splinter' ? `Rollen-Splitter gefunden! (${splinters}/${TUNING.splintersPerRoll})` : f.splinter === 'roll' ? 'Fünf Splitter: Meisterrolle erhalten!' : '';
  // Reward ladder (concept rev 239, user 07.12.): chests pop up in the picture, a closed row shows a toast.
  const chestPop = document.getElementById('chestPop')!;
  const chestText = document.getElementById('chestText')!;
  const chestQueue: string[] = [];
  let chestTimer = 0;
  const showReward = (r: Messages['reward']): void => {
    const extra = findText(r, r.splinters);
    if (r.kind === 'chest') {
      chestQueue.push(`Truhe: +${Math.round(r.gold)} Gold${r.splinter === 'splinter' ? ` · Rollen-Splitter (${r.splinters}/${TUNING.splintersPerRoll})` : r.splinter === 'roll' ? ' · Fünf Splitter: Meisterrolle!' : ''}`);
      if (chestQueue.length > 3) chestQueue.shift();
    } else showToast(`Reihe geschlossen! +${Math.round(r.gold)} Gold${extra ? ` · ${extra}` : ''}`, 3);
    if (r.splinter === 'roll') sfx.play('milestone');
  };
  const reward = (r: Messages['reward']): void => {
    showReward(r);
    net.send('reward', r);
  };
  net.on('reward', (r) => !net.isHost && showReward(r));
  // Rows of each building ("Reihe geschlossen"), made once.
  const rowCache = new Map<number, { rows: number[][]; rowOf: number[] }>();
  const rowsFor = (b: number): { rows: number[][]; rowOf: number[] } => {
    let r = rowCache.get(b);
    if (!r) {
      const rows = buildRows(castle.buildings[b - 1]);
      const rowOf: number[] = [];
      rows.forEach((row, k) => row.forEach((i) => (rowOf[i] = k)));
      r = { rows, rowOf };
      rowCache.set(b, r);
    }
    return r;
  };
  const rowClosedBy = (b: number, i: number): number[] | null => {
    const { rows, rowOf } = rowsFor(b);
    const row = rows[rowOf[i]];
    const placed = construction.placed(b);
    return row && row.every((k) => placed[k]) ? row : null;
  };
  // Host: the reward of a placed block (gold, a Meisterrolle per section, a Zunftbrief per building) and, after a
  // building, the mining sites and the Bauhütte wander to the next one.
  const award = (b: number, i: number, ev: PlaceEvent): void => {
    const plan = castle.buildings[b - 1];
    team.gold += goldForBlock(b, plan.blocks[i].m, team);
    team.count('place');
    // chests at 25/50/75 % of the section
    const sec = plan.sections.find((s) => i >= s.from && i <= s.to)!;
    const total = sec.to - sec.from + 1;
    const inSec = construction.placed(b).slice(sec.from, sec.to + 1).filter(Boolean).length;
    for (let c = chestsCrossed(inSec - 1, inSec, total); c > 0; c--) {
      const gold = REWARDS.chestGoldShare * total * goldForBlock(b, plan.blocks[i].m, team);
      team.gold += gold;
      const o = openChest(Math.random(), team.chestStreak);
      team.chestStreak = o.streak;
      reward({ kind: 'chest', gold, splinter: o.splinter ? team.addSplinter() : null, gem: false, splinters: team.splinters });
    }
    // "Reihe geschlossen": 10 % of the row's gold and a find chance
    const row = rowClosedBy(b, i);
    if (row) {
      const gold = REWARDS.rowBonus * row.reduce((g, k) => g + goldForBlock(b, plan.blocks[k].m, team), 0);
      team.gold += gold;
      const f: Find = Math.random() < rowFindChance(team.level('luck')) ? luckFind() : { gem: false, splinter: null };
      reward({ kind: 'row', gold, ...f, splinters: team.splinters });
    }
    if (ev.section) {
      team.gainRoll();
      showToast('Meisterrolle erhalten!');
      sfx.play('milestone');
    }
    if (ev.building) {
      team.letters += 1;
      startFinish(b);
      relayout();
    }
  };
  // Everybody: the block flies from the placer's hands and appears on landing.
  // Auftragsbuch "Laufen": metres on foot; jumps (teleport, respawn, a late pose) do not count.
  const countWalk = (d: number): void => {
    if (d > 0 && d < 3) team.count('walk', d);
  };
  let grassKey = ''; // positions the site grass was last painted for
  let readyOrders = -1; // tiers reached but not claimed; a new one shows a message
  const showPlaced = (b: number, i: number, by: string): void => {
    const centre = castleSite.centerOf(b, i);
    const from = by === net.selfId ? player.handPosition() : (others.get(by)?.fig.root.position.clone().setY(1.3) ?? centre.clone().setY(3));
    const q = new THREE.Quaternion();
    castleSite.matrixOf(b, i).decompose(new THREE.Vector3(), q, new THREE.Vector3());
    effects.fly(from, () => centre, () => {
      castleSite.show(b, i);
      effects.burst(centre);
      sfx.play('stone_place', heard(centre));
      // a closed row lights up briefly (concept: "ein kurzes Aufleuchten")
      for (const k of rowClosedBy(b, i) ?? []) effects.burst(castleSite.centerOf(b, k), 3);
    }, q, flightShape(castle.buildings[b - 1].blocks[i].m));
  };
  // Host: place block i of the current building for a player.
  const hostPlace = (i: number, m: MaterialId, by: string): boolean => {
    const b = construction.building;
    if (!construction.placeable(m).includes(i)) return false;
    const ev = construction.place(i)!;
    showPlaced(b, i, by);
    award(b, i, ev);
    castleSite.update();
    net.send('placed', { b, i, by });
    sendTeam();
    if (worldDirty) sendWorld();
    return true;
  };

  net.on('place', (d, from) => {
    if (net.isHost && !hostPlace(d.i, d.m, from)) net.send('given', { m: d.m, n: 0 }, from); // refused: free the guest
  });
  net.on('placed', (d) => {
    if (net.isHost) return;
    if (d.by === net.selfId) {
      request.done();
      setHands(carryM, carried - 1);
    }
    if (construction.building === d.b) construction.place(d.i);
    showPlaced(d.b, d.i, d.by);
    castleSite.update();
  });
  net.on('state', (d) => {
    if (net.isHost) return;
    const st = decodeState(castle, d);
    construction.assign(st.construction);
    team = st.team;
    resources = st.resources;
    castleSite.showAll();
    placeWorkshop();
    if (carried * weightOf(carryM) > carryCap()) setHands(null, 0);
  });
  net.on('world', (d) => {
    if (net.isHost) return;
    resources = Resources.decode(castle, d);
    placeWorkshop();
  });
  net.on('team', (d) => {
    if (net.isHost) return;
    if (d.rolls > team.rolls) {
      showToast('Meisterrolle erhalten!');
      sfx.play('milestone');
    }
    const finished = d.letters > team.letters ? d.letters : 0; // letters = finished buildings
    if (buyPending && d.gold < team.gold) sfx.play('buy_coins');
    buyPending = false;
    team = Team.from(d);
    if (finished) startFinish(finished);
    shop.render();
  });
  net.on('harvest', (d) => net.isHost && harvest(d.node));
  net.on('take', (d, from) => {
    if (!net.isHost) return;
    const n = resources.take(d.m, d.free);
    net.send('given', { m: d.m, n }, from);
    if (n > 0) worldDirty = true;
  });
  net.on('put', (d, from) => {
    if (!net.isHost) return;
    const n = resources.put(d.m, d.n);
    net.send('given', { m: d.m, n: -n }, from);
    if (n > 0) worldDirty = true;
  });
  net.on('given', (d) => {
    if (net.isHost) return;
    request.done();
    if (d.n === 0) return; // refused (heap empty or full, block taken)
    if (d.n < 0 && carryM !== d.m) return;
    setHands(d.m, (carryM === d.m ? carried : 0) + d.n);
    sfx.play('stone_pickup');
  });
  net.on('saw', (_d, from) => {
    if (!net.isHost) return;
    const ok = resources.saw();
    net.send('given', { m: 'holz', n: ok ? -1 : 0 }, from);
    if (ok) {
      worldDirty = true;
      team.count('saw');
    }
  });
  net.on('buy', (d) => {
    if (!net.isHost) return;
    if (hostBuy(d.kind, d.id)) {
      sendTeam();
      shop.render();
    }
  });
  net.on('pose', (p, from) => {
    let o = others.get(from);
    if (!o) {
      o = { fig: makeFigure(others.size + 1), pose: p, walk: 0 };
      others.set(from, o);
    }
    if (net.isHost) countWalk(Math.hypot(p.x - o.pose.x, p.z - o.pose.z)); // Auftragsbuch "Laufen" for the whole team
    o.pose = p;
  });
  net.on('lantern', (d) => setLantern(d.i, d.x, d.z, d.yaw));
  net.on('lanterns', (d) => {
    for (let i = 0; i * 3 < d.list.length; i++) setLantern(i, d.list[i * 3], d.list[i * 3 + 1], d.list[i * 3 + 2]);
  });
  net.onJoin = (id) => {
    if (!net.isHost) return;
    net.send('state', encodeState(construction, team, resources), id);
    net.send('lanterns', { list: world.lanterns.flatMap((l) => [l.position.x, l.position.z, l.rotation.y]) }, id);
  };
  net.onLeave = (id) => {
    const o = others.get(id);
    if (o) scene.remove(o.fig.root);
    others.delete(id);
  };

  // ---- input --------------------------------------------------------------------------------------------------------
  // No walking, mining or E actions behind the start screen (user 05.12.).
  let started = false; // in the game (not in the main menu)
  let paused = false; // pause menu open (Esc)
  const start = document.getElementById('start')!;
  const pauseEl = document.getElementById('pause')!;
  const playBtn = document.getElementById('menuPlay')!;
  const on = (id: string, fn: () => void): void => document.getElementById(id)!.addEventListener('click', fn);
  // Settings take effect at once (render resolution, FPS display, volumes, menu music, mouse sensitivity).
  const applySettings = (st: Settings): void => {
    F.renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * st.renderScale);
    document.getElementById('fps')!.style.display = st.showFps ? '' : 'none';
    music.setVolume(st.volumeMaster, st.volumeMusic);
    sfx.setVolume(st.volumeMaster, st.volumeSfx);
  };
  applySettings(settings);
  const settingsWin = new SettingsWindow(settings, applySettings);
  // "Neues Spiel" only when there is a save of this browser to throw away (the host's)
  const refreshMenu = (): void => void (document.getElementById('menuNew')!.hidden = !(net.isHost && readSave()));
  // Title menu (user 05.12.): the figure stands in the meadow by the pond's pole light (spot 2 of the pictures the user
  // chose from), in the middle of the screen, the camera looks at it from the front; smithy and blueprint out of sight.
  // "Spielen" brings back the figure's place, look direction, camera and zoom.
  const TITLE_SPOT = { x: 75.3, z: -9.2, yaw: -2.471 }; // map B: beside the pole light of the big pond (TESTWERT)
  let back: { feet: THREE.Vector3; yaw: number; lookYaw: number; theta: number; zoom: number; ahead: number } | null = null;
  let menuTime = 0; // s in the menu, drives the greeting
  const TITLE_ZOOM = 0.75; // zoom ratio of the title view (1 = fully in; user 05.12.: "ein wenig rauszoomen"), TESTWERT
  const menuView = (on: boolean): void => {
    if (on && !back) {
      back = { feet: player.feet.clone(), yaw: player.yaw, lookYaw: player.lookYaw, theta: F.view.spherical.theta, zoom: F.view.zoom.baseRatio, ahead: F.view.zoomAhead };
      F.view.zoomAhead = 0; // the title view keeps the figure in the middle
      player.feet.set(TITLE_SPOT.x, player.feet.y, TITLE_SPOT.z);
      player.yaw = TITLE_SPOT.yaw;
      player.lookYaw = TITLE_SPOT.yaw + Math.PI; // the figure looks along yaw
      F.view.spherical.theta = TITLE_SPOT.yaw; // from the front
      F.view.zoom.baseRatio = F.view.zoom.smoothedRatio = TITLE_ZOOM;
      menuTime = 0;
    } else if (!on && back) {
      player.feet.copy(back.feet);
      player.yaw = back.yaw;
      player.lookYaw = back.lookYaw;
      F.view.spherical.theta = back.theta;
      F.view.zoom.baseRatio = F.view.zoom.smoothedRatio = back.zoom;
      F.view.zoomAhead = back.ahead;
      back = null;
    } else return;
    F.view.snap(player.feet);
    F.view.updateOptimalArea();
  };
  menuView(true);
  const enterGame = (): void => {
    if (start.classList.contains('loading')) return;
    menuView(false);
    document.body.classList.add('started');
    started = true;
    pointerLock?.lock(); // the click on "Spielen" is the user gesture the browser needs
    music.toGame();
  };
  on('menuPlay', enterGame);
  on('menuNew', () => showMenuPage('menuNewPage'));
  on('newBack', () => showMenuPage('menuMain'));
  on('newYes', () => {
    skipSave = true; // no autosave on leaving the page
    clearSave();
    location.reload();
  });
  on('menuHost', () => {
    document.getElementById('hostCode')!.textContent = code;
    showMenuPage('menuHostPage');
  });
  on('hostCopy', () => {
    const b = document.getElementById('hostCopy')!;
    navigator.clipboard?.writeText(link);
    b.textContent = 'Link kopiert';
    setTimeout(() => (b.textContent = 'Einladungslink kopieren'), 1500);
  });
  on('hostStart', enterGame);
  on('hostBack', () => showMenuPage('menuMain'));
  const joinInput = document.getElementById('joinInput') as HTMLInputElement;
  const joinMsg = document.getElementById('joinMsg')!;
  const tryJoin = (): void => {
    const c = joinCode(joinInput.value);
    if (!c) joinMsg.textContent = 'Bitte einen Raumcode (5 Buchstaben) oder Einladungslink eingeben.';
    else if (c === code) joinMsg.textContent = 'Das ist dein eigener Raum.';
    else {
      joinMsg.textContent = `Verbinde mit ${c} …`;
      location.href = `${location.pathname}?room=${c}${keep}`;
    }
  };
  on('menuJoin', () => {
    joinMsg.textContent = '';
    showMenuPage('menuJoinPage');
    joinInput.focus();
  });
  joinInput.addEventListener('keydown', (e) => e.code === 'Enter' && tryJoin());
  on('joinGo', tryJoin);
  on('joinBack', () => showMenuPage('menuMain'));
  on('menuSettings', () => {
    settingsWin.onClose = null;
    settingsWin.open();
  });
  // Pause menu (Esc). Alone the game stands still; with others it runs on (Unreal: no pause in multiplayer).
  let pausedAt = 0;
  const openPause = (): void => {
    paused = true;
    pausedAt = performance.now();
    pauseEl.classList.add('open');
    document.body.classList.add('paused');
    document.getElementById('pauseNote')!.textContent = others.size > 0 ? 'Mehrspieler: das Spiel läuft weiter.' : '';
    const pb = construction.building, plan = castle.buildings[pb - 1];
    const info = document.getElementById('pauseInfo')!;
    info.hidden = !plan;
    if (plan) info.innerHTML = pauseInfo({ plan, buildings: castle.buildings.length, placed: construction.placed(pb), active: construction.activeSection(pb), rolls: team.rolls, time: playTime(team.times[pb] ?? 0) });
    music.toMenu(); // the track fades out and pauses, the menu loop plays quietly (user 05.12.)
  };
  const resume = (): void => {
    paused = false;
    pauseEl.classList.remove('open');
    document.body.classList.remove('paused');
    pointerLock?.lock();
    music.toGame();
  };
  on('pauseContinue', resume);
  // Emergency exit (user 06.12.): stuck somewhere? Back to the start point, hands and lantern kept.
  on('pauseFree', () => {
    player.climbing = false;
    player.feet.set(MAP.start.x, 0, MAP.start.z);
    player.yaw = Math.PI;
    F.view.snap(player.feet);
    resume();
    showToast('Freigesetzt – zurück am Start');
  });
  on('pauseSettings', () => {
    pauseEl.classList.remove('open');
    settingsWin.onClose = () => pauseEl.classList.add('open');
    settingsWin.open();
  });
  on('pauseMenu', () => {
    paused = false;
    pauseEl.classList.remove('open');
    document.body.classList.remove('paused', 'started');
    started = false;
    playBtn.textContent = 'Weiterspielen';
    menuView(true);
    refreshMenu();
    showMenuPage('menuMain');
  });
  for (const t of ['pointerdown', 'mousedown', 'wheel'] as const) pauseEl.addEventListener(t, (e) => e.stopPropagation());
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Escape') return;
    if (settingsWin.isOpen) settingsWin.close();
    else if (!started && currentMenuPage() !== 'menuMain') showMenuPage('menuMain');
    else if (paused) {
      if (performance.now() - pausedAt > 300) resume(); // not the same Esc that released the mouse
    } else if (inside && !realWindowOpen()) insideLeft = true; // out of the Bauhütte
    else if (started && !windowOpen()) openPause();
  });
  // During the flight every key and mouse button is taken: after FINISH.skipAfter it skips to the Zunftbrief.
  // Enter, Space or Esc close the Zunftbrief.
  const takeInput = (e: Event, key?: string): void => {
    if (flight) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (flight.canSkip) endFlight();
    } else if (letterEl.classList.contains('open') && key && ['Enter', 'Space', 'Escape'].includes(key)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      closeLetter();
    }
  };
  window.addEventListener('keydown', (e) => !e.repeat && takeInput(e, e.code), { capture: true });
  window.addEventListener('pointerdown', (e) => takeInput(e), { capture: true });
  document.getElementById('letterOk')!.addEventListener('click', closeLetter);
  for (const t of ['pointerdown', 'mousedown', 'wheel'] as const) letterEl.addEventListener(t, (e) => e.stopPropagation());
  let framesDrawn = 0;
  const canvas = F.renderer.domElement;
  // Strafe: the captured mouse turns the view (and the figure); captured from the start click on (user 05.12.).
  let mouseTurned = false;
  const RING_R = 12; // px, radius of the aiming ring (index.html .ring: 24 px)
  const rimCaster = new THREE.Raycaster();
  let ring = { x: 0, y: 0 }; // aiming ring on screen (NDC), moved freely by the mouse (user 07.12.)
  const head = { x: 0, y: 0 }; // own head rotation (tilt, turn), follows the ring
  const realWindowOpen = (): boolean => shop.isOpen || cheatMenu.isOpen || mp.classList.contains('open') || settingsWin.isOpen || letterEl.classList.contains('open');
  // the flight and the inside view need the mouse too (inside: boards and blueprint)
  const windowOpen = (): boolean => realWindowOpen() || flight !== null || inside;
  const pointerLock = strafeOn
    ? new PointerLock(canvas, (dx, middle, dy) => {
        // with the middle button held the mouse turns only the camera (user 05.12.); otherwise it moves the aiming ring
        // freely, and at the edge zone the rest turns camera and figure (user 07.12.)
        const k = settings.mouseSensitivity;
        if (middle) {
          F.view.spherical.theta = turnByMouse(F.view.spherical.theta, dx * k);
          mouseTurned = true;
          return;
        }
        const r = moveRing(ring, dx * k, dy * k);
        ring = r.ring;
        if (r.turn !== 0) {
          F.view.spherical.theta = turnByMouse(F.view.spherical.theta, r.turn);
          player.lookYaw = turnByMouse(player.lookYaw, r.turn);
          mouseTurned = true;
        }
      })
    : null;
  // Holding Alt frees the mouse to use the icons (multiplayer, cheats, music bar); letting go captures it again
  // (user 05.12.). preventDefault keeps the browser from focusing its menu on a lone Alt.
  let altFree = false;
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Alt') return;
    e.preventDefault();
    if (!altFree && pointerLock?.locked && started && !paused) {
      altFree = true;
      pointerLock.unlock();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key !== 'Alt') return;
    e.preventDefault();
    if (!altFree) return;
    altFree = false;
    if (started && !paused && !windowOpen()) pointerLock?.lock();
  });
  window.addEventListener('blur', () => (altFree = false)); // Alt+Tab: a click brings the capture back
  // the browser released the mouse (Esc): pause menu, unless a window or Alt took it
  document.addEventListener('pointerlockchange', () => {
    if (pointerLock && !pointerLock.locked && started && !paused && !altFree && !windowOpen()) openPause();
  });
  canvas.addEventListener('click', () => {
    if (pointerLock && started && !pointerLock.locked && !altFree && !windowOpen()) pointerLock.lock();
  });
  canvas.addEventListener('pointermove', (e) => cursor.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1));
  // the board under the mouse at the moment of the event (not of the last frame)
  const boardAt = (e: MouseEvent): ShopTab | null => {
    pickRay.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), F.view.camera);
    return interior.pick(pickRay);
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !started) return;
    if (inside) {
      // inside the Bauhütte: a board opens the window (click), anywhere else drags the blueprint round
      if (!boardAt(e)) {
        interior.dragging = true;
        dragX = e.clientX;
      }
      return;
    }
    mouseDown = true;
  });
  window.addEventListener('pointermove', (e) => {
    if (!interior.dragging) return;
    interior.turn += (e.clientX - dragX) * 0.01;
    dragX = e.clientX;
  });
  window.addEventListener('pointerup', (e) => {
    if (e.button !== 0) return;
    mouseDown = false;
    interior.dragging = false;
  });
  canvas.addEventListener('click', (e) => {
    const tab = inside && !realWindowOpen() ? boardAt(e) : null;
    if (tab) shop.open(tab);
  });
  const nearWorkshop = (): boolean => player.feet.y < 0.3 && Math.hypot(player.feet.x - workshopFront.x, player.feet.z - workshopFront.z) < TUNING.workshopReach;
  const pileNear = () => (player.feet.y < 0.3 ? resourceView.pileAt(player.feet.x, player.feet.z, 1.5) : null);
  // E at a heap: pick up (empty hands or the same material) or lay back (nothing of it needed now, hands full, or Shift+E).
  const useHeap = (shift: boolean): boolean => {
    const p = pileNear();
    if (!p) return false;
    const m = p.material;
    const putBack = carried > 0 && carryM === m && (shift || construction.placeable(m).length === 0 || freeTE() < weightOf(m) || p.count === 0);
    if (putBack) {
      if (net.isHost) {
        const k = resources.put(m, carried);
        if (k > 0) {
          setHands(m, carried - k);
          worldDirty = true;
          sfx.play('stone_pickup');
        }
      } else if (request.start()) net.send('put', { m, n: carried });
      return true;
    }
    if (p.count === 0 || (carried > 0 && carryM !== m)) return false;
    if (net.isHost) {
      const k = resources.take(m, freeTE());
      if (k > 0) {
        setHands(m, carried + k);
        worldDirty = true;
        sfx.play('stone_pickup');
      }
    } else if (request.start()) net.send('take', { m, free: freeTE() });
    return true;
  };
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyE' || e.repeat || !started || paused) return;
    if (shop.isOpen) {
      shop.close();
      return;
    }
    if (heldLantern < 0 && carried === 0 && nearWorkshop()) {
      shop.open();
      return;
    }
    if (heldLantern >= 0) {
      // set it down in front of the player
      const x = player.feet.x + Math.sin(player.yaw) * 0.9;
      const z = player.feet.z + Math.cos(player.yaw) * 0.9;
      setLantern(heldLantern, x, z, player.yaw);
      net.send('lantern', { i: heldLantern, x, z, yaw: player.yaw });
      heldLantern = -1;
      return;
    }
    if (carryM === 'holz' && carried > 0 && sawTimer < 0 && resourceView.sawAt(player.feet.x, player.feet.z, 1.2)) {
      sawTimer = TUNING.sawTime;
      return;
    }
    if (useHeap(e.shiftKey)) return;
    const li = nearestLantern();
    if (li >= 0 && carried === 0) heldLantern = li;
  });

  const ui = {
    progress: document.getElementById('progress')!,
    barUpgrade: document.getElementById('barUpgrade')!,
    barStage: document.getElementById('barStage')!,
    barRoll: document.getElementById('barRoll')!,
    gold: document.getElementById('gold')!,
    carry: document.getElementById('carry')!,
    carryName: document.getElementById('carryName')!,
    building: document.getElementById('building')!,
    milestone: document.getElementById('milestone')!,
    rolls: document.getElementById('rolls')!,
    hint: document.getElementById('hint')!,
    tools: document.getElementById('tools')!,
    ring: document.getElementById('ring')!,
  };
  const link = `${location.origin}${location.pathname}?room=${code}`;
  // Multiplayer window: icon top right opens it (user 05.12.: room info was too prominent).
  const mp = document.getElementById('mp')!;
  const mpBadge = document.getElementById('mpBadge')!;
  const mpPeers = document.getElementById('mpPeers')!;
  document.getElementById('mpCode')!.textContent = code;
  document.getElementById('mpRole')!.textContent = isHost ? 'Du bist Gastgeber' : 'Du bist Gast';
  const setMp = (open: boolean) => mp.classList.toggle('open', open);
  document.getElementById('mpBtn')!.addEventListener('click', () => setMp(!mp.classList.contains('open')));
  document.getElementById('mpClose')!.addEventListener('click', () => setMp(false));
  mp.addEventListener('click', (e) => e.target === mp && setMp(false));
  // keep clicks, drags and wheel inside the window away from the game camera
  for (const t of ['pointerdown', 'mousedown', 'wheel'] as const) mp.addEventListener(t, (e) => e.stopPropagation());
  window.addEventListener('keydown', (e) => e.code === 'Escape' && setMp(false));
  const copyBtn = document.getElementById('copy')!;
  copyBtn.addEventListener('click', () => {
    navigator.clipboard?.writeText(link);
    copyBtn.textContent = 'Link kopiert';
    setTimeout(() => (copyBtn.textContent = 'Einladungslink kopieren'), 1500);
  });

  // ---- Bauhütte: stats, tools and skill tree (the host decides; guests send a request) ------------------------------
  const toolOpen = (tool: ToolId, tier: 1 | 2): boolean => toolTierOpen(tool, tier, { building: construction.building, share: (b) => construction.share(b) });
  const currentWage = (): number => wage(Math.min(construction.building, castle.buildings.length));
  const hostBuy = (kind: 'stat' | 'tool' | 'skill' | 'order', id: string): boolean => {
    if (kind === 'order') return team.claimOrder(id, currentWage()) !== null; // Auftragsbuch: claim a reached tier
    if (kind === 'stat') {
      const ok = team.buyStat(id as StatTrack);
      if (ok) team.count('upgrades');
      return ok;
    }
    if (kind === 'tool') {
      const tool = id as ToolId;
      return (tool === 'pick' || team.letters >= 1) && team.buyTool(tool, toolOpen(tool, (team.tool(tool) + 1) as 1 | 2));
    }
    return team.buySkill(id, construction.building);
  };
  const buy = (kind: 'stat' | 'tool' | 'skill' | 'order', id: string): void => {
    if (!net.isHost) {
      if (kind !== 'skill') buyPending = true; // the coins sound when the host's answer shows the gold spent
      net.send('buy', { kind, id });
      return;
    }
    if (hostBuy(kind, id)) {
      if (kind !== 'skill') sfx.play('buy_coins');
      sendTeam();
      shop.render();
    }
  };
  const shop = new Shop(
    () => team,
    () => ({ building: construction.building, toolOpen, toolUsable: (t) => t === 'pick' || team.letters >= 1, buildingName: (b) => castle.buildings[b - 1]?.name ?? '' }),
    (id) => buy('stat', id),
    (id) => buy('tool', id),
    (id) => buy('skill', id),
    (id) => buy('order', id),
    currentWage,
  );
  window.addEventListener('keydown', (e) => e.code === 'Escape' && shop.close());

  let skipSave = false; // "Neues Spiel": the save was deleted, leaving the page must not write it again
  // ---- save game (host only): one slot, autosave and on leaving the page ---------------------------------------------
  const saveNow = (): void => {
    if (!net.isHost || skipSave) return;
    writeSave({
      v: 2,
      ...encodeState(construction, team, resources),
      lanterns: world.lanterns.flatMap((l, i) => (i === heldLantern ? [player.feet.x, player.feet.z, player.yaw] : [l.position.x, l.position.z, l.rotation.y])),
      savedAt: Date.now(),
    });
  };
  const saved = net.isHost ? readSave() : null;
  if (saved) {
    const st = decodeState(castle, saved);
    construction.assign(st.construction);
    team = st.team;
    resources = st.resources;
    for (let i = 0; i * 3 < saved.lanterns.length; i++) setLantern(i, saved.lanterns[i * 3], saved.lanterns[i * 3 + 1], saved.lanterns[i * 3 + 2]);
  }
  castleSite.showAll();
  placeWorkshop();
  let autosaveTimer = TUNING.autosave;
  addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && saveNow());

  // ---- test menu (?cheat=<code>, icon top right or F1) ---------------------------------------------------------------
  let gameSpeed = 1;
  const broadcastState = (): void => {
    castleSite.showAll();
    net.send('state', encodeState(construction, team, resources));
    shop.render();
  };
  // Host: place blocks of the current building in order (with all rewards) until it has the given share.
  const fillTo = (share: number): void => {
    const b = construction.building;
    const total = castle.buildings[b - 1]?.blocks.length ?? 0;
    while (construction.building === b && !construction.locked() && construction.count(b) < Math.round(share * total)) {
      const m = construction.neededMaterials()[0];
      const i = construction.placeable(m)[0];
      award(b, i, construction.place(i)!);
    }
    castleSite.showAll();
  };
  const standAt = (x: number, z: number, face: THREE.Vector3): void => {
    player.feet.set(x, 0, z);
    player.face(face);
    F.view.snap(player.feet);
  };
  const runCheat = (command: CheatCommand, value: number): void => {
    if (!LOCAL_CHEATS.has(command) && !net.isHost) {
      net.send('cheat', { command, value });
      return;
    }
    switch (command) {
      case 'Gold':
        team.gold += value;
        break;
      case 'Rolls':
        team.rolls += value;
        break;
      case 'FillHands': {
        if (heldLantern >= 0) return;
        const m = construction.neededMaterials()[0] ?? 'stein';
        setHands(m, Math.floor(carryCap() / weightOf(m)));
        return;
      }
      case 'FillPiles':
        for (const p of resources.piles) if (p.x !== 0 || p.z !== 0) p.count = Math.floor(TUNING.pileCapacity / weightOf(p.material));
        break;
      case 'Build':
        fillTo(value / 100);
        break;
      case 'NextBuilding':
        fillTo(1);
        break;
      case 'ResetAll':
        construction.assign(new Construction(castle));
        team = new Team();
        resources = freshResources(castle, 1);
        placeWorkshop();
        setHands(null, 0);
        break;
      case 'MaxStats':
        for (const d of STAT_DEFS) team.levels[d.id] = team.level(d.id) + value;
        break;
      case 'Speed':
        gameSpeed = value;
        return;
      case 'ToSite': {
        const f = footprint(planOf(construction.building));
        standAt((f.minX + f.maxX) / 2, f.maxZ + 2.5, centreOf(construction.building));
        return;
      }
      case 'ToResources': {
        const n = resources.nodes.find((x) => x.kind === 'rock');
        if (n) standAt(n.x + 2.2, n.z + 1.2, new THREE.Vector3(n.x, 0, n.z));
        return;
      }
      case 'ToWorkshop':
        standAt(workshopFront.x, workshopFront.z, workshop.position);
        return;
    }
    if (carried * weightOf(carryM) > carryCap()) setHands(null, 0);
    sendWorld();
    broadcastState();
    saveNow();
  };
  net.on('cheat', (d) => net.isHost && runCheat(d.command as CheatCommand, d.value));
  const cheatMenu = new CheatMenu(runCheat);
  if (cheatsOn) {
    document.body.classList.add('cheats-on');
    document.getElementById('cheatBtn')!.addEventListener('click', () => cheatMenu.toggle());
    for (const type of ['pointerdown', 'mousedown'] as const) document.getElementById('cheatBtn')!.addEventListener(type, (e) => e.stopPropagation());
    window.addEventListener('keydown', (e) => {
      if (e.code === 'F1' && started) {
        e.preventDefault();
        cheatMenu.toggle();
      } else if (e.code === 'Escape') cheatMenu.close();
    });
  }

  // Debug / screenshot hooks (Playwright checks).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (window as any).__oms = {
    freeze: (on: boolean) => (player.frozen = on),
    teleport: (x: number, y: number, z: number, yaw = player.yaw) => {
      player.feet.set(x, y, z);
      player.yaw = yaw;
      player.lookYaw = yaw + Math.PI; // strafe: keep looking that way
      F.view.snap(player.feet);
    },
    fill: (fraction: number) => {
      fillTo(fraction);
      sendWorld();
      broadcastState();
    },
    aimAtGap: () => {
      const m = carryM ?? construction.neededMaterials()[0];
      const slot = m ? (construction.placeable(m)[0] ?? -1) : -1;
      if (slot < 0) return false;
      const c = castleSite.centerOf(construction.building, slot);
      const out = c.clone().sub(centreOf(construction.building)).setY(0).normalize();
      player.feet.set(c.x + out.x * 1.8, 0, c.z + out.z * 1.8);
      player.face(c);
      F.view.snap(player.feet);
      F.view.camera.updateMatrixWorld();
      const p = c.clone().project(F.view.camera);
      cursor.set(p.x, p.y);
      return slot;
    },
    cursorAt: (x: number, y: number, z: number) => {
      const p = new THREE.Vector3(x, y, z).project(F.view.camera);
      cursor.set(p.x, p.y);
    },
    camera: () => F.view.camera, // test hook
    ground: (x: number, z: number) => ({ depth: world.depthAt(x, z), bridge: world.bridgeAt(x, z) }), // test hook
    turn: (rad: number) => (F.view.spherical.theta += rad), // test hook: turn the camera only (as the middle button)
    viewAhead: (m: number) => (F.view.zoomAhead = m), // test hook: look-ahead at full zoom
    look: (rad: number) => {
      // test hook: mouse turning (camera and figure)
      F.view.spherical.theta += rad;
      player.lookYaw += rad;
    },
    yaw: () => player.yaw,
    zoom: (ratio: number) => {
      F.view.zoom.baseRatio = ratio;
      F.view.zoom.smoothedRatio = ratio;
    },
    swing: () => player.swingPick(),
    strike: (t: number | null, wrist?: number) => {
      player.posedStrike = t;
      if (wrist !== undefined) setWrist(wrist);
    },
    ladders: () => castleSite.ladders.map((l) => ({ x: l.base.x, z: l.base.z, ox: l.out.x, oz: l.out.z, top: l.top, visible: l.visible })),
    feet: () => ({ x: player.feet.x, y: player.feet.y, z: player.feet.z }),
    closeup: (px: number, py: number, pz: number, tx: number, ty: number, tz: number) => (closeup = px === undefined ? null : [new THREE.Vector3(px, py, pz), new THREE.Vector3(tx, ty, tz)]),
    give: (n: number, m: MaterialId = 'stein') => setHands(m, Math.min(Math.floor(carryCap() / weightOf(m)), (carryM === m ? carried : 0) + n)),
    team: (j?: Partial<ReturnType<Team['toJSON']>>) => {
      if (j) Object.assign(team, j);
      shop.render();
      return team.toJSON();
    },
    shop: (open: boolean, tab?: string) => {
      if (open) shop.open();
      else shop.close();
      if (tab) (document.querySelector(`#shop [data-tab="${tab}"]`) as HTMLElement | null)?.click();
    },
    workshop: () => ({ x: workshopFront.x, z: workshopFront.z }),
    save: () => saveNow(),
    hold: (down: boolean) => (mouseDown = down),
    aim: (x?: number, y?: number) => (x === undefined ? { ...ring } : (ring = { x, y: y ?? ring.y })), // test hook: the aiming ring (NDC)
    lanterns: () => world.lanterns.map((l) => ({ x: l.position.x, z: l.position.z })),
    siteLanterns: () => world.siteLanterns.map((l) => ({ x: l.position.x, y: l.position.y, z: l.position.z })),
    inside: () => ({ k: approachK, inside, hover: boardHover, shop: shop.isOpen, front: { x: workshopFront.x, z: workshopFront.z }, yaw: resources.workshop.yaw }), // test hook
    flight: () => ({ t: flight?.t ?? null, theta: F.view.spherical.theta, letter: letterEl.classList.contains('open'), body: document.body.className }), // test hook
    propSize: () => {
      const size = (o: THREE.Object3D): number[] => {
        const b = new THREE.Box3();
        o.traverse((c) => {
          if ((c as THREE.Mesh).isMesh && c.visible) b.expandByObject(c);
        });
        const v = b.getSize(new THREE.Vector3());
        return [v.x, v.y, v.z].map((n) => Math.round(n * 100) / 100);
      };
      return { lantern: size(world.lanterns[0]), bench: size(world.benches[0]), figure: size(myFig.root) };
    },
    grassPush: (s: number) => (world.grass.pushStrength.value = s),
    piles: () => resources.piles.map((p) => ({ ...p })),
    nodes: () => resources.nodes.map((n) => ({ ...n })),
    sawHorse: () => resources.sawHorse,
    nature: () => ({ bushes: world.bushSpots.slice(0, 40), flowers: world.flowerSpots.slice(0, 20) }),
    sfx: () => sfx.state,
    playSfx: (n: string) => sfx.play(n as never),
    music: () => ({ mode: music.mode, position: music.position, levels: music.levels, playing: music.playing, muted: music.muted, paused: music.paused, track: music.track }),
    musicEnd: (left = 1) => music.seekToEnd(left),
    cheat: (command: CheatCommand, value = 0) => runCheat(command, value),
    speed: () => gameSpeed,
    state: () => ({ times: team.times, building: construction.building, section: construction.activeSection(construction.building), placed: construction.count(construction.building), gold: team.gold, rolls: team.rolls, letters: team.letters, carried, carryKind: carryM, piles: resources.piles.map((p) => [p.material, p.count]), theta: F.view.spherical.theta, peers: others.size, isHost, code, day: F.day.progress }),
  };

  // ---- loop ---------------------------------------------------------------------------------------------------------
  let poseTimer = 0;
  let worldTimer = 0;
  const clock = new THREE.Clock();
  const fpsEl = document.getElementById('fps')!;
  let fpsFrames = 0;
  // Mouse captured again after any window: the first key or click in the running game (user 07.12.). Registered last,
  // so the handlers that close a window (E, a click on the close button) have run already.
  const captureAgain = (input: string): void => {
    if (pointerLock && recapture({ started, paused, windowOpen: windowOpen(), altFree, locked: pointerLock.locked }, input)) pointerLock.lock();
  };
  window.addEventListener('keydown', (e) => captureAgain(e.code));
  window.addEventListener('click', () => captureAgain('mouse'));
  let fpsTime = 0;
  const baseFov = F.view.camera.fov;
  const playerScreen = new THREE.Vector2();
  const velocity = new THREE.Vector3();
  const lastFeet = player.feet.clone();
  F.renderer.setAnimationLoop(() => {
    const realDt = clock.getDelta();
    if (F.view.camera.fov !== baseFov) {
      // the inside view widened it last frame; folio's own view (and its ground area) keeps its field of view
      F.view.camera.fov = baseFov;
      F.view.camera.updateProjectionMatrix();
    }
    const dt = paused && others.size === 0 ? 0 : Math.min(realDt, 0.05) * gameSpeed; // alone the pause stops the game
    // Active play time of the current building (concept: target times "werden gemessen"); real seconds, not the
    // cheat speed; not while paused or the tab is hidden.
    if (net.isHost && started && !paused && !flight && !letterEl.classList.contains('open') && document.visibilityState === 'visible' && construction.building <= castle.buildings.length) team.addTime(construction.building, Math.min(realDt, 0.05));
    fpsFrames++;
    fpsTime += realDt;
    if (fpsTime >= 0.5) {
      fpsEl.textContent = `${Math.round(fpsFrames / fpsTime)} FPS`;
      fpsFrames = 0;
      fpsTime = 0;
    }
    player.moveSpeed = team.stat('move') * loadFactor(carried * weightOf(carryM), carryCap(), team.has('leichterSchritt'));
    player.climbSpeed = TUNING.climbSpeed;
    player.blocked = !started || paused || shop.isOpen || cheatMenu.isOpen || flight !== null || letterEl.classList.contains('open');
    autosaveTimer -= dt;
    if (autosaveTimer <= 0) {
      autosaveTimer = TUNING.autosave;
      saveNow();
    }
    // chest popup: one after the other, 2.6 s each (TESTWERT), a short gap so the lid opens again
    chestTimer -= realDt;
    if (chestTimer <= 0 && chestPop.classList.contains('show')) chestPop.classList.remove('show');
    if (chestTimer <= -0.35 && chestQueue.length) {
      chestText.textContent = chestQueue.shift()!;
      chestPop.classList.add('show');
      chestTimer = 2.6;
    }
    toastTimer -= dt;
    if (toastTimer <= 0) toast.classList.remove('show');
    player.update(dt, castleSite.boxes(), circles(), castleSite.ladders);
    if (!started) {
      // title menu: the figure waves or hops every few seconds (user 05.12.)
      menuTime += realDt;
      const g = greetPose(menuTime);
      const f = player.fig;
      f.root.position.y += g.lift;
      if (g.waveArm) f.armL.rotation.set(g.waveArm.x, 0, -g.waveArm.z); // free hand, mirrored
      else if (g.lift > 0) {
        f.armL.rotation.set(-0.5, 0, 0);
        f.armR.rotation.set(-0.5, 0, 0);
      }
      f.root.updateMatrixWorld(true);
    }
    resources.update(dt);
    request.update(realDt);
    resourceView.sync(resources);
    resourceView.update(dt);
    // grass under the mining sites, painted again when they move (user 07.12.)
    const patches = sitePatches(resources);
    const bare = pileClearings(resources);
    const patchKey = [...patches, ...bare].map((p) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`).join(' ');
    if (patchKey !== grassKey) {
      grassKey = patchKey;
      world.grassUnder(patches, bare);
    }
    if (net.isHost && worldDirty) {
      worldTimer -= realDt;
      if (worldTimer <= 0) {
        worldTimer = 0.25; // at most 4 per second
        sendWorld();
      }
    }
    if (heldLantern >= 0) {
      holdLanternAt(heldLantern, player.feet, player.yaw);
      myFig.armL.rotation.set(-0.9, 0, -0.1);
      myFig.armR.rotation.set(-0.9, 0, 0.1);
    }
    const sp = player.chest.project(F.view.camera);
    playerScreen.set(sp.x * 0.5 + 0.5, -sp.y * 0.5 + 0.5);
    if (net.isHost && started && !paused) countWalk(Math.hypot(player.feet.x - lastFeet.x, player.feet.z - lastFeet.z));
    const ready = ordersReady(team);
    if (started && readyOrders >= 0 && ready > readyOrders) showToast('Auftrag erfüllt! Abholen im Auftragsbuch der Bauhütte', 3.5);
    readyOrders = started ? ready : -1;
    velocity.subVectors(player.feet, lastFeet).divideScalar(Math.max(dt, 1e-3));
    lastFeet.copy(player.feet);
    let focus = player.feet;
    if (flight) {
      const rockets = flight.update(realDt);
      const plan = castle.buildings[flight.building - 1];
      const c = buildingCentre(plan);
      focus = new THREE.Vector3(c.x, c.y, c.z);
      F.view.spherical.theta = flight.theta;
      F.view.updateOptimalArea();
      const spots = siteLanternSpots(plan);
      for (let k = 0; k < rockets; k++) {
        const r = rocketLaunch(rocketNo++, spots);
        effects.firework(new THREE.Vector3(r.spot.x, 0, r.spot.z), r.colour);
      }
      flightSkip.classList.toggle('show', flight.canSkip);
      if (flight.done) endFlight();
    }
    world.update(dt, focus, playerScreen, velocity.multiplyScalar(0.02), [player.feet, ...[...others.values()].map((o) => o.fig.root.position)]);
    // Ambience (sfxLogic.ambience): the leaves in the game, silent on the start screen and in the pause menu.
    sfx.ambience(ambience({ started, paused, wind: F.wind.strength.value, leaves: leavesLevel(player.feet.x, player.feet.z, world.treeSpots, 3, 25) }));
    sfx.setMuted(music.muted);

    if (pointerLock) {
      if (windowOpen()) pointerLock.unlock(); // windows need the normal mouse pointer
      // captured: the ring is the aim (placing blocks), the head looks at it (user 07.12.)
      if (pointerLock.locked) cursor.set(ring.x, ring.y);
    }
    {
      // head rest = a point just ahead of the chest (the old fixed aim); the head turns and tilts towards the ring
      const rest = player.chest.add(new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)).multiplyScalar(AIM.distance)).project(F.view.camera);
      head.x = headTilt(cursor.y - rest.y);
      head.y = headTurn(cursor.x - rest.x);
    }
    if (mouseTurned) {
      mouseTurned = false;
      F.view.updateOptimalArea(); // once per frame: the ground area of grass, shadows and fog follows the view
    }
    raycaster.setFromCamera(cursor, F.view.camera);
    swingTimer -= dt;
    let hint = '';
    const b = construction.building;
    // the whole ring counts (user 07.12.): its middle first, then 8 rays through its rim (radius RING_R px)
    const ringRays = (): THREE.Vector3[] => {
      const dirs = [raycaster.ray.direction.clone()];
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        rimCaster.setFromCamera(new THREE.Vector2(cursor.x + (Math.cos(a) * RING_R * 2) / innerWidth, cursor.y + (Math.sin(a) * RING_R * 2) / innerHeight), F.view.camera);
        dirs.push(rimCaster.ray.direction.clone());
      }
      return dirs;
    };
    const target = carried > 0 && carryM && sawTimer < 0 ? castleSite.findTarget(raycaster.ray.origin, ringRays(), player.chest, carryM) : -1;
    // left button held: the figure turns to the ground point under the cursor (on its own height), WASD relative to it
    groundPlane.constant = -player.feet.y;
    player.aim = !strafeOn && started && mouseDown && raycaster.ray.intersectPlane(groundPlane, aimPoint) ? aimPoint : null;
    const node = carried === 0 && heldLantern < 0 && player.feet.y < 0.3 ? resourceView.nodeAt(player.feet.x, player.feet.z, TUNING.reach) : null;
    const pile = pileNear();
    const nearLocked = construction.locked() && b <= castle.buildings.length && centreOf(b).distanceTo(player.feet.clone().setY(0)) < 9;
    // leaving the saw horse or changing hands cancels sawing (review fix)
    if (sawTimer >= 0 && !sawKeepsGoing({ carryM, carried, atSaw: resourceView.sawAt(player.feet.x, player.feet.z, 1.2) })) sawTimer = -1;
    if (sawTimer >= 0) {
      hint = 'Sägen …';
      sawTimer -= dt;
      if (sawTimer < 0) {
        let ok = false;
        if (net.isHost) {
          ok = resources.saw();
          if (ok) {
            team.count('saw');
            setHands('holz', carried - 1);
            worldDirty = true;
            sfx.play('stone_to_pile');
          } else showToast('Der Bretterhaufen ist voll');
        } else if (request.start()) {
          net.send('saw', {});
          ok = carried > 1; // the guest's hands drop when the host answers
        }
        if (ok && carryM === 'holz' && carried > (net.isHost ? 0 : 1)) sawTimer = TUNING.sawTime; // the next log
      }
    } else if (target >= 0) {
      hint = `Halten: ${MATERIAL[carryM!].name} setzen`;
      if (mouseDown) {
        player.face(castleSite.centerOf(b, target));
        if (holdSlot !== target) {
          holdSlot = target;
          holdTime = 0;
        }
        holdTime += dt;
        if (holdTime >= team.stat('place')) {
          holdTime = 0;
          holdSlot = -1;
          if (net.isHost) {
            const m = carryM!;
            if (hostPlace(target, m, net.selfId)) setHands(m, carried - 1);
          } else if (request.start()) {
            net.send('place', { i: target, m: carryM! });
          }
        }
      } else {
        holdSlot = -1;
        holdTime = 0;
      }
    } else if (heldLantern >= 0) {
      hint = 'E: Laterne abstellen';
    } else if (node) {
      const needsAxe = node.kind !== 'rock' && team.letters < 1;
      if (!needsAxe) player.tool = toolFor(node.kind); // the right tool in hand (user 06.12.: automatic)
      const behindBrush = node.kind === 'tree' && resources.brushStanding();
      const m: MaterialId = node.kind === 'rock' ? 'stein' : 'holz';
      const pickHint = pile && pile.count > 0 ? ` · E: ${pile.count} ${MATERIAL[pile.material].name} aufheben` : '';
      if (needsAxe) hint = 'Dafür brauchst du eine Axt (Zunftbrief der Feldsteinmauer)';
      else if (behindBrush) hint = 'Erst das Gestrüpp roden';
      else if (node.kind !== 'brush' && resources.pileRoom(m) <= 0) hint = `Haufen voll${pickHint || ' – am Haufen aufheben'}`;
      else {
        const sc = strikeCount(node.hp, strikesNeeded(node.kind));
        hint = `Klicken: ${node.kind === 'rock' ? 'abbauen' : node.kind === 'tree' ? 'fällen' : 'roden'} (${sc.done}/${sc.need})${pickHint}`;
        if (mouseDown && swingTimer <= 0) {
          swingTimer = TUNING.swingCooldown;
          player.face(new THREE.Vector3(node.x, 0, node.z));
          player.swingPick();
          miningNode = node.id; // counted when the pick lands (player.onImpact)
        }
      }
    } else if (nearWorkshop() && carried === 0) {
      hint = 'E: Bauhütte – Werte, Werkzeuge, Skillbaum';
    } else if (carryM === 'holz' && carried > 0 && resourceView.sawAt(player.feet.x, player.feet.z, 1.2)) {
      hint = 'E: Stämme zu Brettern sägen';
    } else if (pile && carried > 0 && carryM === pile.material && construction.placeable(carryM).length === 0) {
      hint = `E: ${MATERIAL[carryM].name} zurücklegen`;
    } else if (pile && pile.count > 0 && (carried === 0 || carryM === pile.material) && freeTE() >= weightOf(pile.material)) {
      hint = `E: ${MATERIAL[pile.material].name} aufheben (${pile.count} da)`;
    } else if (nearLocked) {
      hint = `${planOf(b).name}: kommt mit der nächsten Etappe`;
    } else if (carried === 0 && nearestLantern() >= 0) {
      hint = 'E: Laterne aufheben';
    } else if (carried > 0 && carryM && construction.placeable(carryM).length === 0) {
      hint = `Hier wird gerade kein ${MATERIAL[carryM].name} gebraucht – E am Haufen: zurücklegen`;
    } else if (carried > 0) {
      hint = pointerLock ? 'Zu einem leuchtenden Platz drehen' : 'Mit der Maus auf einen leuchtenden Platz zeigen';
    } else if (construction.locked()) {
      hint = 'Etappe 1 geschafft – mehr kommt mit der nächsten Etappe';
    } else {
      const need = construction.neededMaterials().map((m) => MATERIAL[m].name).join(', ');
      hint = `Gebraucht: ${need} – an den Abbauorten holen`;
    }
    castleSite.setHighlight(target);
    castleSite.update();
    player.setCarried(carried, shapeOf(carryM));
    myFig.head!.rotation.set(head.x, head.y, 0, 'YXZ');
    if (heldLantern >= 0) myFig.pick.visible = myFig.axe.visible = false;
    effects.update(dt);

    for (const o of others.values()) {
      const r = o.fig.root;
      if ((o.pose.lantern ?? -1) >= 0) holdLanternAt(o.pose.lantern!, r.position, o.pose.yaw);
      const goal = new THREE.Vector3(o.pose.x, o.pose.y, o.pose.z);
      const moving = r.position.distanceTo(goal) > 0.02;
      r.position.lerp(goal, Math.min(1, dt * 12));
      r.rotation.y = o.pose.yaw;
      o.walk = moving ? o.walk + dt * 9 : 0;
      const s = Math.sin(o.walk) * (moving ? 0.6 : 0);
      o.fig.legL.rotation.x = s;
      o.fig.legR.rotation.x = -s;
      o.fig.head!.rotation.set(o.pose.head?.[0] ?? 0, o.pose.head?.[1] ?? 0, 0, 'YXZ');
      const c = o.pose.carry ?? 0;
      showCarry(o.fig, c, o.pose.carryKind ?? 'stone', o.pose.tool ?? 'pick');
      if ((o.pose.lantern ?? -1) >= 0) o.fig.pick.visible = o.fig.axe.visible = false;
      o.fig.armL.rotation.set(c > 0 ? -1.0 : -s * 0.8, 0, c > 0 ? -0.22 : 0);
      o.fig.armR.rotation.set(c > 0 ? -1.0 : s * 0.8, 0, c > 0 ? 0.22 : 0);
      r.rotation.order = 'YXZ';
      r.rotation.x = 0;
      const st = o.pose.strike ?? -1;
      if (st >= 0 && c === 0) {
        const p = strikePose(st);
        const a = strikeArms(p);
        o.fig.armR.rotation.set(a.pick.x, 0, a.pick.z);
        o.fig.armL.rotation.set(a.free.x, 0, a.free.z);
        r.rotation.x = p.lean;
        o.fig.legL.rotation.x = -0.35 * p.grip;
        o.fig.legR.rotation.x = 0.25 * p.grip;
      }
    }
    poseTimer -= dt;
    if (poseTimer <= 0) {
      poseTimer = 0.08;
      net.send('pose', { x: player.feet.x, y: player.feet.y, z: player.feet.z, yaw: player.yaw, carry: carried, carryKind: shapeOf(carryM), lantern: heldLantern, strike: player.strikeT, tool: player.tool, head: [head.x, head.y] });
    }

    const plan = castle.buildings[b - 1];
    if (plan) {
      const k = construction.activeSection(b);
      const sec = plan.sections[Math.min(k, plan.sections.length - 1)];
      const inSec = construction.placed(b).slice(sec.from, sec.to + 1).filter(Boolean).length;
      ui.building.textContent = plan.name;
      const cheapest = Math.min(...STAT_DEFS.filter((d) => d.id !== 'strike' || team.stat('strike') > 1).map((d) => team.statCost(d.id)));
      const bars = progressBars({ gold: team.gold, cheapest, inSection: inSec, sectionTotal: sec.to - sec.from + 1 });
      ui.barUpgrade.style.width = `${bars.upgrade * 100}%`;
      ui.barStage.style.width = `${bars.stage * 100}%`;
      ui.barRoll.style.width = `${bars.roll * 100}%`;
      ui.progress.textContent = construction.locked() ? 'kommt mit der nächsten Etappe' : `Abschnitt ${Math.min(k + 1, plan.sections.length)}/${plan.sections.length}: ${sec.name} · ${inSec}/${sec.to - sec.from + 1}`;
    }
    ui.gold.textContent = `${Math.floor(team.gold + 1e-9)}`;
    ui.carryName.textContent = carryM ? `Tragen: ${MATERIAL[carryM].name}` : 'Tragen';
    ui.carry.textContent = `${(carried * weightOf(carryM)).toLocaleString("de-DE")} / ${carryCap().toLocaleString("de-DE")} TE`;
    ui.milestone.textContent = `Zunftbriefe ${team.letters}`;
    ui.rolls.textContent = `${team.rolls}`;
    if (inside) hint = 'Tafel oder Buch anklicken · Blaupause mit der Maus drehen · Esc: hinaus';
    ui.hint.textContent = hint;
    const bar = toolBar(team.letters >= 1 ? { pick: team.tool('pick'), axe: team.tool('axe') } : { pick: team.tool('pick') }, player.tool)
      .map((t) => `<span class="tool${t.active ? ' on' : ''}">${t.name}</span>`).join('');
    if (ui.tools.innerHTML !== bar) ui.tools.innerHTML = bar;
    const k = sawTimer >= 0 ? 1 - sawTimer / TUNING.sawTime : holdSlot >= 0 ? holdTime / team.stat('place') : 0;
    ui.ring.style.background = k > 0 ? `conic-gradient(#ffd166 ${k * 360}deg, rgba(255,255,255,.18) 0)` : 'none';
    ui.ring.style.mask = 'radial-gradient(circle, transparent 7px, #000 8px)';
    ui.ring.classList.toggle('aim', ringShown({ started, locked: !!pointerLock?.locked, windowOpen: windowOpen() }));
    ui.ring.style.left = `${(cursor.x * 0.5 + 0.5) * innerWidth}px`;
    ui.ring.style.top = `${(-cursor.y * 0.5 + 0.5) * innerHeight}px`;
    mpPeers.textContent = others.size === 0 ? 'Noch allein im Raum' : `${others.size + 1} Spieler im Raum`;
    mpBadge.textContent = `${others.size + 1}`;
    mpBadge.style.display = others.size > 0 ? 'block' : 'none';

    // Bauhütte from inside: from WORKSHOP_VIEW.from m the camera glides towards the inside view, coupled to the distance;
    // at WORKSHOP_VIEW.inside m it is there (user 07.12.).
    {
      const cam = F.view.camera;
      const d = Math.hypot(player.feet.x - workshopFront.x, player.feet.z - workshopFront.z);
      if (insideLeft && d > WORKSHOP_VIEW.inside + 1) insideLeft = false;
      const openSide = workshop.worldToLocal(player.feet.clone()).z > -1.3; // not behind the back wall
      const target = started && !paused && !flight && !insideLeft && player.feet.y < 0.3 ? approachShare(d, openSide) : 0;
      approachK += (target - approachK) * Math.min(1, realDt * 8);
      if (approachK < 1e-3) approachK = 0;
      const wasInside = inside;
      inside = target === 1 && approachK > 0.97;
      if (inside && !wasInside) mouseDown = false;
      if (!inside) interior.dragging = false;
      myFig.root.visible = approachK < 0.9; // the figure would stand in the picture
      if (approachK > 0) {
        const b = Math.min(construction.building, castle.buildings.length);
        const key = `${b}:${construction.count(b)}:${construction.activeSection(b)}`;
        if (key !== blueprintKey) {
          blueprintKey = key;
          interior.setBlueprint(blueprintLayout(castle.buildings[b - 1], construction.placed(b), construction.activeSection(b)));
        }
        const inPos = new THREE.Vector3(...WORKSHOP_VIEW.camera).applyMatrix4(workshop.matrixWorld);
        const inLook = new THREE.Vector3(...WORKSHOP_VIEW.look).applyMatrix4(workshop.matrixWorld);
        const inQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(inPos, inLook, cam.up));
        cam.position.lerp(inPos, approachK);
        cam.quaternion.slerp(inQ, approachK);
        cam.fov = baseFov + (WORKSHOP_VIEW.fov - baseFov) * approachK;
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
        pickRay.setFromCamera(cursor, cam);
        boardHover = inside && !realWindowOpen() ? interior.pick(pickRay) : null;
        canvas.style.cursor = boardHover ? 'pointer' : '';
        interior.update(realDt, boardHover);
      } else boardHover = null;
    }
    if (closeup) {
      F.view.camera.position.copy(closeup[0]);
      F.view.camera.lookAt(closeup[1]);
      F.view.camera.updateMatrixWorld();
    }
    updateMarkers();
    markers.update(F.view.camera, document.body.classList.contains('started') && !shop.isOpen && !cheatMenu.isOpen && !flight && approachK < 0.5);
    world.pipeline.render();
    // the first frames compile the shaders; only then is the game really ready
    if (++framesDrawn === 3) {
      loadBar.style.width = '100%';
      start.classList.remove('loading');
      refreshMenu();
    }
  });
}

main().catch((e) => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;left:10px;bottom:10px;color:#fff">${String(e)}</pre>`);
});
