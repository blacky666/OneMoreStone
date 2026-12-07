/* eslint-disable @typescript-eslint/no-explicit-any */
// Ported from Bruno Simon's folio-2025 (MIT, Copyright (c) 2025 Bruno Simon, github.com/brunosimon/folio-2025):
// Game/Noises.js, Cycles/Cycles.js, Cycles/DayCycles.js, Ligthing.js, Fog.js, Wind.js, Terrain.js, View.js (camera and
// optimal area), Rendering.js, Passes/cheapDOF.js. Values are his. Removed: debug panels, physics, water, wheel tracks,
// reveal, weather, cinematic modes. The terrain data texture is painted for the One More Stone map (terrainMap.ts).
import * as THREE from 'three/webgpu';
import {
  Fn, ceil, color, convertToTexture, dot, float, floor, fract, int, mix, mod, mul, nodeObject, pass, rangeFogFactor,
  renderOutput, sin, smoothstep, texture, uniform, uv, vec2, vec4, viewportUV,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { DAY } from '../config';
import { hashBlur } from 'three/addons/tsl/display/hashBlur.js';

type N = any;

// ---- maths (utilities/maths.js) ------------------------------------------------------------------------------------
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(v, b));
export const lerp = (a: number, b: number, t: number): number => (1 - t) * a + t * b;
export const remap = (v: number, il: number, ih: number, ol: number, oh: number): number => ((v - il) * (oh - ol)) / (ih - il) + ol;
export const smooth = (v: number, a: number, b: number): number => {
  const x = clamp((v - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};

// ---- the shared context (his Game singleton) -----------------------------------------------------------------------
export const F: {
  renderer: THREE.WebGPURenderer;
  scene: THREE.Scene;
  noises: { perlin: THREE.Texture };
  day: DayCycles;
  lighting: Lighting;
  fog: Fog;
  wind: Wind;
  terrain: Terrain;
  view: View;
  resources: Record<string, any>;
} = {} as any;

// ---- Noises.js -----------------------------------------------------------------------------------------------------
const modulo = Fn(([a, b]: [N, N]) => {
  const divisor = vec2(b).toVar();
  return mod(mod(vec2(a), divisor).add(divisor), divisor);
}).setLayout({ name: 'modulo', type: 'vec2', inputs: [{ name: 'divident', type: 'vec2' }, { name: 'divisor', type: 'vec2' }] });

const random = Fn(([v]: [N]) => {
  const value = vec2(v).toVar();
  value.assign(vec2(dot(value, vec2(127.1, 311.7)), dot(value, vec2(269.5, 183.3))));
  return float(-1.0).add(mul(2.0, fract(sin(value).mul(43758.5453123))));
}).setLayout({ name: 'random', type: 'vec2', inputs: [{ name: 'value', type: 'vec2' }] });

const hash = Fn(([p_]: [N]) => {
  const p = vec2(p_).toVar();
  p.assign(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))));
  return fract(sin(p).mul(43758.5453123));
}).setLayout({ name: 'hash', type: 'vec2', inputs: [{ name: 'p', type: 'vec2' }] });

