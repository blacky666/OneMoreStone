/* eslint-disable @typescript-eslint/no-explicit-any */
// Ported from Bruno Simon's folio-2025 (MIT, Copyright (c) 2025 Bruno Simon): Game/World/Floor.js, Grass.js,
// Foliage.js, Trees.js, Bushes.js. Values are his. The tree/bush placements are for the One More Stone map.
import * as THREE from 'three/webgpu';
import {
  Fn, atan, attribute, instancedBufferAttribute, length, normalLocal, max, cameraPosition, color, float, instance, min, mix, mod, modelWorldMatrix, normalWorld, positionLocal,
  positionWorld, rotateUV, screenSize, screenUV, smoothstep, step, texture, uniform, uniformArray, uv, varying, vec2, vec3, vertexIndex,
} from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import seedrandom from 'seedrandom';
import { F } from './core';
import { MeshDefaultMaterial, updateObject } from './material';
import { leafMatrix } from './facing';

type N = any;

// Our addition (not in folio-2025): up to 4 players push grass, bushes and flowers aside. One set of positions for all.
export const pushers: N[] = [0, 1, 2, 3].map(() => uniform(new THREE.Vector2(1e4, 1e4)));
export function setPushers(list: THREE.Vector3[]): void {
  pushers.forEach((u, i) => {
    const p = list[i];
    // Only while standing on the ground (not up on a wall or ladder).
    if (p && p.y < 0.3) u.value.set(p.x, p.z);
    else u.value.set(1e4, 1e4);
  });
}
// Sum of "away from each player" directions, 1 at the player falling to 0 at radius.
export const pushAway = (xz: N, radius: N): N => {
  const push = vec2(0).toVar();
  for (const pusher of pushers) {
    const away = xz.sub(pusher).toVar();
    const d = max(length(away), 0.001);
    push.addAssign(away.div(d).mul(smoothstep(radius, 0, d)));
  }
  return push;
};

// ---- Floor.js ------------------------------------------------------------------------------------------------------
export class Floor {
  mesh: THREE.Mesh;
  cellSize = 1.5;

  constructor() {
    const size = Math.round(F.view.optimalArea.radius * 2) + 1;
    const subdivisions = Math.round(size / this.cellSize);
    const geometry = new THREE.PlaneGeometry(size, size, subdivisions, subdivisions);
    geometry.rotateX(-Math.PI * 0.5);
    geometry.deleteAttribute('normal');

    const terrainData = F.terrain.terrainNode(positionWorld.xz);
    const slabHighColor = uniform(color('#ffcf8b'));
    const slabLowColor = uniform(color('#a87762'));
    const slabTextureFrequency = uniform(0.175);
    const slabNoiseFrequency = uniform(0.03);
    const colorNode = Fn(() => {
      const baseColor = F.terrain.colorNode(terrainData);
      const slabTerrain = terrainData.r;
      const slabNoise = texture(F.noises.perlin, positionWorld.xz.mul(slabNoiseFrequency)).r;
      const slabsTexture = texture(F.resources.floorSlabsTexture, positionWorld.xz.mul(slabTextureFrequency)).r;
      const slabColor = mix(slabLowColor, slabHighColor, slabsTexture);
      const slab = slabTerrain.mul(slabNoise);
      return mix(baseColor, slabColor, slab);
    })();

    const material = new MeshDefaultMaterial({ colorNode, normalNode: vec3(0, 1, 0), shadowNode: terrainData.g, hasLightBounce: false, hasWater: false });
    material.positionNode = Fn(() => {
      const uvDim = min(min(uv().x, uv().y).mul(20), 1);
      const p = positionLocal;
      p.y.addAssign(terrainData.b.mul(-1.5).mul(uvDim));
      return p;
    })();
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.receiveShadow = true;
    F.scene.add(this.mesh);
  }

  update(): void {
    this.mesh.position.x = Math.round(F.view.optimalArea.position.x / this.cellSize) * this.cellSize;
    this.mesh.position.z = Math.round(F.view.optimalArea.position.z / this.cellSize) * this.cellSize;
  }
}

