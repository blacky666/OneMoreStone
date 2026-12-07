/* eslint-disable @typescript-eslint/no-explicit-any */
// Ported from Bruno Simon's folio-2025 (MIT, Copyright (c) 2025 Bruno Simon): Game/World/Leaves.js, WindLines.js,
// Flowers.js, Geometries/LineGeometry.js + WindLineGeometry.js, the wind part of Weather.js and the leaves value of
// Cycles/YearCycles.js. Values are his. The player replaces his vehicle as the thing that pushes the leaves.
import * as THREE from 'three/webgpu';
import {
  Fn, attribute, cameraProjectionMatrix, cameraViewMatrix, color, float, floor, hash, instance, instanceIndex, instancedArray,
  length, materialNormal, max, mix, mod, modelViewMatrix, modelWorldMatrix, mul, normalWorld, positionGeometry, positionLocal, rotateUV, sin,
  step, texture, uniform, vec2, vec3, vec4, vertexIndex,
} from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import seedrandom from 'seedrandom';
import { F, clamp, lerp, remap, smooth } from './core';
import { MeshDefaultMaterial, water } from './material';
import { pushAway } from './nature';

type N = any;

// ---- Weather.js (wind only) and YearCycles.js (leaves only) --------------------------------------------------------
export function weatherWind(): number {
  const x = Date.now() / 1000 / (4 * 60); // his dayCycles.absoluteProgress (4 min): the wind keeps his pace, our day is longer
  const noise = Math.sin(x) * Math.sin(x * 1.678) * Math.sin(x * 2.345);
  return clamp(noise * 0.5 + 0.5, 0, 1);
}

export function yearLeaves(): number {
  const p = (Date.now() / 1000 / (60 * 60 * 24 * 365)) % 1;
  // winter 0.125, spring 0.375, summer 0.625, fall 0.875 (+ his fake steps around 0..1)
  const steps = [
    { v: 1, stop: -0.125 }, { v: 0.25, stop: 0.125 }, { v: 0, stop: 0.375 }, { v: 0.25, stop: 0.625 }, { v: 1, stop: 0.875 }, { v: 0.25, stop: 1.125 },
  ];
  let i = 0;
  while (i < steps.length - 2 && steps[i + 1].stop <= p) i++;
  return lerp(steps[i].v, steps[i + 1].v, smooth(p, steps[i].stop, steps[i + 1].stop));
}

// ---- Leaves.js -----------------------------------------------------------------------------------------------------
export class Leaves {
  count: number;
  focusPoint: N = uniform(vec2());
  pusherVelocity: N = uniform(vec3());
  pusherPosition: N = uniform(vec3());
  delta: N = uniform(0);
  updateCompute: N;
  mesh: THREE.Mesh;

