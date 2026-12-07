/* eslint-disable @typescript-eslint/no-explicit-any */
// Sets up the folio-2025 look (Bruno Simon, MIT) for One More Stone: loads his textures and models, builds the shared
// systems in his order and the nature/props on our map.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { DayCycles, F, Fog, Lighting, Terrain, View, Wind, clamp, createRenderer, makePipeline, nightFactor, remap, setNoises } from './core';
import { Flowers, Leaves, WindLines, weatherWind } from './extras';
import { WaterSurface } from './water';
import { LANTERN_MAX, lanternLights, lanternNight, paletteMaterial, updateObject } from './material';
import { Bushes, Floor, Foliage, Grass, Trees, setPushers } from './nature';
import { POLE_RADIUS, PoleLights } from './poleLights';
import { BridgeWalk } from './bridge';
import { LANTERN_SCALE, sceneryPlacements, bushPlacements, flowerClusters, paintTerrain, pebblePlacements, propPlacements, treePlacements, type Placement } from './terrainMap';

const BASE = './folio/';

async function loadTexture(url: string, setup: (t: THREE.Texture) => void): Promise<THREE.Texture> {
  const t = await new THREE.TextureLoader().loadAsync(BASE + url);
  setup(t);
  return t;
}

export interface World {
  pipeline: THREE.RenderPipeline;
  floor: Floor;
  grass: Grass;
  foliages: Foliage[];
  extraFoliage: Set<Foliage>; // our addition: leaf balls added later (mining sites), aimed every frame like the rest
  depthAt: (x: number, z: number) => number; // water depth 0..1 (shore height for the figure)
  bridgeAt: (x: number, z: number) => number | null; // walking height on the bridge, null off it
  trunks: { x: number; z: number; r: number }[];
  treeSpots: { x: number; z: number }[]; // for the rustling leaves
  groundAt: (x: number, z: number) => { grass: number; paved: number }; // terrain paint 0..1 (footstep sounds)
  grassUnder: (patches: { x: number; z: number; r: number }[], bare?: { x: number; z: number; r: number }[]) => void; // grass under the mining sites
  lanterns: THREE.Object3D[]; // movable by the player (user 04.12.)
  siteLanterns: THREE.Object3D[]; // fixed at the corners of the current building (concept rev 239), placed by the game
  benches: THREE.Object3D[];
  bushSpots: Placement[]; // for test hooks
  flowerSpots: THREE.Vector3[];
  gltf: (url: string) => Promise<THREE.Group>;
  update: (dt: number, focus: THREE.Vector3, playerScreen: THREE.Vector2, velocity: THREE.Vector3, pushers?: THREE.Vector3[]) => void;
}

function refs(list: Placement[]): THREE.Object3D[] {
  return list.map((p) => {
    const o = new THREE.Object3D();
    o.position.set(p.x, 0, p.z);
    o.rotation.y = p.yaw;
    o.scale.setScalar(p.scale);
    o.updateMatrix();
    o.updateMatrixWorld();
    return o;
  });
}