const perlinNode = Fn(([uv_, cells_, period_]: [N, N, N]) => {
  const period = vec2(period_).toVar();
  const cellAmount = float(cells_).toVar();
  const u = vec2(uv_).toVar();
  u.assign(u.mul(cellAmount));
  const cellsMinimum = vec2(floor(u)).toVar();
  const cellsMaximum = vec2(ceil(u)).toVar();
  const uvFract = vec2(fract(u)).toVar();
  cellsMinimum.assign(modulo(cellsMinimum, period));
  cellsMaximum.assign(modulo(cellsMaximum, period));
  const blur = vec2(smoothstep(0.0, 1.0, uvFract)).toVar();
  const ll = vec2(random(vec2(cellsMinimum.x, cellsMinimum.y))).toVar();
  const lr = vec2(random(vec2(cellsMaximum.x, cellsMinimum.y))).toVar();
  const ul = vec2(random(vec2(cellsMinimum.x, cellsMaximum.y))).toVar();
  const ur = vec2(random(vec2(cellsMaximum.x, cellsMaximum.y))).toVar();
  const fr = vec2(fract(u)).toVar();
  return mix(
    mix(dot(ll, fr.sub(vec2(int(0), int(0)))), dot(lr, fr.sub(vec2(int(1), int(0)))), blur.x),
    mix(dot(ul, fr.sub(vec2(int(0), int(1)))), dot(ur, fr.sub(vec2(int(1), int(1)))), blur.x),
    blur.y,
  ).mul(0.8).add(0.5);
}).setLayout({ name: 'perlinNode', type: 'float', inputs: [{ name: 'uv', type: 'vec2' }, { name: 'cell_amount', type: 'float' }, { name: 'period', type: 'vec2' }] });

export function setNoises(): void {
  const resolution = 128;
  const target = new THREE.RenderTarget(resolution, resolution, { depthBuffer: false, format: THREE.RedFormat, type: THREE.HalfFloatType });
  const perlin = target.texture;
  perlin.wrapS = THREE.RepeatWrapping;
  perlin.wrapT = THREE.RepeatWrapping;
  const material = new THREE.MeshBasicNodeMaterial();
  material.outputNode = vec4(perlinNode(uv(), 6.0, 6.0).remap(0.1, 0.9, 0.0, 1.0), hash(uv().mul(128).floor().div(128)).x, 0, 0);
  const quad = new THREE.QuadMesh(material);
  const r = F.renderer;
  const state = (THREE.RendererUtils as any).resetRendererState(r);
  r.setPixelRatio(1);
  r.setRenderTarget(target);
  quad.render(r);
  r.setRenderTarget(null);
  THREE.RendererUtils.restoreRendererState(r, state);
  F.noises = { perlin };
}

// ---- Cycles.js + DayCycles.js --------------------------------------------------------------------------------------
interface Preset { lightColor: THREE.Color; lightIntensity: number; shadowColor: THREE.Color; fogColorA: THREE.Color; fogColorB: THREE.Color; fogNearRatio: number; fogFarRatio: number }
const P = (lc: string, li: number, sc: string, fa: string, fb: string, fn: number, ff: number): Preset => ({
  lightColor: new THREE.Color(lc), lightIntensity: li, shadowColor: new THREE.Color(sc), fogColorA: new THREE.Color(fa), fogColorB: new THREE.Color(fb), fogNearRatio: fn, fogFarRatio: ff,
});
export const presets = {
  day: P('#ffd2c2', 1.2, '#6d3fff', '#00ffff', '#9b89ff', 0.315, 1.25),
  dusk: P('#ff8181', 1.2, '#4e009c', '#3e53ff', '#ff4ce4', 0, 1.25),
  night: P('#3240ff', 3.8, '#2f00db', '#10266f', '#490a42', -0.85, 1),
  dawn: P('#ffa882', 1.2, '#db004f', '#f885ff', '#ff7d24', 0.3, 1.25),
};

// His cycle is 4 min with keyframes 0 / .15 / .25 / .35 / .6 / .8 / .9. Ours follows DAY (config): full day, then dusk,
// deep night and dawn; the presets are his.
const DAY_MIN = DAY.light + DAY.dusk + DAY.night + DAY.dawn;
const NIGHT_FROM = (DAY.light + DAY.dusk / 2) / DAY_MIN; // lanterns on in the middle of dusk ...
const NIGHT_TO = (DAY.light + DAY.dusk + DAY.night + DAY.dawn / 2) / DAY_MIN; // ... and off in the middle of dawn