// ---- Grass.js ------------------------------------------------------------------------------------------------------
export class Grass {
  subdivisions = 280;
  size: number;
  count: number;
  fragmentSize: number;
  center: N = uniform(new THREE.Vector2());
  mesh: THREE.Mesh;
  // Our addition (not in folio-2025): blades bend away from players walking through them.
  pushRadius: N = uniform(0.8); // m, TESTWERT
  pushStrength: N = uniform(0.35); // tip offset in blade heights, TESTWERT

  constructor() {
    const halfExtent = F.view.optimalArea.radius;
    this.size = halfExtent * 2;
    this.count = this.subdivisions * this.subdivisions;
    this.fragmentSize = this.size / this.subdivisions;
    const surfaceOverflow = Math.max(0, this.size * this.size - 2000) / 2000;

    // Geometry: 3 vertices per blade, all at the blade centre (shaped in the vertex shader).
    const position = new Float32Array(this.count * 3 * 2);
    const heightRandomness = new Float32Array(this.count * 3);
    for (let iX = 0; iX < this.subdivisions; iX++) {
      const fragmentX = (iX / this.subdivisions - 0.5) * this.size + this.fragmentSize * 0.5;
      for (let iZ = 0; iZ < this.subdivisions; iZ++) {
        const fragmentZ = (iZ / this.subdivisions - 0.5) * this.size + this.fragmentSize * 0.5;
        const i = iX * this.subdivisions + iZ;
        const px = fragmentX + (Math.random() - 0.5) * this.fragmentSize;
        const pz = fragmentZ + (Math.random() - 0.5) * this.fragmentSize;
        position.set([px, pz, px, pz, px, pz], i * 6);
        heightRandomness.set([Math.random(), Math.random(), Math.random()], i * 3);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 2));
    geometry.setAttribute('heightRandomness', new THREE.Float32BufferAttribute(heightRandomness, 1));

    // Material
    const vertexLoopIndex = varying(vertexIndex.toFloat().mod(3));
    const tipness = varying(step(vertexLoopIndex, 0.5));
    const wind = varying(vec2());
    const bladePosition = varying(vec2());
    const bladeWidth = uniform(0.1 * (1 + surfaceOverflow * 0.5));
    const bladeHeight = uniform(0.6 * (1 + surfaceOverflow * 0.5));
    const bladeHeightRandomness = uniform(0.6);
    const sizeUniform = uniform(this.size);
    const bladeShape: N = uniformArray([0, 1, 1, 0, -1, 0]);
    const terrainData = F.terrain.terrainNode(bladePosition);
    const terrainDataGrass = terrainData.g;
    const hidden = step(terrainData.g.sub(0.4), 0.1);
    const tipnessShadowMix = tipness.oneMinus().mul(terrainDataGrass);

    const material = new MeshDefaultMaterial({
      colorNode: F.terrain.colorNode(terrainData),
      normalNode: vec3(0, 1, 0),
      hasLightBounce: false,
      hasWater: false,
      shadowNode: tipnessShadowMix,
    });
    material.positionNode = Fn(() => {
      const p = attribute('position', 'vec2') as N;
      const loopPosition = p.sub(this.center).toVar();
      const halfSize = sizeUniform.mul(0.5);
      loopPosition.x.assign(mod(loopPosition.x.add(halfSize), sizeUniform).sub(halfSize));
      loopPosition.y.assign(mod(loopPosition.y.add(halfSize), sizeUniform).sub(halfSize));
      const position3 = vec3(loopPosition.x, 0, loopPosition.y).add(vec3(this.center.x, 0, this.center.y));
      const worldPosition = modelWorldMatrix.mul(position3);
      bladePosition.assign(worldPosition.xz);

      const heightVariation = texture(F.noises.perlin, bladePosition.mul(0.0321)).r.add(0.5);
      const height = bladeHeight
        .mul(bladeHeightRandomness.mul(attribute('heightRandomness', 'float')).add(bladeHeightRandomness.oneMinus()))
        .mul(heightVariation)
        .mul(terrainDataGrass);

      const shape = vec3(
        bladeShape.element(vertexLoopIndex.mod(3).mul(2)).mul(bladeWidth).mul(terrainDataGrass),
        bladeShape.element(vertexLoopIndex.mod(3).mul(2).add(1)).mul(height),
        0,
      );
      const vertexPosition = position3.add(shape).toVar();
      const angleToCamera = atan(worldPosition.z.sub(cameraPosition.z), worldPosition.x.sub(cameraPosition.x)).add(-Math.PI * 0.5);
      vertexPosition.xz.assign(rotateUV(vertexPosition.xz, angleToCamera, worldPosition.xz));
      wind.assign(F.wind.offsetNode(worldPosition.xz).mul(tipness).mul(height).mul(2));
      vertexPosition.addAssign(vec3(wind.x, 0, wind.y));
      // Bend away from the players: tip moves outwards (sideways from the walker) and sinks a little.
      const push = pushAway(worldPosition.xz, this.pushRadius);
      const bend = push.mul(this.pushStrength).mul(height).mul(tipness);
      vertexPosition.addAssign(vec3(bend.x, length(bend).mul(-0.5), bend.y));
      vertexPosition.y.addAssign(hidden.mul(100));
      return vertexPosition;
    })();

    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    F.scene.add(this.mesh);
  }