  constructor() {
    const power = Math.round(remap(yearLeaves(), 0.25, 1, 7, 11));
    this.count = Math.pow(2, Math.max(7, power));

    // Leaf outline instead of his skewed square (user request): pointed tip, round belly, short stem.
    const leaf = new THREE.Shape();
    leaf.moveTo(0, -0.34);
    leaf.bezierCurveTo(0.4, -0.26, 0.32, 0.26, 0, 0.5);
    leaf.bezierCurveTo(-0.32, 0.26, -0.4, -0.26, 0, -0.34);
    const stem = new THREE.Shape();
    stem.moveTo(-0.025, -0.5);
    stem.lineTo(0.025, -0.5);
    stem.lineTo(0.025, -0.3);
    stem.lineTo(-0.025, -0.3);
    stem.lineTo(-0.025, -0.5);
    const geometry = new THREE.ShapeGeometry([leaf, stem], 6);
    geometry.rotateX(-Math.PI * 0.5);

    const scale = uniform(0.25);
    const rotationFrequency = uniform(3);
    const rotationElevationMultiplier = uniform(1);
    const pushSidewaysMultiplier = uniform(20);
    const pushMultiplier = uniform(100);
    const windFrequency = uniform(0.005);
    const windMultiplier = uniform(0.5);
    const upwardMultiplier = uniform(1);
    const defaultDamping = uniform(1.5);
    const waterDamping = uniform(0.75);
    const gravity = uniform(9.807);

    const positionBuffer: N = instancedArray(this.count, 'vec3');
    const velocityBuffer: N = instancedArray(this.count, 'vec3');
    const fill = (f: (i: number) => number): Float32Array => Float32Array.from({ length: this.count }, (_, i) => f(i));
    const baseRotationBuffer: N = instancedArray(fill(() => Math.random() * Math.PI * 2), 'float').toAttribute();
    const scaleBuffer: N = instancedArray(fill(() => Math.random() * 0.5 + 0.5), 'float').toAttribute();
    const weightBuffer: N = instancedArray(fill(() => Math.random() * 0.1 + 0.1), 'float');
    const colorA = uniform(color(0x95513a));
    const colorB = uniform(color(0xf56a3a));
    const colorNode = Fn(() => vec3(mix(colorA, colorB, hash(instanceIndex.add(99)))))();
    const normalArray = new Float32Array(this.count * 3);
    for (let i = 0; i < this.count; i++) {
      const n = new THREE.Vector3(0, 1, 0);
      n.applyAxisAngle(new THREE.Vector3(1, 0, 0), (Math.random() - 0.5) * 2);
      n.applyAxisAngle(new THREE.Vector3(0, 0, 1), (Math.random() - 0.5) * 2);
      n.toArray(normalArray, i * 3);
    }
    const normalBuffer: N = instancedArray(normalArray, 'vec3').toAttribute();

    const material = new MeshDefaultMaterial({ side: THREE.DoubleSide, colorNode, normalNode: normalWorld, transparent: true, hasWater: false });
    material.positionNode = Fn(() => {
      materialNormal.assign(modelViewMatrix.mul(vec4(normalBuffer, 0)));
      const leavePosition = positionBuffer.toAttribute();
      const newPosition = positionGeometry.mul(scaleBuffer).mul(scale).toVar();
      const rotationMultiplier = max(leavePosition.y.mul(rotationElevationMultiplier), 0);
      const rotationZ = sin(leavePosition.x.mul(rotationFrequency)).mul(rotationMultiplier);
      const rotationX = sin(leavePosition.z.mul(rotationFrequency)).mul(rotationMultiplier);
      newPosition.xy.assign(rotateUV(newPosition.xy, rotationZ, vec2(0)));
      newPosition.yz.assign(rotateUV(newPosition.yz, rotationX, vec2(0)));
      newPosition.xz.assign(rotateUV(newPosition.xz, baseRotationBuffer, vec2(0)));
      return newPosition.add(leavePosition);
    })();

    const size = float(F.view.optimalArea.radius * 2);
    const init = Fn(() => {
      const position = positionBuffer.element(instanceIndex);
      position.assign(vec3(hash(instanceIndex).sub(0.5).mul(size), 0, hash(instanceIndex.add(1)).sub(0.5).mul(size)));
      const noise = texture(F.noises.perlin, position.xz.mul(0.02)).r;
      position.x.addAssign(noise.mul(15));
    })();
    void F.renderer.computeAsync(init.compute(this.count));

    const update = Fn(() => {
      const position = positionBuffer.element(instanceIndex);
      const velocity = velocityBuffer.element(instanceIndex);
      const weight = weightBuffer.element(instanceIndex);
      const terrainData = F.terrain.terrainNode(position.xz);

      // Push from the player
      const delta = position.sub(this.pusherPosition);
      const pushSideways = vec3(delta.x, 0, delta.z).normalize().mul(pushSidewaysMultiplier);
      const pushVelocity = vec3(this.pusherVelocity.x, 0, this.pusherVelocity.z).mul(pushMultiplier);
      const pusherMultiplier = delta.length().remapClamp(0.5, 2, 1, 0);
      const speedMultiplier = this.pusherVelocity.length();
      velocity.addAssign(pushVelocity.add(pushSideways).mul(speedMultiplier).mul(pusherMultiplier));

      // Wind
      const noiseUv = position.xz.mul(windFrequency).add(F.wind.direction.mul(F.wind.localTime)).xy;
      const noise = texture(F.noises.perlin, noiseUv).r;
      const windStrength = F.wind.strength.sub(noise).mul(weight).mul(windMultiplier).max(0);
      velocity.x.addAssign(F.wind.direction.x.mul(windStrength));
      velocity.z.addAssign(F.wind.direction.y.mul(windStrength));

      // Upward fly (`velocity.y = ...` is a swizzle assignment in TSL: it does emit shader code)
      const upwardDim = position.y.remapClamp(0, 6, 1, 0);
      velocity.y = velocity.xz.length().min(2).mul(upwardMultiplier).mul(upwardDim);

      // Damping
      const groundDamping = terrainData.b.remapClamp(0.4, 0, waterDamping, defaultDamping);
      const inTheAirDamping = step(0.05, position.y).mul(defaultDamping);
      const damping = max(groundDamping, inTheAirDamping).mul(this.delta);
      velocity.mulAssign(float(1).sub(damping));

      // Gravity
      velocity.y = velocity.y.sub(gravity.mul(weight));
      position.addAssign(velocity.mul(this.delta));

      // Clamp to floor / water
      const floorY = terrainData.b.remapClamp(0.02, 0.13, 0, water.surfaceElevationUniform).add(0.02);
      position.y.assign(max(position.y, floorY));

      // Loop around the focus
      const halfSize = size.mul(0.5);
      position.x.assign(mod(position.x.add(halfSize).sub(this.focusPoint.x), size).sub(halfSize).add(this.focusPoint.x));
      position.z.assign(mod(position.z.add(halfSize).sub(this.focusPoint.y), size).sub(halfSize).add(this.focusPoint.y));
    })();
    this.updateCompute = update.compute(this.count);

    this.mesh = new THREE.Mesh(geometry, material);
    (this.mesh as N).count = this.count;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 2;
    F.scene.add(this.mesh);
  }