export async function createWorld(): Promise<World> {
  const forced = new URLSearchParams(location.search).get('day');
  F.renderer = createRenderer();
  document.body.prepend(F.renderer.domElement);
  F.renderer.domElement.classList.add('experience');
  await F.renderer.init();
  F.scene = new THREE.Scene();
  F.resources = {};

  const draco = new DRACOLoader().setDecoderPath(BASE + 'draco/');
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const loaded = new Map<string, Promise<THREE.Group>>();
  const gltf = (url: string): Promise<THREE.Group> => {
    if (!loaded.has(url)) loaded.set(url, loader.loadAsync(BASE + url).then((g) => g.scene));
    return loaded.get(url)!;
  };

  const [palette, foliage, slabs] = await Promise.all([
    loadTexture('palette.png', (t) => {
      t.minFilter = THREE.NearestFilter;
      t.magFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
      t.colorSpace = THREE.SRGBColorSpace;
    }),
    loadTexture('foliage/leafSDF.png', (t) => {
      t.minFilter = THREE.NearestFilter;
      t.magFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
    }),
    loadTexture('floor/slabs.png', (t) => {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.minFilter = THREE.LinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = false;
    }),
  ]);
  F.resources.paletteTexture = palette;
  F.resources.foliageTexture = foliage;
  F.resources.floorSlabsTexture = slabs;

  // His order: view, day cycles, lighting, fog, noises, wind, terrain, world.
  F.view = new View();
  F.day = new DayCycles(forced !== null ? parseFloat(forced) : null);
  F.lighting = new Lighting();
  F.fog = new Fog();
  setNoises();
  F.wind = new Wind();
  const map = paintTerrain();
  F.terrain = new Terrain(map.texture);

  const floor = new Floor();
  new WaterSurface();
  const grass = new Grass();
  const bushesList = (): Placement[] => bushPlacements(map, [...oakSpots, ...cherrySpots, ...birchSpots]);
  const oakSpots = treePlacements(map, 'oak', 26, 10, 55);
  const cherrySpots = treePlacements(map, 'cherry', 10, 12, 50).filter((c) => !oakSpots.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < 4.5));
  const birchSpots = treePlacements(map, 'birch', 8, 14, 50).filter((c) => ![...oakSpots, ...cherrySpots].some((o) => Math.hypot(o.x - c.x, o.z - c.z) < 4.5));
  // His order: bushes, birch, oak, cherry (the foliage random sequence is shared).
  const bushSpots = bushesList();
  const bushes = new Bushes(refs(bushSpots));
  const birch = new Trees(await gltf('birchTrees/birchTreesVisual.glb'), refs(birchSpots), '#ff4f2b', '#ff903f');
  const oak = new Trees(await gltf('oakTrees/oakTreesVisual.glb'), refs(oakSpots), '#b4b536', '#d8cf3b');
  const cherry = new Trees(await gltf('cherryTrees/cherryTreesVisual.glb'), refs(cherrySpots), '#ff6d6d', '#ff9990');
  const trees = [...oakSpots, ...cherrySpots, ...birchSpots];
  const flowerSpots = flowerClusters(map);
  new Flowers(flowerSpots);
  const leaves = new Leaves();
  const windLines = new WindLines();

  // Pebbles: tiny copies of the quarry rock on the paving.
  const rockScene = await gltf('../models/rock.glb');
  let rockMesh: THREE.Mesh | null = null;
  rockScene.traverse((c: any) => {
    if (c.isMesh && !rockMesh) rockMesh = c;
  });
  const pebbles = pebblePlacements(map);
  const pebbleMesh = new THREE.InstancedMesh((rockMesh as unknown as THREE.Mesh).geometry, paletteMaterial(), pebbles.length);
  pebbles.forEach((p, i) => {
    const o = new THREE.Object3D();
    o.position.set(p.x, 0, p.z);
    o.rotation.set(0, p.yaw, 0);
    o.scale.set(p.scale, p.scale * 0.6, p.scale);
    o.updateMatrix();
    pebbleMesh.setMatrixAt(i, o.matrix);
  });
  pebbleMesh.castShadow = true;
  pebbleMesh.receiveShadow = true;
  F.scene.add(pebbleMesh);

  // Props from his kit, placed on our map. Collider helper meshes (no material) are hidden.
  const props = propPlacements();
  const place = async (url: string, rootPrefix: string, list: (Placement & { y?: number })[]): Promise<THREE.Object3D[]> => {
    const scene = await gltf(url);
    const exact = THREE.PropertyBinding.sanitizeNodeName(rootPrefix); // GLTFLoader drops the dots of node names
    const proto = scene.children.find((c) => c.name === exact) ?? scene.children.find((c) => c.name.startsWith(rootPrefix));
    if (!proto) return [];
    const made: THREE.Object3D[] = [];
    proto.position.set(0, 0, 0);
    proto.rotation.set(0, 0, 0);
    proto.updateMatrixWorld(true);
    proto.traverse((c: any) => {
      if (c.isMesh && (!c.material || !c.material.name || c.name.startsWith('cuboid'))) c.visible = false;
    });
    updateObject(proto);
    const box = new THREE.Box3();
    proto.traverse((c: any) => {
      if (c.isMesh && c.visible) box.expandByObject(c);
    });
    for (const p of list) {
      const o = proto.clone();
      o.scale.multiplyScalar(p.scale);
      o.position.set(p.x, p.y ?? -box.min.y * proto.scale.y * p.scale, p.z);
      o.rotation.y = p.yaw;
      o.traverse((c: any) => {
        if (c.isMesh) {
          c.castShadow = true;
          c.receiveShadow = true;
        }
      });
      F.scene.add(o);
      made.push(o);
    }
    return made;
  };
  const scenery = sceneryPlacements();
  const [lanterns, benches, , poles, [bridge]] = await Promise.all([
    place('lanterns/lanterns.glb', 'lantern', props.lanterns),
    place('benches/benches.glb', 'bench', props.benches),
    place('fences/fences.glb', 'fence', props.fences),
    place('poleLights/poleLights.glb', 'poleLight', scenery.poleLights),
    place('scenery/scenery.glb', scenery.bridge.model, [scenery.bridge]),
  ]);
  // site lanterns: copies of a placed lantern (same size and ground height), positioned by the game
  const siteLanterns = [0, 1, 2, 3].map(() => {
    const o = lanterns[0].clone();
    F.scene.add(o);
    return o;
  });
  const poleLights = new PoleLights(poles);
  const bridgeWalk = new BridgeWalk(bridge, scenery.bridge);

  const extraFoliage = new Set<Foliage>();
  const pipeline = makePipeline();
  window.addEventListener('resize', () => {
    F.renderer.setSize(innerWidth, innerHeight);
    F.view.resize();
  });

  return {
    pipeline,
    floor,
    grass,
    foliages: [oak.leaves, cherry.leaves, birch.leaves, bushes.foliage],
    extraFoliage,
    trunks: [
      ...trees.map((t) => ({ x: t.x, z: t.z, r: 0.3 * t.scale })),
      // benches and fences: a row of circles along their length (about 2.2 m)
      ...scenery.poleLights.map((p) => ({ x: p.x, z: p.z, r: POLE_RADIUS })),
      ...bridgeWalk.railCircles,
      ...[...props.benches, ...props.fences].flatMap((p) => [-0.8, 0, 0.8].map((d) => ({ x: p.x + Math.cos(p.yaw) * d * p.scale, z: p.z - Math.sin(p.yaw) * d * p.scale, r: 0.35 * p.scale }))),
    ],
    treeSpots: trees.map((t) => ({ x: t.x, z: t.z })),
    groundAt: (x, z) => ({ grass: map.grassAt(x, z), paved: map.pavedAt(x, z) }),
    grassUnder: map.grassUnder,
    lanterns,
    siteLanterns,
    benches,
    bushSpots,
    flowerSpots,
    gltf,
    depthAt: map.depthAt,
    bridgeAt: (x, z) => bridgeWalk.heightAt(x, z),
    update(dt, focus, playerScreen, velocity, pushers = [focus]) {
      F.day.update();
      F.wind.strength.value = clamp(remap(weatherWind(), 0, 1, 0.1, 1), 0.1, 1);
      F.view.update(dt, focus);
      F.lighting.update();
      F.fog.update();
      F.wind.update(dt);
      floor.update();
      poleLights.update(dt);
      setPushers(pushers);
      grass.update();
      for (const t of [oak, cherry, birch]) t.leaves.update(playerScreen);
      bushes.foliage.update(playerScreen);
      for (const f of extraFoliage) f.update(playerScreen);
      leaves.update(dt, focus, velocity);
      windLines.update(dt, focus);
      // Lantern light: on while the lanterns burn (middle of dusk to middle of dawn, see DAY in config)
      lanternNight.value = nightFactor(F.day.progress);
      const arr = lanternLights.array as THREE.Vector4[];
      const lit = [...lanterns, ...siteLanterns];
      for (let i = 0; i < LANTERN_MAX; i++) {
        const l = lit[i];
        if (l) {
          const wp = l.getWorldPosition(new THREE.Vector3());
          arr[i].set(wp.x, wp.y + 0.5 * LANTERN_SCALE, wp.z, 1);
        } else arr[i].set(0, -100, 0, 0);
      }
    },
  };
}