  update(): void {
    this.center.value.set(F.view.optimalArea.position.x, F.view.optimalArea.position.z);
  }
}

// ---- Foliage.js ----------------------------------------------------------------------------------------------------
const rng = seedrandom.alea('foliage');

export class Foliage {
  mesh: THREE.InstancedMesh;
  threshold: N = uniform(0.3);
  seeThroughPosition: N = uniform(vec2());
  seeThroughEdgeMin: N = uniform(0.11);
  seeThroughEdgeMax: N = uniform(0.57);
  shadowOffset: N = uniform(1);
  private spots: { roll: number; position: THREE.Vector3; scale: number; hidden?: boolean }[];
  private instanceMatrix: THREE.InstancedBufferAttribute;
  private matrixBuffer?: THREE.InstancedInterleavedBuffer;
  private aimed = new THREE.Vector3();

  // push: our addition, the leaf ball dents away from players walking into it (bushes)
  constructor(references: THREE.Object3D[], colorANode: N, colorBNode: N, readonly seeThrough = false, push?: { radius: number; strength: number }) {
    // Geometry: 80 planes in a ball, normals bent outwards.
    const planes: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 80; i++) {
      const plane = new THREE.PlaneGeometry(0.8, 0.8);
      const spherical = new THREE.Spherical(1 - Math.pow(rng(), 3), Math.PI * 2 * rng(), Math.PI * rng());
      const position = new THREE.Vector3().setFromSpherical(spherical);
      plane.rotateZ(rng() * 9999);
      plane.rotateY(0);
      plane.translate(position.x, position.y, position.z);
      // our addition: every vertex knows its leaf centre, so a push moves the leaf as a whole
      plane.setAttribute('leafCenter', new THREE.BufferAttribute(new Float32Array([0, 1, 2, 3].flatMap(() => [position.x, position.y, position.z])), 3));
      const normal = position.clone().normalize();
      const normalArray = new Float32Array(12);
      const pa = plane.attributes.position.array;
      for (let v = 0; v < 4; v++) {
        const mixed = new THREE.Vector3(pa[v * 3], pa[v * 3 + 1], pa[v * 3 + 2]).lerp(normal, 0.85);
        normalArray.set([mixed.x, mixed.y, mixed.z], v * 3);
      }
      plane.setAttribute('normal', new THREE.BufferAttribute(normalArray, 3));
      planes.push(plane);
    }
    const geometry = mergeGeometries(planes);