// Lantern light pools (0 = off, 1 = full): they fade over half a minute around the moment the lanterns switch on and off.
export function nightFactor(progress: number): number {
  const half = 0.25 / DAY_MIN;
  const sm = (x: number, a: number, b: number): number => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  return Math.min(sm(progress, NIGHT_FROM - half, NIGHT_FROM + half), 1 - sm(progress, NIGHT_TO - half, NIGHT_TO + half));
}

export class DayCycles {
  duration = DAY_MIN * 60;
  progress = 0;
  forced: number | null;
  steps: { p: Preset; stop: number }[];
  properties: Preset = P('#ffffff', 1, '#ffffff', '#ffffff', '#ffffff', 0, 1);

  constructor(forced: number | null) {
    this.forced = forced;
    const m = (min: number): number => min / DAY_MIN;
    const s = [
      { p: presets.day, stop: 0.0 },
      { p: presets.day, stop: m(DAY.light) },
      { p: presets.dusk, stop: m(DAY.light + DAY.dusk / 2) },
      { p: presets.night, stop: m(DAY.light + DAY.dusk) },
      { p: presets.night, stop: m(DAY.light + DAY.dusk + DAY.night) },
      { p: presets.dawn, stop: m(DAY.light + DAY.dusk + DAY.night + DAY.dawn / 2) },
    ];
    s.push({ ...s[0], stop: 1 + s[0].stop }); // fake step past 1 (his createKeyframes)
    this.steps = s;
    this.update();
  }

  update(): void {
    const absolute = this.forced !== null ? this.forced : Date.now() / 1000 / this.duration;
    this.progress = absolute % 1;
    let prev = -1;
    this.steps.forEach((st, i) => {
      if (st.stop <= this.progress) prev = i;
    });
    const a = this.steps[prev];
    const b = this.steps[(prev + 1) % this.steps.length];
    const t = smooth(this.progress, a.stop, b.stop);
    const o = this.properties;
    o.lightColor.lerpColors(a.p.lightColor, b.p.lightColor, t);
    o.lightIntensity = lerp(a.p.lightIntensity, b.p.lightIntensity, t);
    o.shadowColor.lerpColors(a.p.shadowColor, b.p.shadowColor, t);
    o.fogColorA.lerpColors(a.p.fogColorA, b.p.fogColorA, t);
    o.fogColorB.lerpColors(a.p.fogColorB, b.p.fogColorB, t);
    o.fogNearRatio = lerp(a.p.fogNearRatio, b.p.fogNearRatio, t);
    o.fogFarRatio = lerp(a.p.fogFarRatio, b.p.fogFarRatio, t);
  }

  // Our progress mapped onto his keyframes (0.9 / 1.15 / 1.25 / 1.35 / 1.6 / 1.8 / 1.9, mod 1) so the sun of Lighting
  // stands where his stands in the same phase.
  sunProgress(): number {
    const ours = [0, ...this.steps.slice(1, 6).map((st) => st.stop), 1];
    const his = [0.9, 1.15, 1.25, 1.35, 1.6, 1.8, 1.9];
    let i = 0;
    while (i < ours.length - 2 && ours[i + 1] <= this.progress) i++;
    const t = (this.progress - ours[i]) / (ours[i + 1] - ours[i]);
    return (his[i] + t * (his[i + 1] - his[i])) % 1;
  }

  isNight(): boolean {
    return this.progress >= NIGHT_FROM && this.progress < NIGHT_TO;
  }
}