  update(dt: number, pusher: THREE.Vector3, pusherVelocity: THREE.Vector3): void {
    this.focusPoint.value.set(F.view.optimalArea.position.x, F.view.optimalArea.position.z);
    this.pusherPosition.value.copy(pusher);
    this.pusherVelocity.value.copy(pusherVelocity);
    this.delta.value = dt;
    void F.renderer.computeAsync(this.updateCompute);
  }
}

// ---- LineGeometry.js + WindLineGeometry.js -------------------------------------------------------------------------
function windLineGeometry(length = 10, handlesCount = 4, amplitude = 1, divisions = 30): THREE.BufferGeometry {
  const halfExtent = length / 2;
  const handleSpan = length / (handlesCount - 1);
  const handles: THREE.Vector3[] = [];
  for (let i = 0; i < handlesCount; i++) handles.push(new THREE.Vector3(0, (i % 2) - 0.5 * amplitude, -halfExtent + i * handleSpan));
  const points = new THREE.CatmullRomCurve3(handles).getPoints(divisions);
  const count = points.length;
  const positions = new Float32Array(count * 6);
  const ratios = new Float32Array(count * 2);
  const indices = new Uint16Array((count - 1) * 6);
  for (let i = 0; i < count; i++) {
    const p = points[i];
    positions.set([p.x, p.y, p.z, p.x, p.y, p.z], i * 6);
    ratios.set([i / (count - 1), i / (count - 1)], i * 2);
    if (i < count - 1) indices.set([i * 2 + 2, i * 2, i * 2 + 1, i * 2 + 1, i * 2 + 3, i * 2 + 2], i * 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('ratio', new THREE.Float32BufferAttribute(ratios, 1));
  g.setIndex(new THREE.Uint16BufferAttribute(indices, 1));
  return g;
}

// ---- WindLines.js --------------------------------------------------------------------------------------------------
class WindLine {
  available = true;
  thickness: N = uniform(0.1);
  progress: N = uniform(0);
  mesh: THREE.Mesh;
  anim: { from: THREE.Vector3; to: THREE.Vector3; t: number; duration: number } | null = null;

  constructor() {
    const material = new MeshDefaultMaterial({
      colorNode: color(0xffffff), normalNode: vec3(0, 1, 0), hasCoreShadows: false, hasDropShadows: false, hasLightBounce: false, hasFog: false, transparent: true, hasWater: false,
    });
    const tangentNode = vec3(0, 1, -1);
    material.vertexNode = Fn(() => {
      const worldPosition = modelWorldMatrix.mul(vec4(positionGeometry, 1)).toVar();
      const tangent = tangentNode.normalize();
      const ratio = attribute('ratio', 'float') as N;
      const baseThickness = ratio.sub(0.5).abs().mul(2).oneMinus().smoothstep(0, 1);
      const remapedProgress = this.progress.mul(3).sub(1);
      const progressThickness = ratio.sub(remapedProgress).abs().oneMinus().smoothstep(0, 1);
      const finalThickness = mul(this.thickness, baseThickness, progressThickness);
      const sideStep = floor(vertexIndex.toFloat().mul(3).sub(2).div(3).mod(2)).sub(0.5);
      worldPosition.addAssign(vec4(tangent.mul(sideStep.mul(finalThickness)), 0));
      return cameraProjectionMatrix.mul(cameraViewMatrix.mul(worldPosition));
    })();
    this.mesh = new THREE.Mesh(windLineGeometry(), material);
    this.mesh.renderOrder = 1;
    this.mesh.position.y = 2;
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    F.scene.add(this.mesh);
  }
}

export class WindLines {
  intervalRange = { min: 300, max: 2000 };
  translation = 1;
  pool = [new WindLine(), new WindLine(), new WindLine(), new WindLine()];
  private timer = 0;

  update(dt: number, focus: THREE.Vector3): void {
    this.timer -= dt * 1000;
    if (this.timer <= 0) {
      this.timer = this.intervalRange.min + Math.random() * (this.intervalRange.max - this.intervalRange.min);
      this.display(focus);
    }
    for (const w of this.pool) {
      if (!w.anim) continue;
      w.anim.t += dt;
      const k = Math.min(1, w.anim.t / w.anim.duration);
      w.mesh.position.lerpVectors(w.anim.from, w.anim.to, k);
      w.progress.value = k;
      if (k >= 1) {
        w.mesh.visible = false;
        w.available = true;
        w.anim = null;
      }
    }
  }

  private display(focus: THREE.Vector3): void {
    const w = this.pool.find((l) => l.available);
    if (!w) return;
    const duration = clamp(remap(weatherWind(), 0, 1, 8, 2), 2, 8);
    w.mesh.visible = true;
    w.available = false;
    const angle = F.wind.angle;
    const from = new THREE.Vector3(focus.x + (Math.random() - 0.5) * F.view.optimalArea.radius, 2, focus.z + (Math.random() - 0.5) * F.view.optimalArea.radius);
    w.mesh.rotation.y = angle;
    w.anim = { from, to: from.clone().add(new THREE.Vector3(Math.sin(angle) * this.translation, 0, Math.cos(angle) * this.translation)), t: 0, duration };
    w.progress.value = 0;
  }
}

// ---- Flowers.js ----------------------------------------------------------------------------------------------------
export class Flowers {
  mesh: THREE.Mesh;
  constructor(clusters: THREE.Vector3[]) {
    const rng = seedrandom.alea('flowers');
    const matrices: THREE.Matrix4[] = [];
    for (const c of clusters) {
      const n = 3 + Math.floor(rng() * 8);
      for (let j = 0; j < n; j++) {
        const o = new THREE.Object3D();
        o.rotation.y = Math.PI * 2 * rng();
        o.position.set(c.x + (rng() - 0.5) * 3, c.y, c.z + (rng() - 0.5) * 3);
        o.scale.setScalar(0.6 + rng() * 0.4);
        o.updateMatrix();
        matrices.push(o.matrix);
      }
    }
    const planes: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 8; i++) {
      const plane = new THREE.PlaneGeometry(0.08, 0.08);
      const direction = new THREE.Vector3().setFromSpherical(new THREE.Spherical(1, Math.PI * 0.2 * rng(), Math.PI * 2 * rng()));
      const position = direction.clone().setLength(1 + (rng() - 0.5) * 0.5);
      position.y -= 0.75;
      const matrix = new THREE.Matrix4();
      matrix.lookAt(direction, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
      matrix.setPosition(position);
      matrix.scale(new THREE.Vector3(1, 1, 1).setScalar(1 + (Math.random() - 0.5)));
      plane.applyMatrix4(matrix);
      planes.push(plane);
    }
    const geometry = mergeGeometries(planes);
    geometry.deleteAttribute('uv');
    const material = new MeshDefaultMaterial({ side: THREE.DoubleSide, colorNode: uniform(color('#ffffff')), hasWater: false });
    (material as N).receivedShadowPositionNode = positionLocal.add(F.lighting.directionUniform.mul(uniform(0.25)));
    const instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(matrices.length * 16), 16);
    matrices.forEach((m, i) => m.toArray(instanceMatrix.array, i * 16));
    const wind = F.wind.offsetNode(positionLocal.xz);
    const multiplier = positionLocal.y.clamp(0, 1);
    material.positionNode = Fn(() => {
      (instance(instanceMatrix) as N).toStack();
      // our addition: flowers bend away from players (radius / strength in m, TESTWERT)
      const push = pushAway(positionLocal.xz, uniform(0.7)).mul(0.35).mul(multiplier);
      return positionLocal.add(vec3(wind.x, 0, wind.y).mul(multiplier)).add(vec3(push.x, length(push).mul(-0.5), push.y));
    })();
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    (this.mesh as N).count = matrices.length;
    this.mesh.frustumCulled = false;
    F.scene.add(this.mesh);
  }
}