    const foliageAlpha = Fn(() => {
      const rotatedUv = rotateUV(uv(), F.wind.offsetNode(positionLocal.xz).length().mul(2.2), vec2(0.5));
      return texture(F.resources.foliageTexture, rotatedUv).r;
    });
    const alphaNode = Fn(() => {
      const alpha = float(1).toVar();
      if (this.seeThrough) {
        const toPlayer = screenUV.sub(this.seeThroughPosition).toVar();
        toPlayer.mulAssign(vec2(screenSize.x.div(screenSize.y), 1));
        const distanceFade = smoothstep(this.seeThroughEdgeMin, this.seeThroughEdgeMax, toPlayer.length());
        alpha.assign(foliageAlpha().mul(distanceFade.mul(this.threshold.oneMinus()).add(this.threshold)));
      } else {
        alpha.assign(foliageAlpha());
      }
      alpha.subAssign(this.threshold);
      return alpha;
    })();
    const colorNode = Fn(() => {
      const mixStrength = normalWorld.dot(F.lighting.directionUniform).smoothstep(0, 1);
      return mix(colorANode, colorBNode, mixStrength);
    })();
    const material = new MeshDefaultMaterial({ colorNode, alphaNode, hasWater: false });

    // Transforms: random roll, facing the camera (re-aimed in update() when the view turns, see facing.ts).
    const towardCamera = F.view.spherical.offset.clone().normalize();
    this.spots = references.map((ref) => ({ roll: Math.PI * 2 * rng(), position: ref.position.clone(), scale: ref.scale.x }));
    const instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(this.spots.length * 16), 16);
    this.instanceMatrix = instanceMatrix;
    this.aim(towardCamera);
    // Bushes (push): our own instancing from one interleaved buffer (4 matrix columns), so the shader also knows each
    // leaf's world centre. instance() plus extra attributes would exceed WebGPU's 8 vertex buffers.
    const matrixBuffer = new THREE.InstancedInterleavedBuffer(instanceMatrix.array as Float32Array, 16);
    this.matrixBuffer = matrixBuffer;
    const cols: N[] = [0, 1, 2, 3].map((k) => instancedBufferAttribute(matrixBuffer, 'vec4', 16, k * 4));
    const pushRadius = uniform(push?.radius ?? 0);
    const pushStrength = uniform(push?.strength ?? 0);
    material.positionNode = Fn(() => {
      if (!push) {
        (instance(instanceMatrix) as N).toStack();
        return positionLocal;
      }
      const [c0, c1, c2, c3] = cols;
      const toWorld = (v: N): N => c0.xyz.mul(v.x).add(c1.xyz.mul(v.y)).add(c2.xyz.mul(v.z)).add(c3.xyz);
      const lc = attribute('leafCenter', 'vec3');
      const leafWorld = toWorld(lc).toVar();
      normalLocal.assign(c0.xyz.mul(normalLocal.x).add(c1.xyz.mul(normalLocal.y)).add(c2.xyz.mul(normalLocal.z)).normalize());
      // Leaves are pushed away whole (no stretching): offset from the leaf centre, stronger towards the top.
      const scale = length(c0.xyz);
      const lift = leafWorld.y.sub(c3.y.sub(scale)).div(scale.mul(2)).clamp(0, 1).mul(0.7).add(0.3);
      const p = pushAway(leafWorld.xz, pushRadius).mul(pushStrength).mul(lift);
      return toWorld(positionLocal).add(vec3(p.x, length(p).mul(-0.25), p.y));
    })();
    (material as N).receivedShadowPositionNode = positionLocal.add(F.lighting.directionUniform.mul(this.shadowOffset));
    (material as N).maskShadowNode = texture(F.resources.foliageTexture).r.greaterThan(0.5);

    this.mesh = new THREE.InstancedMesh(geometry, material, this.spots.length);
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    F.scene.add(this.mesh);
  }

  // Re-aim every leaf plane at the camera direction (our camera turns, his does not).
  private aim(toward: THREE.Vector3): void {
    const m = new THREE.Matrix4();
    const arr = this.instanceMatrix.array as Float32Array;
    this.spots.forEach((s, i) => leafMatrix(m, toward, s.roll, s.position, s.hidden ? 0 : s.scale).toArray(arr, i * 16));
    this.instanceMatrix.needsUpdate = true;
    if (this.matrixBuffer) this.matrixBuffer.needsUpdate = true;
    this.aimed.copy(toward);
  }

  // Our addition (felled trees, cleared brush): hide or show one leaf ball.
  setSpotVisible(i: number, on: boolean): void {
    const s = this.spots[i];
    if (!s || !s.hidden === on) return;
    s.hidden = !on;
    this.aim(this.aimed.clone());
  }

  // Our addition: remove from the scene (mining sites wander to the next building).
  dispose(): void {
    F.scene.remove(this.mesh);
    this.mesh.dispose();
  }

  // The leaves around the player fade so the figure stays visible (his see-through around the vehicle).
  update(playerScreen: THREE.Vector2): void {
    const toward = F.view.spherical.offset.clone().normalize();
    if (toward.angleTo(this.aimed) > 0.02) this.aim(toward);
    this.seeThroughPosition.value.copy(playerScreen);
    this.seeThroughEdgeMin.value = 3 / F.view.spherical.radius.current;
    this.seeThroughEdgeMax.value = 15 / F.view.spherical.radius.current;
  }
}