// ---- Ligthing.js ---------------------------------------------------------------------------------------------------
export class Lighting {
  phi = 0.63;
  theta = 0.72;
  phiAmplitude = 0.62;
  thetaAmplitude = 1.25;
  near = 1;
  spherical: THREE.Spherical;
  direction = new THREE.Vector3();
  directionUniform: N;
  colorUniform: N = uniform(color('#ffffff'));
  intensityUniform: N = uniform(1);
  mapSize = 2048;
  light: THREE.DirectionalLight;
  lightBounceEdgeLow: N = uniform(float(-1));
  lightBounceEdgeHigh: N = uniform(float(1));
  lightBounceDistance: N = uniform(float(1.5));
  lightBounceMultiplier: N = uniform(float(1));
  shadowColor: N;
  coreShadowEdgeLow: N = uniform(float(-0.25));
  coreShadowEdgeHigh: N = uniform(float(1));
  // Our addition (user 05.12.): the sun turns with the camera by the angle the view is turned away from his default,
  // so light and camera keep his relation from every side (fixed sun: turned views showed only flat shadow sides).
  static readonly VIEW_THETA = Math.PI * 0.25; // his default camera theta (View.spherical.theta)

  constructor() {
    const area = F.view.optimalArea;
    this.spherical = new THREE.Spherical(area.radius + this.near, this.phi, this.theta);
    this.direction.setFromSpherical(this.spherical).normalize();
    this.directionUniform = uniform(this.direction);
    this.shadowColor = uniform(F.day.properties.shadowColor);
    this.light = new THREE.DirectionalLight(0xffffff, 5);
    this.light.position.setFromSpherical(this.spherical);
    this.light.castShadow = true;
    F.scene.add(this.light, this.light.target);
    const s = this.light.shadow;
    const amplitude = area.radius;
    s.camera.top = amplitude;
    s.camera.right = amplitude;
    s.camera.bottom = -amplitude;
    s.camera.left = -amplitude;
    s.camera.near = this.near;
    s.camera.far = this.near + area.radius * 2;
    s.bias = -0.001;
    s.normalBias = 0.1;
    s.radius = 3;
    s.camera.updateProjectionMatrix();
    s.mapSize.set(this.mapSize, this.mapSize);
  }

  update(): void {
    const progressOffset = 9 / 16;
    const p = F.day.sunProgress();
    const turned = F.view.spherical.theta - Lighting.VIEW_THETA;
    this.spherical.theta = this.theta + Math.sin(-(p + progressOffset) * Math.PI * 2) * this.thetaAmplitude + turned;
    this.spherical.phi = this.phi + Math.cos(-(p + progressOffset) * Math.PI * 2) * 0.5 * this.phiAmplitude;
    this.direction.setFromSpherical(this.spherical).normalize();
    const at = F.view.optimalArea.position;
    this.light.position.setFromSpherical(this.spherical).add(at);
    this.light.target.position.copy(at);
    this.colorUniform.value.copy(F.day.properties.lightColor);
    this.intensityUniform.value = F.day.properties.lightIntensity;
  }
}

// ---- Fog.js --------------------------------------------------------------------------------------------------------
export class Fog {
  zoomCompensation = 1; // TESTWERT
  colorA: N = uniform(color('#ff0000'));
  colorB: N = uniform(color('#0000ff'));
  radialCenter: N = uniform(vec2(0, 0));
  radialStart: N = uniform(0);
  radialEnd: N = uniform(1);
  color: N;
  near: N;
  far: N;
  strength: N;

  constructor() {
    const colorMix = vec2(viewportUV.xy).sub(this.radialCenter).length().smoothstep(this.radialStart, this.radialEnd);
    this.color = mix(this.colorA, this.colorB, colorMix);
    F.scene.backgroundNode = this.color;
    this.near = uniform(F.view.optimalArea.nearDistance);
    this.far = uniform(F.view.optimalArea.farDistance);
    this.strength = rangeFogFactor(this.near, this.far);
  }

  update(): void {
    const area = F.view.optimalArea;
    const amplitude = area.farDistance - area.nearDistance;
    this.colorA.value.copy(F.day.properties.fogColorA);
    this.colorB.value.copy(F.day.properties.fogColorB);
    // Our addition (user 04.12.: fog in the upper third too strong when zoomed out): push the fog back by the extra
    // camera distance beyond his default zoom, times a TESTWERT factor.
    const v = F.view;
    const defaultRadius = lerp(v.spherical.radius.edges.min, v.spherical.radius.edges.max + v.ratioOverflow * v.spherical.radius.nonIdealRatioOffset, 1 - 0.6);
    const push = Math.max(0, v.spherical.radius.current - defaultRadius) * this.zoomCompensation;
    this.near.value = area.nearDistance + F.day.properties.fogNearRatio * amplitude + push;
    this.far.value = area.nearDistance + F.day.properties.fogFarRatio * amplitude + push;
  }
}

