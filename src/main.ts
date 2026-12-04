import * as THREE from 'three/webgpu';
import { pass } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { MAP, TUNING } from './config';
import { goldForStone, milestones, type BuildingJson } from './game/buildState';
import { Effects, Pile } from './game/effects';
import { Player } from './game/player';
import { Net, roomFromUrl, type Pose } from './net/net';
import { LOOK, fogColor, makeLook } from './style/look';
import { addGrass, addGround, addHills, addQuarryRock, addTrees, type Obstacle } from './world/nature';
import { Site } from './world/site';

async function main(): Promise<void> {
  const renderer = new THREE.WebGPURenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  document.body.prepend(renderer.domElement);
  await renderer.init();

  const scene = new THREE.Scene();
  scene.backgroundNode = fogColor;

  // Sun: only for the shadow map; the colour comes from the look (style/look.ts).
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -22;
  sc.right = sc.top = 22;
  sc.near = 1;
  sc.far = 90;
  sun.shadow.bias = -0.001;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);
  scene.add(new THREE.AmbientLight(0xffffff, 0.5));

  const building = (await (await fetch('./smithy.json')).json()) as BuildingJson;
  addGround(scene);
  const site = new Site(scene, building);
  const grass = addGrass(scene);
  addHills(scene);
  const quarry = new THREE.Vector3(MAP.quarry.x, 0, MAP.quarry.z);
  addQuarryRock(scene, quarry.x, quarry.z);
  const trees = addTrees(scene, [
    { x: 0, z: 0, r: 12 },
    { x: quarry.x, z: quarry.z, r: 9 },
    { x: MAP.start.x, z: MAP.start.z, r: 6 },
  ]);
  const circles: Obstacle[] = [{ x: quarry.x, z: quarry.z, r: 2.0 }, ...trees];
  // The heap beside the rock (stones mined with full hands) and one at the site (dropped with E... taken with E).
  const toSite = new THREE.Vector3().subVectors(new THREE.Vector3(), quarry).setY(0).normalize();
  const quarryPile = new Pile(scene, quarry.clone().addScaledVector(toSite, 4).add(new THREE.Vector3(toSite.z, 0, -toSite.x).multiplyScalar(2.5)), Math.atan2(toSite.x, toSite.z));
  const effects = new Effects(scene);

  const player = new Player(scene, innerWidth / innerHeight);
  player.feet.set(MAP.start.x, 0, MAP.start.z);
  player.yaw = -Math.PI / 2; // facing the smithy (+x)

  const pipeline = new THREE.RenderPipeline(renderer);
  const scenePass = pass(scene, player.camera);
  const color = scenePass.getTextureNode('output');
  const glow = bloom(color, 0.25, 0.4, 1);
  pipeline.outputNode = color.add(glow);

  // ---- game state ---------------------------------------------------------------------------------------------------
  let gold = 0;
  let carried = 0;
  let incoming = 0; // stones in the air towards the hands (their place is reserved)
  let hits = 0;
  let swingTimer = 0;
  let holdSlot = -1;
  let holdTime = 0;
  let mouseDown = false;
  const marks = milestones(site.state.total);

  // ---- co-op --------------------------------------------------------------------------------------------------------
  const { code, isHost } = roomFromUrl();
  if (isHost) history.replaceState(null, '', `?room=${code}&host`);
  const net = new Net(code, isHost);
  const others = new Map<string, { mesh: THREE.Group; pose: Pose }>();
  const avatarColors = ['#ff7a59', '#4cc9f0', '#ffd166', '#b388ff'];
  const avatar = (): THREE.Group => {
    const g = new THREE.Group();
    const c = avatarColors[others.size % avatarColors.length];
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.0, 4, 10), makeLook({ color: c }));
    body.position.y = 0.85;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), makeLook({ color: '#ffd9b8' }));
    head.position.y = 1.62;
    for (const m of [body, head]) m.castShadow = true;
    g.add(body, head);
    scene.add(g);
    return g;
  };

  const applyPlaced = (slot: number, by: string, newGold: number): void => {
    site.state.place(slot);
    gold = newGold;
    // The stone flies from the placing player's hands to its slot and appears on landing, with sparks.
    const from = by === net.selfId ? player.handPosition() : (others.get(by)?.mesh.position.clone().setY(1.2) ?? site.centers[slot].clone().setY(3));
    const q = new THREE.Quaternion();
    site.transforms[slot].decompose(new THREE.Vector3(), q, new THREE.Vector3());
    effects.fly(from, () => site.centers[slot], () => {
      site.show(slot);
      effects.burst(site.centers[slot]);
    }, q);
  };

  net.on('place', (d, from) => {
    if (!net.isHost || !site.state.isPlaceable(d.slot)) return;
    const g = gold + goldForStone(building.slots[d.slot].course);
    applyPlaced(d.slot, from, g);
    net.send('placed', { slot: d.slot, by: from, gold: g });
  });
  net.on('placed', (d) => {
    if (net.isHost) return;
    if (d.by === net.selfId) carried = Math.max(0, carried - 1);
    applyPlaced(d.slot, d.by, d.gold);
  });
  net.on('state', (d) => {
    if (net.isHost) return;
    site.state.load([...d.placed].map((ch) => ch === '1'));
    site.showAll();
    gold = d.gold;
  });
  net.on('pose', (p, from) => {
    let o = others.get(from);
    if (!o) {
      o = { mesh: avatar(), pose: p };
      others.set(from, o);
    }
    o.pose = p;
  });
  net.onJoin = (id) => {
    if (net.isHost) net.send('state', { placed: site.state.placed.map((x) => (x ? '1' : '0')).join(''), gold }, id);
  };
  net.onLeave = (id) => {
    const o = others.get(id);
    if (o) scene.remove(o.mesh);
    others.delete(id);
  };

  // ---- input --------------------------------------------------------------------------------------------------------
  const start = document.getElementById('start')!;
  start.addEventListener('click', () => renderer.domElement.requestPointerLock());
  document.addEventListener('pointerlockchange', () => {
    start.style.display = document.pointerLockElement ? 'none' : 'flex';
  });
  window.addEventListener('mousedown', (e) => {
    if (e.button === 0) mouseDown = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouseDown = false;
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyE' && quarryPile.count > 0 && player.feet.distanceTo(quarryPile.position) < 2.5) {
      const take = Math.min(quarryPile.count, TUNING.carryCapacity - carried - incoming);
      if (take > 0) {
        quarryPile.set(quarryPile.count - take);
        carried += take;
      }
    }
  });
  window.addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight);
    player.camera.aspect = innerWidth / innerHeight;
    player.camera.updateProjectionMatrix();
  });

  const ui = {
    progress: document.getElementById('progress')!,
    gold: document.getElementById('gold')!,
    carry: document.getElementById('carry')!,
    milestone: document.getElementById('milestone')!,
    hint: document.getElementById('hint')!,
    ring: document.getElementById('ring')!,
    room: document.getElementById('room')!,
  };
  const link = `${location.origin}${location.pathname}?room=${code}`;
  ui.room.innerHTML = `Raum <b>${code}</b> ${isHost ? '(Gastgeber)' : '(Gast)'}<br><span id="peers">allein</span><br><button id="copy">Einladungslink kopieren</button>`;
  document.getElementById('copy')!.addEventListener('click', () => navigator.clipboard?.writeText(link));

  // Rock in reach and in view: the view ray passes the rock within its size.
  const aimAtRock = (): boolean => {
    const to = quarry.clone().setY(1.0).sub(player.eye);
    const along = to.dot(player.forward);
    if (along < 0 || along > TUNING.reach + 1.6) return false;
    return to.clone().addScaledVector(player.forward, -along).length() < 1.6;
  };

  // Debug / screenshot hooks (also used by the Playwright checks).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (window as any).__oms = {
    freeze: (on: boolean) => (player.frozen = on),
    teleport: (x: number, y: number, z: number, yaw: number, pitch: number) => {
      player.feet.set(x, y, z);
      player.yaw = yaw;
      player.pitch = pitch;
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
      player.feet.set(c.x + out.x * 2.2, 0, c.z + out.z * 2.2);
      const d = c.clone().sub(player.eye);
      player.yaw = Math.atan2(-d.x, -d.z);
      player.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
      return slot;
    },
    give: (n: number) => (carried = Math.min(TUNING.carryCapacity, carried + n)),
    hold: (down: boolean) => (mouseDown = down),
    state: () => ({ placed: site.state.count, gold, carried, peers: others.size, isHost, code }),
    look: LOOK,
  };

  // ---- loop ---------------------------------------------------------------------------------------------------------
  let poseTimer = 0;
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const shown: typeof site.boxes = site.boxes.filter((_, i) => site.isShown(i));
    player.update(dt, shown, circles, site.ladders);
    grass.center.value.set(player.feet.x, player.feet.z);
    sun.position.copy(player.feet).addScaledVector(LOOK.lightDirection.value, 45);
    sun.target.position.copy(player.feet);

    // Mining: click at the rock; after enough hits a stone flies into the hands (or onto the heap when they are full).
    swingTimer -= dt;
    let hint = '';
    const target = carried > 0 ? site.findTarget(player.eye, player.forward) : -1;
    if (aimAtRock()) {
      hint = `Abbauen (${hits}/${TUNING.hitsPerStone})`;
      if (mouseDown && swingTimer <= 0) {
        swingTimer = TUNING.swingCooldown;
        player.swingPick();
        if (++hits >= TUNING.hitsPerStone) {
          hits = 0;
          const from = quarry.clone().setY(1.2);
          if (carried + incoming < TUNING.carryCapacity) {
            incoming++;
            effects.fly(from, () => player.handPosition(), () => {
              incoming--;
              carried++;
            });
          } else if (quarryPile.count < quarryPile.capacity) {
            const index = quarryPile.count;
            quarryPile.count++; // reserve the place
            effects.fly(from, () => quarryPile.slot(index), () => quarryPile.set(index + 1));
          }
        }
      }
    } else if (target >= 0) {
      hint = 'Halten: Stein setzen';
      if (mouseDown) {
        if (holdSlot !== target) {
          holdSlot = target;
          holdTime = 0;
        }
        holdTime += dt;
        if (holdTime >= TUNING.placeTime) {
          holdTime = 0;
          holdSlot = -1;
          if (net.isHost) {
            const g = gold + goldForStone(building.slots[target].course);
            carried--;
            applyPlaced(target, net.selfId, g);
            net.send('placed', { slot: target, by: net.selfId, gold: g });
          } else {
            net.send('place', { slot: target });
          }
        }
      } else {
        holdSlot = -1;
        holdTime = 0;
      }
    } else if (player.feet.distanceTo(quarryPile.position) < 2.5 && quarryPile.count > 0) {
      hint = `E: ${quarryPile.count} Steine vom Haufen nehmen`;
    } else if (carried === 0 && site.findTarget(player.eye, player.forward, 30) >= 0) {
      hint = 'Keine Steine – am Fels abbauen';
    }
    site.setHighlight(target);
    site.updateGhosts();
    player.setCarried(carried);
    effects.update(dt);

    // Other players: smooth towards their last pose.
    for (const o of others.values()) {
      o.mesh.position.lerp(new THREE.Vector3(o.pose.x, o.pose.y, o.pose.z), Math.min(1, dt * 12));
      o.mesh.rotation.y = o.pose.yaw;
    }
    poseTimer -= dt;
    if (poseTimer <= 0) {
      poseTimer = 0.08;
      net.send('pose', { x: player.feet.x, y: player.feet.y, z: player.feet.z, yaw: player.yaw, carry: carried });
    }

    // HUD
    ui.progress.textContent = `${site.state.count} / ${site.state.total}`;
    ui.gold.textContent = `${gold}`;
    ui.carry.textContent = `${carried} / ${TUNING.carryCapacity}`;
    const next = marks.find((m) => m > site.state.count);
    ui.milestone.textContent = next ? `${next - site.state.count} Steinen` : '–';
    ui.hint.textContent = hint;
    const k = holdSlot >= 0 ? holdTime / TUNING.placeTime : 0;
    ui.ring.style.background = k > 0 ? `conic-gradient(#ffd166 ${k * 360}deg, rgba(255,255,255,.18) 0)` : 'none';
    ui.ring.style.mask = 'radial-gradient(circle, transparent 15px, #000 16px)';
    const peers = document.getElementById('peers');
    if (peers) peers.textContent = others.size === 0 ? 'allein' : `${others.size + 1} Spieler`;

    pipeline.render();
  });
}

main().catch((e) => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;left:10px;bottom:10px;color:#fff">${String(e)}</pre>`);
});