// ---- Trees.js ------------------------------------------------------------------------------------------------------
export class Trees {
  leaves: Foliage;
  private bodies: THREE.InstancedMesh;
  private matrices: THREE.Matrix4[];
  private perTree: number;

  constructor(visual: THREE.Object3D, references: THREE.Object3D[], colorA: string, colorB: string) {
    let body: THREE.Mesh | null = null;
    const leafParts: THREE.Mesh[] = [];
    visual.traverse((c: any) => {
      if (!c.isMesh) return;
      if (c.name.startsWith('treeLeaves')) leafParts.push(c);
      else if (c.name.startsWith('treeBody')) body = c;
    });
    const b = body as unknown as THREE.Mesh;
    updateObject(b);
    const bodies = new THREE.InstancedMesh(b.geometry, b.material, references.length);
    bodies.castShadow = true;
    bodies.receiveShadow = true;
    references.forEach((r, i) => {
      r.updateMatrixWorld();
      bodies.setMatrixAt(i, r.matrix);
    });
    F.scene.add(bodies);
    this.bodies = bodies;
    this.matrices = references.map((r) => r.matrix.clone());
    this.perTree = leafParts.length;

    const leafRefs: THREE.Object3D[] = [];
    for (const r of references) {
      for (const leaves of leafParts) {
        const finalMatrix = leaves.matrix.clone().premultiply(r.matrixWorld);
        const ref = new THREE.Object3D();
        ref.applyMatrix4(finalMatrix);
        leafRefs.push(ref);
      }
    }
    this.leaves = new Foliage(leafRefs, uniform(color(colorA)), uniform(color(colorB)), true);
  }

  // Our addition (felled and regrown trees): hide or show tree i with its leaves.
  show(i: number, on: boolean): void {
    this.bodies.setMatrixAt(i, on ? this.matrices[i] : new THREE.Matrix4().makeScale(0, 0, 0));
    this.bodies.instanceMatrix.needsUpdate = true;
    for (let k = 0; k < this.perTree; k++) this.leaves.setSpotVisible(i * this.perTree + k, on);
  }

  dispose(): void {
    F.scene.remove(this.bodies);
    this.bodies.dispose();
    this.leaves.dispose();
  }
}

// ---- Bushes.js -----------------------------------------------------------------------------------------------------
export class Bushes {
  foliage: Foliage;
  constructor(references: THREE.Object3D[]) {
    // radius and strength in m, TESTWERT
    this.foliage = new Foliage(references, uniform(color('#b4b536')), uniform(color('#d8cf3b')), false, { radius: 1.6, strength: 0.7 });
  }
}