// ---- Wind.js -------------------------------------------------------------------------------------------------------
export class Wind {
  angle = Math.PI * 0.6;
  direction: N = uniform(vec2(Math.sin(this.angle), Math.cos(this.angle)));
  positionFrequency: N = uniform(0.5);
  strength: N = uniform(0.5);
  localTime: N = uniform(0);
  timeFrequency = 0.1;
  offsetNode: N;

  constructor() {
    this.offsetNode = Fn(([position]: [N]) => {
      const remaped = position.mul(this.positionFrequency);
      const noiseUv1 = remaped.xy.mul(0.2).add(this.direction.mul(this.localTime)).xy;
      const noise1 = texture(F.noises.perlin, noiseUv1).r.sub(0.5);
      const noiseUv2 = remaped.xy.mul(0.1).add(this.direction.mul(this.localTime.mul(0.2))).xy;
      const noise2 = texture(F.noises.perlin, noiseUv2).r.sub(0.5);
      const intensity = noise2.add(noise1);
      return vec2(this.direction.mul(intensity).mul(this.strength));
    });
  }

  update(dt: number): void {
    this.localTime.value += dt * this.timeFrequency * this.strength.value;
  }
}

// ---- Terrain.js ----------------------------------------------------------------------------------------------------
export class Terrain {
  subdivision = 128;
  size = 192;
  gradientTexture: THREE.Texture;
  grassColorUniform: N = uniform(color('#b8b62e'));
  terrainNode: N;
  colorNode: N;

  constructor(dataTexture: THREE.Texture) {
    const height = 16;
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = height;
    this.gradientTexture = new THREE.Texture(canvas);
    this.gradientTexture.colorSpace = THREE.SRGBColorSpace;
    const ctx = canvas.getContext('2d')!;
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    for (const c of [{ stop: 0.1, value: '#ffa94e' }, { stop: 0.3, value: '#5bc2b9' }, { stop: 0.9, value: '#13375f' }]) gradient.addColorStop(c.stop, c.value);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1, height);
    this.gradientTexture.needsUpdate = true;

    const worldPositionToUvNode = Fn(([position]: [N]) => position.div(this.subdivision).div(1.5).add(0.5));
    this.terrainNode = Fn(([position]: [N]) => texture(dataTexture, worldPositionToUvNode(position)));
    this.colorNode = Fn(([terrainData]: [N]) => {
      const baseColor = texture(this.gradientTexture, vec2(0, terrainData.b.oneMinus()));
      baseColor.assign(mix(baseColor, this.grassColorUniform, terrainData.g));
      return baseColor.rgb;
    });
  }
}

