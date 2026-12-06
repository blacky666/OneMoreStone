import * as THREE from 'three/webgpu';
import { TitleMusic } from './audio/music';
import { MAP, TUNING } from './config';
// Old fixed spots until the stage-1 rewiring (Task 9) replaces them with castle site and wandering resources.
const OLD_MAP = { site: { x: 0, z: 0 }, quarry: { x: 40, z: 18 }, workshop: { x: -18, z: -16 } } as const;
import { goldForStone, milestones, type BuildingJson } from './game/buildState';
import { Sfx } from './audio/sfx';
import { ambience, distanceGain, leavesLevel, surface } from './audio/sfxLogic';
import { Effects, Pile } from './game/effects';
import { WORKSHOP_COLLIDERS } from './game/workshop';
import { PointerLock, turnByMouse } from './game/strafe';
import { loadSettings, type Settings } from './game/settings';
import { greetPose } from './game/greet';
import { SettingsWindow, currentMenuPage, showMenuPage } from './ui/menu';
import { joinCode } from './net/room';
import { Player, setWrist, showCarry, STRIKE_END, strikeArms, strikePose, type FigureParts, type Obstacle } from './game/player';
import { HelperClock, helperStrikeT, HELPER_SWING_PERIOD } from './game/helper';
import { TeamProgress } from './game/progress';
import { clearSave, readSave, writeSave } from './game/save';
import { Shop } from './ui/shop';
import { ICONS, Markers } from './ui/markers';
import { CheatMenu } from './ui/cheatMenu';
import { CHEAT_PARAM, LOCAL_CHEATS, cheatsEnabled, type CheatCommand } from './game/cheats';
import { UPGRADES } from './game/progress';
import { Net, roomFromUrl, type Pose } from './net/net';
import { F } from './folio/core';
import { MeshDefaultMaterial, paletteMaterial } from './folio/material';
import { createWorld } from './folio/world';
import { Site } from './world/site';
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
  const [figureScene, pickScene, stoneScene, rockScene, workshopScene] = await Promise.all([
    world.gltf('../models/figure.glb'),
    world.gltf('../models/pickaxe.glb'),
    world.gltf('../models/stone.glb'),
    world.gltf('../models/rock.glb'),
    world.gltf('../models/workshop.glb'),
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
    const armL = part('armL');
    const armR = part('armR');
    const legL = part('legL');
    const legR = part('legR');
    const pick = pickScene.children[0].clone();
    pick.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh) {
        m.material = palette;
        m.castShadow = true;
      }
    });
    // In the right hand: handle forward, head standing upright in the swing plane.
    // model: handle along +Y, head arc along X -> arm space: handle forward (+Z), head arc vertical (+Y)
    pick.position.set(0, -0.54, 0.02);
    pick.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
    armR.add(pick);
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
    return { root, armL, armR, legL, legR, pick, carry, carryLog };
  };

  const building = (await (await fetch('./smithy.json')).json()) as BuildingJson;
  const site = new Site(scene, building, stoneGeo, palette, wood);
  const quarry = new THREE.Vector3(OLD_MAP.quarry.x, 0, OLD_MAP.quarry.z);
  // Way markers at the screen edge for the three places the loop runs between (user 05.12.).
  const markers = new Markers(
    [
      { pos: new THREE.Vector3(OLD_MAP.quarry.x, 1, OLD_MAP.quarry.z), icon: ICONS.quarry, title: 'Steinbruch' },
      { pos: new THREE.Vector3(OLD_MAP.site.x, 1.5, OLD_MAP.site.z), icon: ICONS.site, title: 'Baustelle' },
      { pos: new THREE.Vector3(OLD_MAP.workshop.x, 1.5, OLD_MAP.workshop.z), icon: ICONS.workshop, title: 'Bauhütte' },
    ],
    document.getElementById('hud')!,
  );
  const rock = meshOf(rockScene).clone();
  rock.material = palette;
  rock.castShadow = true;
  rock.receiveShadow = true;
  rock.position.copy(quarry);
  rock.scale.setScalar(0.62);
  scene.add(rock);
  // Bauhütte: open front towards the smithy. Collision: posts, back wall, bench, the stones outside (model metres).
  const workshop = meshOf(workshopScene).clone();
  workshop.material = palette;
  workshop.castShadow = true;
  workshop.receiveShadow = true;
  const workshopPos = new THREE.Vector3(OLD_MAP.workshop.x, 0, OLD_MAP.workshop.z);
  workshop.position.copy(workshopPos);
  workshop.rotation.y = Math.atan2(OLD_MAP.site.x - OLD_MAP.workshop.x, OLD_MAP.site.z - OLD_MAP.workshop.z); // model front = +Z
  scene.add(workshop);
  workshop.updateMatrixWorld();
  const workshopFront = new THREE.Vector3(0, 0, 1.6).applyMatrix4(workshop.matrixWorld);
  for (const [x, z, r] of WORKSHOP_COLLIDERS) {
    // model y (Blender) -> glTF -z
    const w = new THREE.Vector3(x, 0, -z).applyMatrix4(workshop.matrixWorld);
    world.trunks.push({ x: w.x, z: w.z, r });
  }
  const circles: Obstacle[] = [{ x: quarry.x, z: quarry.z, r: 1.5 }, ...world.trunks];
  const toSite = new THREE.Vector3().subVectors(new THREE.Vector3(), quarry).setY(0).normalize();
  const quarryPile = new Pile(scene, quarry.clone().addScaledVector(toSite, 4.2).add(new THREE.Vector3(toSite.z, 0, -toSite.x).multiplyScalar(2.6)), Math.atan2(toSite.x, toSite.z), stoneGeo, palette);
  const effects = new Effects(scene, stoneGeo, palette);

  const myFig = makeFigure();
  const player = new Player(myFig, () => F.view.spherical.theta);
  // Strafe control is the test default (user 05.12.); ?steuerung=alt gives the previous one (git tag steuerung-v1).
  const strafeOn = new URLSearchParams(location.search).get('steuerung') !== 'alt';
  player.strafe = strafeOn;
  player.lookYaw = F.view.spherical.theta;
  player.depthAt = world.depthAt;
  player.bridgeAt = world.bridgeAt;
  player.feet.set(MAP.start.x, 0, MAP.start.z);
  player.yaw = Math.PI / 2; // towards the smithy (+x)
  player.update(0, [], circles, []);

  // ---- lanterns: the small ones can be picked up (E) and set down elsewhere to light the site (user 04.12.) -----------
  const lanternGround = world.lanterns.map((l) => l.position.y);
  const lanternCircles: Obstacle[] = world.lanterns.map((l) => ({ x: l.position.x, z: l.position.z, r: 0.45 * l.scale.x }));
  circles.push(...lanternCircles);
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
  let team = new TeamProgress();
  let carried = 0;
  let pendingPile = 0; // stones in flight to the heap
  let incoming = 0;
  let hits = 0;
  let swingTimer = 0;
  let miningSwing = false;
  let rockShake = 0;
  let buyPending = false; // guest: an upgrade was requested from the host
  // Sounds away from the player fade with distance (heap, building site), TESTWERT 3..25 m.
  const heard = (at: THREE.Vector3): number => distanceGain(player.feet.distanceTo(at), 3, 25);
  // Footsteps: grass or dirt from the terrain paint; on stones and ladders the dirt step (step_stone/ladder come later).
  player.onStep = (climbing) => {
    const g = world.groundAt(player.feet.x, player.feet.z);
    sfx.play(!climbing && player.feet.y < 0.3 && surface(g.grass, g.paved) === 'grass' ? 'step_grass' : 'step_dirt');
  };
  // Feedback on every strike: chips and sparks fly off the rock towards the player, the rock twitches; the finished
  // stone leaves with a bigger burst.
  player.onImpact = () => {
    if (!miningSwing) return;
    miningSwing = false;
    const toPlayer = new THREE.Vector3(player.feet.x - quarry.x, 0, player.feet.z - quarry.z).normalize();
    const at = quarry.clone().addScaledVector(toPlayer, 1.0).setY(0.7);
    const done = ++hits >= team.stat('hits');
    sfx.play('pick_hit');
    if (done) sfx.play('rock_crack');
    effects.hit(at, toPlayer, done ? 20 : 10, done ? 14 : 8);
    rockShake = done ? 0.25 : 0.12;
    if (!done) return;
    hits = 0;
    stoneToPile(quarry.clone().setY(1.2));
  };
  // A finished stone flies from the rock onto the heap beside it.
  function stoneToPile(from: THREE.Vector3): void {
    const index = quarryPile.count + pendingPile;
    pendingPile++;
    effects.fly(from, () => quarryPile.slot(index), () => {
      pendingPile--;
      quarryPile.set(quarryPile.count + 1);
      sfx.play('stone_to_pile', heard(quarryPile.position));
    });
  }

  // ---- Steinbrecher-Geselle: after the purchase he stands at the rock (on the side away from the heap) and mines ----
  const helperFig = makeFigure(3);
  const pileSide = new THREE.Vector3(toSite.z, 0, -toSite.x);
  const helperPos = quarry.clone().addScaledVector(pileSide, -2.1).addScaledVector(toSite, 0.4).setY(0); // TESTWERT spot
  helperFig.root.position.copy(helperPos);
  helperFig.root.rotation.order = 'YXZ';
  helperFig.root.rotation.y = Math.atan2(quarry.x - helperPos.x, quarry.z - helperPos.z);
  const helperClock = new HelperClock();
  const helperCircle: Obstacle = { x: helperPos.x, z: helperPos.z, r: 0.4 };
  const circlesWithHelper = [...circles, helperCircle];
  let helperTime = 0;
  let helperLastT = -1;
  function updateHelper(dt: number): void {
    const interval = team.stat('helper');
    const active = interval > 0;
    helperFig.root.visible = active;
    if (!active) {
      helperClock.update(dt, 0, 0);
      return;
    }
    const room = quarryPile.capacity - quarryPile.count - pendingPile;
    const done = helperClock.update(dt, interval, room);
    for (let i = 0; i < done; i++) stoneToPile(quarry.clone().setY(1.2));
    // swing rhythm; at a full heap he rests
    helperTime += room > 0 ? dt : 0;
    const t = room > 0 ? helperStrikeT(helperTime, HELPER_SWING_PERIOD) : -1;
    const f = helperFig;
    if (t >= 0) {
      const p = strikePose(t);
      const a = strikeArms(p);
      f.armR.rotation.set(a.pick.x, 0, a.pick.z);
      f.armL.rotation.set(a.free.x, 0, a.free.z);
      f.root.rotation.x = p.lean;
      f.legL.rotation.x = -0.35 * p.grip;
      f.legR.rotation.x = 0.25 * p.grip;
      if (helperLastT < STRIKE_END && t >= STRIKE_END) {
        const toHelper = new THREE.Vector3(helperPos.x - quarry.x, 0, helperPos.z - quarry.z).normalize();
        effects.hit(quarry.clone().addScaledVector(toHelper, 1.0).setY(0.7), toHelper, 6, 4);
        rockShake = Math.max(rockShake, 0.08);
      }
    } else {
      f.armR.rotation.set(0, 0, 0);
      f.armL.rotation.set(0, 0, 0);
      f.root.rotation.x = 0;
      f.legL.rotation.x = 0;
      f.legR.rotation.x = 0;
    }
    helperLastT = t;
  }
  let holdSlot = -1;
  let holdTime = 0;
  let mouseDown = false;
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const aimPoint = new THREE.Vector3();
  const marks = milestones(site.state.total);
  const cursor = new THREE.Vector2(0, 0);
  const raycaster = new THREE.Raycaster();
  let closeup: [THREE.Vector3, THREE.Vector3] | null = null; // screenshot camera override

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
  const showToast = (text: string): void => {
    toast.textContent = text;
    toast.classList.add('show');
    toastTimer = 2.5;
  };
  // Host: a stone was placed - gold for it, a Meisterrolle at each milestone, tell everybody.
  const awardPlaced = (slot: number): void => {
    team.gold += goldForStone(building.slots[slot].course, team.stat('goldMul'));
    if (marks.includes(site.state.count + 1)) {
      team.rolls += 1;
      showToast('Meisterrolle erhalten!');
      sfx.play('milestone');
    }
  };
  const sendTeam = (): void => net.send('team', team.toJSON());
  const applyPlaced = (slot: number, by: string): void => {
    site.state.place(slot);
    const from = by === net.selfId ? player.handPosition() : (others.get(by)?.fig.root.position.clone().setY(1.3) ?? site.centers[slot].clone().setY(3));
    const q = new THREE.Quaternion();
    site.transforms[slot].decompose(new THREE.Vector3(), q, new THREE.Vector3());
    effects.fly(from, () => site.centers[slot], () => {
      site.show(slot);
      effects.burst(site.centers[slot]);
      sfx.play('stone_place', heard(site.centers[slot]));
    }, q);
  };

  net.on('place', (d, from) => {
    if (!net.isHost || !site.state.isPlaceable(d.slot)) return;
    awardPlaced(d.slot);
    applyPlaced(d.slot, from);
    net.send('placed', { slot: d.slot, by: from });
    sendTeam();
  });
  net.on('placed', (d) => {
    if (net.isHost) return;
    if (d.by === net.selfId) carried = Math.max(0, carried - 1);
    applyPlaced(d.slot, d.by);
  });
  net.on('state', (d) => {
    if (net.isHost) return;
    site.state.load([...d.placed].map((ch) => ch === '1'));
    site.showAll();
    team = TeamProgress.from(d.team);
    quarryPile.set(d.pile);
    carried = Math.min(carried, team.stat('carry'));
  });
  net.on('team', (d) => {
    if (net.isHost) return;
    if (d.rolls > team.rolls) {
      showToast('Meisterrolle erhalten!');
      sfx.play('milestone');
    }
    if (buyPending && d.gold < team.gold) sfx.play('buy_coins');
    buyPending = false;
    team = TeamProgress.from(d);
    shop.render();
  });
  net.on('buy', (d) => {
    if (!net.isHost) return;
    if (d.kind === 'upgrade' ? team.buyUpgrade(d.id) : team.buySkill(d.id)) {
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
    o.pose = p;
  });
  net.on('lantern', (d) => setLantern(d.i, d.x, d.z, d.yaw));
  net.on('lanterns', (d) => {
    for (let i = 0; i * 3 < d.list.length; i++) setLantern(i, d.list[i * 3], d.list[i * 3 + 1], d.list[i * 3 + 2]);
  });
  net.onJoin = (id) => {
    if (!net.isHost) return;
    net.send('state', { placed: site.state.placed.map((x) => (x ? '1' : '0')).join(''), team: team.toJSON(), pile: quarryPile.count }, id);
    net.send('lanterns', { list: world.lanterns.flatMap((l) => [l.position.x, l.position.z, l.rotation.y]) }, id);
  };
  net.onLeave = (id) => {
    const o = others.get(id);
    if (o) scene.remove(o.fig.root);
    others.delete(id);
  };

  const AIM_AHEAD = 1.2; // m in front of the chest, TESTWERT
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
  const TITLE_SPOT = { x: 5.15, z: -20.73, yaw: -2.471 };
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
    } else if (started && !windowOpen()) openPause();
  });
  let framesDrawn = 0;
  const canvas = F.renderer.domElement;
  // Strafe: the captured mouse turns the view (and the figure); captured from the start click on (user 05.12.).
  let mouseTurned = false;
  const windowOpen = (): boolean => shop.isOpen || cheatMenu.isOpen || mp.classList.contains('open') || settingsWin.isOpen;
  const pointerLock = strafeOn
    ? new PointerLock(canvas, (dx, middle) => {
        // mouse movement turns camera and figure; with the middle button held only the camera (user 05.12.)
        const d = dx * settings.mouseSensitivity;
        F.view.spherical.theta = turnByMouse(F.view.spherical.theta, d);
        if (!middle) player.lookYaw = turnByMouse(player.lookYaw, d);
        mouseTurned = true;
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
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button === 0 && started) mouseDown = true;
  });
  window.addEventListener('pointerup', (e) => {
    if (e.button === 0) mouseDown = false;
  });
  const nearWorkshop = (): boolean => player.feet.y < 0.3 && Math.hypot(player.feet.x - workshopFront.x, player.feet.z - workshopFront.z) < TUNING.workshopReach;
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyE' || e.repeat || !started || paused) return;
    if (shop.isOpen) {
      shop.close();
      return;
    }
    if (heldLantern < 0 && nearWorkshop()) {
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
    const pileDist = player.feet.distanceTo(quarryPile.position);
    const li = nearestLantern();
    const lanternDist = li >= 0 ? Math.hypot(world.lanterns[li].position.x - player.feet.x, world.lanterns[li].position.z - player.feet.z) : Infinity;
    if (quarryPile.count > 0 && pileDist < 2.5 && pileDist <= lanternDist) {
      const take = Math.min(quarryPile.count, team.stat('carry') - carried - incoming);
      if (take > 0) {
        quarryPile.set(quarryPile.count - take);
        carried += take;
        sfx.play('stone_pickup');
      }
    } else if (li >= 0 && carried === 0 && incoming === 0) {
      heldLantern = li;
    }
  });

  const ui = {
    progress: document.getElementById('progress')!,
    gold: document.getElementById('gold')!,
    carry: document.getElementById('carry')!,
    milestone: document.getElementById('milestone')!,
    rolls: document.getElementById('rolls')!,
    hint: document.getElementById('hint')!,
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

  // ---- Bauhütte: upgrades and skill tree (the host decides; guests send a request) ------------------------------------
  const AVAILABLE = new Set(['pickaxe', 'carry', 'move', 'place', 'helper']); // tracks whose feature exists in this build
  const buy = (kind: 'upgrade' | 'skill', id: string): void => {
    if (!net.isHost) {
      if (kind === 'upgrade') buyPending = true; // the coins sound when the host's answer shows the gold spent
      net.send('buy', { kind, id });
      return;
    }
    if (kind === 'upgrade' ? team.buyUpgrade(id) : team.buySkill(id)) {
      if (kind === 'upgrade') sfx.play('buy_coins');
      sendTeam();
      shop.render();
    }
  };
  const shop = new Shop(() => team, (id) => AVAILABLE.has(id), (id) => buy('upgrade', id), (id) => buy('skill', id));
  window.addEventListener('keydown', (e) => e.code === 'Escape' && shop.close());

  let skipSave = false; // "Neues Spiel": the save was deleted, leaving the page must not write it again
  // ---- save game (host only): one slot, autosave and on leaving the page ---------------------------------------------
  const saveNow = (): void => {
    if (!net.isHost || skipSave) return;
    writeSave({
      v: 1,
      building: building.name,
      placed: site.state.placed.map((x) => (x ? '1' : '0')).join(''),
      team: team.toJSON(),
      pile: quarryPile.count + pendingPile,
      lanterns: world.lanterns.flatMap((l, i) => (i === heldLantern ? [player.feet.x, player.feet.z, player.yaw] : [l.position.x, l.position.z, l.rotation.y])),
      savedAt: Date.now(),
    });
  };
  const saved = net.isHost ? readSave() : null;
  if (saved && saved.building === building.name && saved.placed.length === site.state.total) {
    site.state.load([...saved.placed].map((ch) => ch === '1'));
    site.showAll();
    team = TeamProgress.from(saved.team);
    quarryPile.set(Math.min(saved.pile, quarryPile.capacity));
    for (let i = 0; i * 3 < saved.lanterns.length; i++) setLantern(i, saved.lanterns[i * 3], saved.lanterns[i * 3 + 1], saved.lanterns[i * 3 + 2]);
  }
  let autosaveTimer = TUNING.autosave;
  addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && saveNow());

  // ---- test menu (?cheat=<code>, icon top right or F1) ---------------------------------------------------------------
  let gameSpeed = 1;
  const broadcastState = (): void => {
    site.showAll();
    net.send('state', { placed: site.state.placed.map((x) => (x ? '1' : '0')).join(''), team: team.toJSON(), pile: quarryPile.count });
    shop.render();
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
      case 'FillHands':
        if (heldLantern < 0) carried = team.stat('carry');
        return;
      case 'FillPiles':
        quarryPile.set(Math.min(quarryPile.capacity, quarryPile.count + value));
        break;
      case 'Build':
        site.state.buildTo(value / 100);
        break;
      case 'ResetLevel':
        site.state.buildTo(0);
        quarryPile.set(0);
        break;
      case 'MaxUpgrades':
        for (const u of UPGRADES) if (AVAILABLE.has(u.id)) team.levels[u.id] = u.values.length - 1;
        break;
      case 'ResetProgress':
        team = new TeamProgress();
        break;
      case 'Speed':
        gameSpeed = value;
        return;
      case 'ToQuarry':
        player.feet.set(quarry.x - 2.5, 0, quarry.z + 1.5);
        player.face(quarry);
        F.view.snap(player.feet);
        return;
      case 'ToSite':
        player.feet.set(OLD_MAP.site.x + 6, 0, OLD_MAP.site.z + 6);
        F.view.snap(player.feet);
        return;
      case 'ToWorkshop':
        player.feet.set(workshopFront.x, 0, workshopFront.z);
        F.view.snap(player.feet);
        return;
    }
    carried = Math.min(carried, team.stat('carry'));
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

  const nearRock = (): boolean => Math.hypot(player.feet.x - quarry.x, player.feet.z - quarry.z) < 1.5 + TUNING.reach;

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
      const n = Math.round(fraction * site.state.total);
      for (let k = 0; k < n; k++) {
        const next = site.state.placed.findIndex((_, i) => site.state.isPlaceable(i));
        if (next < 0) break;
        site.state.place(next);
      }
      site.showAll();
    },
    aimAtGap: () => {
      const slot = site.state.placed.findIndex((_, i) => site.state.isPlaceable(i));
      if (slot < 0) return false;
      const c = site.centers[slot];
      const out = c.clone().setY(0).normalize();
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
    ladders: () => site.ladders.map((l) => ({ x: l.base.x, z: l.base.z, ox: l.out.x, oz: l.out.z, top: l.top, visible: l.visible })),
    feet: () => ({ x: player.feet.x, y: player.feet.y, z: player.feet.z }),
    closeup: (px: number, py: number, pz: number, tx: number, ty: number, tz: number) => (closeup = px === undefined ? null : [new THREE.Vector3(px, py, pz), new THREE.Vector3(tx, ty, tz)]),
    give: (n: number) => (carried = Math.min(team.stat('carry'), carried + n)),
    team: (j?: Partial<ReturnType<TeamProgress['toJSON']>>) => {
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
    lanterns: () => world.lanterns.map((l) => ({ x: l.position.x, z: l.position.z })),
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
    pilePos: () => ({ x: quarryPile.position.x, z: quarryPile.position.z }),
    nature: () => ({ bushes: world.bushSpots.slice(0, 40), flowers: world.flowerSpots.slice(0, 20) }),
    sfx: () => sfx.state,
    playSfx: (n: string) => sfx.play(n as never),
    music: () => ({ mode: music.mode, position: music.position, levels: music.levels, playing: music.playing, muted: music.muted, paused: music.paused, track: music.track }),
    musicEnd: (left = 1) => music.seekToEnd(left),
    cheat: (command: CheatCommand, value = 0) => runCheat(command, value),
    speed: () => gameSpeed,
    state: () => ({ pile: quarryPile.count, theta: F.view.spherical.theta, placed: site.state.count, gold: team.gold, rolls: team.rolls, carried, peers: others.size, isHost, code, day: F.day.progress }),
  };

  // ---- loop ---------------------------------------------------------------------------------------------------------
  let poseTimer = 0;
  const clock = new THREE.Clock();
  const fpsEl = document.getElementById('fps')!;
  let fpsFrames = 0;
  let fpsTime = 0;
  const playerScreen = new THREE.Vector2();
  const velocity = new THREE.Vector3();
  const lastFeet = player.feet.clone();
  F.renderer.setAnimationLoop(() => {
    const realDt = clock.getDelta();
    const dt = paused && others.size === 0 ? 0 : Math.min(realDt, 0.05) * gameSpeed; // alone the pause stops the game
    fpsFrames++;
    fpsTime += realDt;
    if (fpsTime >= 0.5) {
      fpsEl.textContent = `${Math.round(fpsFrames / fpsTime)} FPS`;
      fpsFrames = 0;
      fpsTime = 0;
    }
    player.moveSpeed = team.stat('move');
    player.climbSpeed = team.stat('climb');
    player.blocked = !started || paused || shop.isOpen || cheatMenu.isOpen;
    autosaveTimer -= dt;
    if (autosaveTimer <= 0) {
      autosaveTimer = TUNING.autosave;
      saveNow();
    }
    toastTimer -= dt;
    if (toastTimer <= 0) toast.classList.remove('show');
    const shown: typeof site.boxes = site.boxes.filter((_, i) => site.isShown(i));
    player.update(dt, shown, team.stat('helper') > 0 ? circlesWithHelper : circles, site.ladders);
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
    updateHelper(dt);
    if (heldLantern >= 0) {
      holdLanternAt(heldLantern, player.feet, player.yaw);
      myFig.armL.rotation.set(-0.9, 0, -0.1);
      myFig.armR.rotation.set(-0.9, 0, 0.1);
    }
    const sp = player.chest.project(F.view.camera);
    playerScreen.set(sp.x * 0.5 + 0.5, -sp.y * 0.5 + 0.5);
    velocity.subVectors(player.feet, lastFeet).divideScalar(Math.max(dt, 1e-3));
    lastFeet.copy(player.feet);
    world.update(dt, player.feet, playerScreen, velocity.multiplyScalar(0.02), [player.feet, ...[...others.values()].map((o) => o.fig.root.position)]);
    // Ambience (sfxLogic.ambience): the leaves in the game, silent on the start screen and in the pause menu.
    sfx.ambience(ambience({ started, paused, wind: F.wind.strength.value, leaves: leavesLevel(player.feet.x, player.feet.z, world.treeSpots, 3, 25) }));
    sfx.setMuted(music.muted);

    if (pointerLock) {
      if (windowOpen()) pointerLock.unlock(); // windows need the normal mouse pointer
      // captured: aim (placing stones) at a point just ahead of the figure at chest height
      if (pointerLock.locked) {
        const ahead = player.chest.add(new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)).multiplyScalar(AIM_AHEAD)).project(F.view.camera);
        cursor.set(ahead.x, ahead.y);
      }
    }
    if (mouseTurned) {
      mouseTurned = false;
      F.view.updateOptimalArea(); // once per frame: the ground area of grass, shadows and fog follows the view
    }
    raycaster.setFromCamera(cursor, F.view.camera);
    swingTimer -= dt;
    let hint = '';
    const target = carried > 0 ? site.findTargetFromCursor(raycaster.ray.origin, raycaster.ray.direction, player.chest) : -1;
    // left button held: the figure turns to the ground point under the cursor (on its own height), WASD relative to it
    groundPlane.constant = -player.feet.y;
    player.aim = !strafeOn && started && mouseDown && raycaster.ray.intersectPlane(groundPlane, aimPoint) ? aimPoint : null;
    if (target >= 0) {
      hint = 'Halten: Stein setzen';
      if (mouseDown) {
        player.face(site.centers[target]);
        if (holdSlot !== target) {
          holdSlot = target;
          holdTime = 0;
        }
        holdTime += dt;
        if (holdTime >= team.stat('place')) {
          holdTime = 0;
          holdSlot = -1;
          if (net.isHost) {
            carried--;
            awardPlaced(target);
            applyPlaced(target, net.selfId);
            net.send('placed', { slot: target, by: net.selfId });
            sendTeam();
          } else {
            net.send('place', { slot: target });
          }
        }
      } else {
        holdSlot = -1;
        holdTime = 0;
      }
    } else if (heldLantern >= 0) {
      hint = 'E: Laterne abstellen';
    } else if (nearRock() && carried === 0) {
      // Mining: click near the rock; every finished stone drops onto the heap beside the rock, so mining never stops
      // until the heap is full. Stones are picked up from the heap with E.
      const atPile = player.feet.distanceTo(quarryPile.position) < 2.5 && quarryPile.count > 0;
      const pickHint = atPile ? ` · E: ${quarryPile.count} aufheben` : '';
      if (quarryPile.count + pendingPile >= quarryPile.capacity) {
        hint = `Haufen voll${pickHint || ' – Steine am Haufen aufheben'}`;
      } else {
        hint = `Klicken: abbauen (${hits}/${team.stat('hits')})${pickHint}`;
        if (mouseDown && swingTimer <= 0) {
          swingTimer = TUNING.swingCooldown;
          player.face(quarry);
          player.swingPick();
          miningSwing = true; // counted when the pick lands (player.onImpact)
        }
      }
    } else if (nearWorkshop() && carried === 0) {
      hint = 'E: Bauhütte – Werkzeuge, Verbesserungen, Skillbaum';
    } else if (player.feet.distanceTo(quarryPile.position) < 2.5 && quarryPile.count > 0) {
      hint = `E: ${quarryPile.count} Steine aufheben`;
    } else if (carried === 0 && nearestLantern() >= 0) {
      hint = 'E: Laterne aufheben';
    } else if (carried > 0) {
      hint = pointerLock ? 'Zu einer Lücke drehen' : 'Mit der Maus auf eine Lücke zeigen';
    } else {
      hint = 'Keine Steine – am Fels abbauen';
    }
    site.setHighlight(target);
    site.updateGhosts();
    player.setCarried(carried);
    if (heldLantern >= 0) myFig.pick.visible = false;
    effects.update(dt);
    rockShake = Math.max(0, rockShake - dt);
    rock.position.set(quarry.x + Math.sin(rockShake * 90) * rockShake * 0.25, quarry.y, quarry.z + Math.cos(rockShake * 70) * rockShake * 0.2);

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
      const c = o.pose.carry ?? 0;
      showCarry(o.fig, c);
      if ((o.pose.lantern ?? -1) >= 0) o.fig.pick.visible = false;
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
      net.send('pose', { x: player.feet.x, y: player.feet.y, z: player.feet.z, yaw: player.yaw, carry: carried, lantern: heldLantern, strike: player.strikeT });
    }

    ui.progress.textContent = `${site.state.count} / ${site.state.total}`;
    ui.gold.textContent = `${Math.floor(team.gold + 1e-9)}`;
    ui.carry.textContent = `${carried} / ${team.stat('carry')}`;
    const next = marks.find((m) => m > site.state.count);
    ui.milestone.textContent = next ? `nächste in ${next - site.state.count}` : 'alle erhalten';
    ui.rolls.textContent = `${team.rolls}`;
    ui.hint.textContent = hint;
    const k = holdSlot >= 0 ? holdTime / team.stat('place') : 0;
    ui.ring.style.background = k > 0 ? `conic-gradient(#ffd166 ${k * 360}deg, rgba(255,255,255,.18) 0)` : 'none';
    ui.ring.style.mask = 'radial-gradient(circle, transparent 15px, #000 16px)';
    ui.ring.style.left = `${(cursor.x * 0.5 + 0.5) * innerWidth}px`;
    ui.ring.style.top = `${(-cursor.y * 0.5 + 0.5) * innerHeight}px`;
    mpPeers.textContent = others.size === 0 ? 'Noch allein im Raum' : `${others.size + 1} Spieler im Raum`;
    mpBadge.textContent = `${others.size + 1}`;
    mpBadge.style.display = others.size > 0 ? 'block' : 'none';

    if (closeup) {
      F.view.camera.position.copy(closeup[0]);
      F.view.camera.lookAt(closeup[1]);
      F.view.camera.updateMatrixWorld();
    }
    markers.update(F.view.camera, document.body.classList.contains('started') && !shop.isOpen && !cheatMenu.isOpen);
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