// ---- View.js (default mode only) -----------------------------------------------------------------------------------
export class View {
  idealRatio = 1920 / 1080;
  rotateSensitivity = 0.006; // rad per pixel, TESTWERT
  // Our addition (user 05.12.): zooming in tilts the camera flatter to see further ahead; fully zoomed out keeps his angle,
  // fully zoomed in is this much flatter (user: "lass uns mal 10 grad weniger", a value to try).
  zoomTilt = (10 * Math.PI) / 180;
  // Zoomed in, the camera aims this far ahead of the figure (m at full zoom, scaled by the zoom ratio), so the figure sits
  // in the lower half of the picture (user 05.12.: fully zoomed in it was too high).
  zoomAhead = 4; // TESTWERT, measured: head at 0.48 and feet at 0.83 of the picture height (0 m: 0.23 / 0.50)
  ratioOverflow = 0;
  camera: THREE.PerspectiveCamera;
  focus = { position: new THREE.Vector3(), smoothed: new THREE.Vector3() };
  zoom = { baseRatio: 0.6, ratio: 0.6, smoothedRatio: 0.6, sensitivity: 0.05 };
  spherical = {
    phi: Math.PI * 0.31,
    theta: Math.PI * 0.25,
    radius: { edges: { min: 15, max: 30 }, current: 0, nonIdealRatioOffset: 9 },
    offset: new THREE.Vector3(),
  };
  optimalArea = {
    position: new THREE.Vector3(),
    basePosition: new THREE.Vector3(),
    nearPosition: new THREE.Vector3(),
    farPosition: new THREE.Vector3(),
    nearDistance: 0,
    farDistance: 0,
    radius: 0,
  };

  constructor() {
    this.ratioOverflow = Math.max(1, this.idealRatio / (innerWidth / innerHeight)) - 1;
    this.spherical.radius.current = lerp(this.spherical.radius.edges.min, this.spherical.radius.edges.max, 1 - this.zoom.smoothedRatio);
    this.spherical.offset.setFromSphericalCoords(this.spherical.radius.current, this.spherical.phi, this.spherical.theta);
    this.camera = new THREE.PerspectiveCamera(25, innerWidth / innerHeight, 0.1, 200);
    this.camera.position.copy(this.spherical.offset);
    F.scene.add(this.camera);
    this.updateOptimalArea();
    // Middle mouse button drag turns the view around the player (our addition, not in folio-2025).
    let dragX: number | null = null;
    window.addEventListener('pointerdown', (e) => {
      if (e.button !== 1) return;
      e.preventDefault(); // no autoscroll
      dragX = e.clientX;
    });
    window.addEventListener('mousedown', (e) => {
      if (e.button === 1) e.preventDefault();
    });
    window.addEventListener('pointermove', (e) => {
      if (dragX === null) return;
      this.spherical.theta -= (e.clientX - dragX) * this.rotateSensitivity;
      dragX = e.clientX;
      this.updateOptimalArea();
    });
    window.addEventListener('pointerup', (e) => {
      if (e.button === 1) dragX = null;
    });
    window.addEventListener('wheel', (e) => {
      this.zoom.baseRatio = clamp(this.zoom.baseRatio - Math.sign(e.deltaY) * this.zoom.sensitivity, 0, 1);
    }, { passive: true });
  }

  // The ground area the camera sees at its widest zoom: drives the size of floor, grass and shadow camera.
  updateOptimalArea(): void {
    const cam = this.camera.clone();
    const radiusMax = this.spherical.radius.edges.max + this.ratioOverflow * this.spherical.radius.nonIdealRatioOffset;
    cam.position.setFromSphericalCoords(radiusMax, this.spherical.phi, this.spherical.theta);
    cam.lookAt(new THREE.Vector3());
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = (x: number, y: number, out: THREE.Vector3): THREE.Vector3 => {
      ray.setFromCamera(new THREE.Vector2(x, y), cam);
      ray.ray.intersectPlane(plane, out);
      return out;
    };
    const a = this.optimalArea;
    hit(1, -1, a.nearPosition);
    hit(-1, 1, a.farPosition);
    const centerA = a.nearPosition.clone().lerp(a.farPosition, 0.5);
    hit(-1, -1, a.nearPosition);
    hit(1, 1, a.farPosition);
    const centerB = a.nearPosition.clone().lerp(a.farPosition, 0.5);
    a.basePosition = centerA.clone().lerp(centerB, 0.5);
    a.radius = a.basePosition.distanceTo(a.farPosition);
    hit(0, -1, a.nearPosition);
    hit(0, 1, a.farPosition);
    a.nearDistance = cam.position.distanceTo(a.nearPosition);
    a.farDistance = cam.position.distanceTo(a.farPosition);
  }

  resize(): void {
    this.ratioOverflow = Math.max(1, this.idealRatio / (innerWidth / innerHeight)) - 1;
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.updateOptimalArea();
  }

  update(dt: number, target: THREE.Vector3): void {
    this.focus.position.copy(target);
    const easing = Math.min(1, dt * 10);
    this.focus.smoothed.lerp(this.focus.position, easing);
    this.zoom.ratio = this.zoom.baseRatio;
    this.zoom.smoothedRatio = lerp(this.zoom.smoothedRatio, this.zoom.ratio, Math.min(1, dt * 10));
    const radiusMax = this.spherical.radius.edges.max + this.ratioOverflow * this.spherical.radius.nonIdealRatioOffset;
    this.spherical.radius.current = lerp(this.spherical.radius.edges.min, radiusMax, 1 - this.zoom.smoothedRatio);
    const phi = this.spherical.phi + this.zoomTilt * this.zoom.smoothedRatio; // ratio 0 = fully out, 1 = fully in
    this.spherical.offset.setFromSphericalCoords(this.spherical.radius.current, phi, this.spherical.theta);
    const ahead = this.zoomAhead * this.zoom.smoothedRatio;
    const look = this.focus.smoothed.clone();
    look.x -= Math.sin(this.spherical.theta) * ahead;
    look.z -= Math.cos(this.spherical.theta) * ahead;
    this.camera.position.copy(look).add(this.spherical.offset);
    this.camera.rotation.set(0, 0, 0);
    this.camera.lookAt(look);
    this.camera.updateMatrixWorld();
    this.optimalArea.position.copy(this.optimalArea.basePosition).add(new THREE.Vector3(this.focus.smoothed.x, 0, this.focus.smoothed.z));
  }

  snap(target: THREE.Vector3): void {
    this.focus.smoothed.copy(target);
    this.update(0, target);
  }
}

// ---- Passes/cheapDOF.js --------------------------------------------------------------------------------------------
class CheapDOFNode extends THREE.Node {
  static get type(): string {
    return 'CheapDOFNode';
  }
  textureNode: N;
  start: N = uniform(0.2);
  end: N = uniform(0.5);
  repeats: N = uniform(25);
  amount: N = uniform(0.003);
  constructor(textureNode: N) {
    super('vec4');
    this.textureNode = textureNode;
  }
  setup(): N {
    return Fn(() => {
      const strength = uv().y.sub(0.5).abs().smoothstep(this.start, this.end);
      const blurOutput = hashBlur(this.textureNode, strength.mul(this.amount), { repeats: this.repeats, premultipliedAlpha: true });
      return mix(this.textureNode, blurOutput, strength);
    })();
  }
}
const cheapDOF = (node: N): N => nodeObject(new CheapDOFNode(convertToTexture(node)));

// ---- Rendering.js (quality level 0) --------------------------------------------------------------------------------
export function makePipeline(): THREE.RenderPipeline {
  const pipeline = new THREE.RenderPipeline(F.renderer);
  const scenePass = pass(F.scene, F.view.camera);
  const scenePassColor = scenePass.getTextureNode('output');
  const bloomPass: N = bloom(scenePassColor);
  bloomPass._nMips = 5;
  bloomPass.threshold.value = 1;
  bloomPass.strength.value = 0.25;
  bloomPass.smoothWidth.value = 1;
  const dof = cheapDOF(renderOutput(scenePass));
  pipeline.outputNode = dof.add(bloomPass);
  return pipeline;
}

export function createRenderer(): THREE.WebGPURenderer {
  const r = new THREE.WebGPURenderer({ powerPreference: 'high-performance', forceWebGL: false, antialias: Math.min(devicePixelRatio, 2) < 2 });
  r.setSize(innerWidth, innerHeight);
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.sortObjects = false;
  r.shadowMap.enabled = true;
  return r;
}
