/* eslint-disable @typescript-eslint/no-explicit-any */
// Ported from Bruno Simon's folio-2025 (MIT, Copyright (c) 2025 Bruno Simon): Game/Materials/MeshDefaultMaterial.js and
// the palette / emissive materials of Game/Materials.js. Water and reveal are not used here.
import * as THREE from 'three/webgpu';
import { Fn, If, color, float, frontFacing, luminance, max, mix, normalWorld, positionWorld, smoothstep, texture, uniform, uniformArray, uv, vec3, vec4 } from 'three/tsl';
import { F } from './core';

type N = any;

// Our addition (user 04.12.: lanterns light up their surroundings): up to 16 warm light pools, xyz = position,
// w = 1 when lit. Strength follows the night (set every frame by the world). Radius and colour are TESTWERT.
export const LANTERN_MAX = 16;
export const lanternLights: N = uniformArray(Array.from({ length: LANTERN_MAX }, () => new THREE.Vector4(0, -100, 0, 0)), 'vec4');
export const lanternNight: N = uniform(0);
const lanternRadius = uniform(4.5);
const lanternColor = uniform(color('#ff9a4a'));
const lanternStrength = uniform(1.6);

export interface DefaultMaterialParameters {
  colorNode?: N;
  normalNode?: N;
  alphaNode?: N;
  shadowNode?: N;
  alphaTest?: number;
  side?: THREE.Side;
  transparent?: boolean;
  depthWrite?: boolean;
  hasCoreShadows?: boolean;
  hasDropShadows?: boolean;
  hasLightBounce?: boolean;
  hasFog?: boolean;
  hasWater?: boolean;
}

// Water.js: surface elevation and the thickness of the white line where things cross it.
export const water = {
  surfaceElevation: -0.3,
  depthElevation: -1.5,
  surfaceElevationUniform: uniform(-0.3),
  surfaceThicknessUniform: uniform(0.013),
};

export class MeshDefaultMaterial extends THREE.MeshLambertNodeMaterial {
  constructor(parameters: DefaultMaterialParameters = {}) {
    super();
    this.depthWrite = parameters.depthWrite ?? true;
    this.side = parameters.side ?? THREE.FrontSide;
    this.transparent = parameters.transparent ?? false;
    this.shadowSide = THREE.FrontSide;
    const hasCoreShadows = parameters.hasCoreShadows ?? true;
    const hasDropShadows = parameters.hasDropShadows ?? true;
    const hasLightBounce = parameters.hasLightBounce ?? true;
    const hasFog = parameters.hasFog ?? true;
    const hasWater = parameters.hasWater ?? true;
    const colorNode: N = parameters.colorNode ?? color(0xffffff);
    const normalNode: N = parameters.normalNode ?? normalWorld;
    const alphaNode: N = parameters.alphaNode ?? float(1);
    const shadowNode: N = parameters.shadowNode ?? float(0);
    this.alphaTest = parameters.alphaTest ?? 0.1;
    this.normalNode = normalNode;

    // Shadow catcher: catch the shadow as a float and remove it from the initial pipeline.
    const catchedShadow = float(1).toVar();
    if (hasDropShadows) {
      (this as any).receivedShadowNode = Fn(([shadow]: [N]) => {
        catchedShadow.mulAssign(shadow.r);
        return float(1);
      });
    }

    const L = F.lighting;
    this.outputNode = Fn(() => {
      const baseColor = colorNode.toVar();
      const outputColor = colorNode.toVar();

      const reorientedNormal = normalNode.toVar();
      if (this.side === THREE.DoubleSide || this.side === THREE.BackSide) {
        If(frontFacing.not(), () => {
          reorientedNormal.mulAssign(-1);
        });
      }

      // Light bounce
      if (hasLightBounce) {
        const bounceOrientation = reorientedNormal.dot(vec3(0, -1, 0)).smoothstep(L.lightBounceEdgeLow, L.lightBounceEdgeHigh);
        const bounceDistance = L.lightBounceDistance.sub(max(0, positionWorld.y)).div(L.lightBounceDistance).max(0).pow(2);
        const terrainData = F.terrain.terrainNode(positionWorld.xz);
        const bounceColor = F.terrain.colorNode(terrainData);
        outputColor.assign(mix(outputColor, bounceColor, bounceOrientation.mul(bounceDistance).mul(L.lightBounceMultiplier)));
      }

      // Water: white line where the surface cuts through
      if (hasWater) {
        const nearWaterSurface = positionWorld.y.sub(water.surfaceElevationUniform).abs().greaterThan(water.surfaceThicknessUniform);
        outputColor.assign(nearWaterSurface.select(outputColor, color('#ffffff')));
        baseColor.assign(nearWaterSurface.select(baseColor, color('#ffffff')));
      }

      // Light
      outputColor.mulAssign(L.colorUniform.mul(L.intensityUniform));

      // Core shadow
      let coreShadowMix: N = float(0);
      if (hasCoreShadows) coreShadowMix = reorientedNormal.dot(L.directionUniform).smoothstep(L.coreShadowEdgeHigh, L.coreShadowEdgeLow);

      // Cast shadow
      let dropShadowMix: N = float(0);
      if (hasDropShadows) dropShadowMix = catchedShadow.oneMinus();

      // Combined shadows
      if (hasCoreShadows || hasDropShadows) {
        const combinedShadowMix = max(coreShadowMix, dropShadowMix, shadowNode).clamp(0, 1);
        const shadowColor = baseColor.rgb.mul(L.shadowColor).rgb;
        outputColor.assign(mix(outputColor, shadowColor, combinedShadowMix));
      }

      // Lantern light pools (night only)
      const pool = float(0).toVar();
      for (let i = 0; i < LANTERN_MAX; i++) {
        const l = lanternLights.element(i);
        pool.addAssign(smoothstep(lanternRadius, 0, positionWorld.distance(l.xyz)).pow(2).mul(l.w));
      }
      outputColor.addAssign(baseColor.rgb.mul(lanternColor).mul(pool.min(1.5)).mul(lanternNight).mul(lanternStrength));

      // Fog
      if (hasFog) outputColor.assign(F.fog.strength.mix(outputColor, F.fog.color));

      // Alpha test discard
      alphaNode.lessThan(this.alphaTest).discard();

      return vec4(outputColor, alphaNode);
    })();
  }
}

const cache = new Map<string, THREE.Material>();

// The palette material every model of his uses: the colour comes from a 128x4 palette texture through the UVs.
export function paletteMaterial(): THREE.Material {
  if (!cache.has('palette')) cache.set('palette', new MeshDefaultMaterial({ colorNode: texture(F.resources.paletteTexture).rgb }));
  return cache.get('palette')!;
}

// Game/Materials.js createEmissiveGradient
export function emissiveGradient(name: string, a: string, b: string, intensity: number, normalize = true): THREE.Material {
  if (cache.has(name)) return cache.get(name)!;
  const colorA = uniform(color(a));
  const colorB = uniform(color(b));
  const material = new THREE.MeshBasicNodeMaterial({ transparent: true });
  let mixed: N = mix(colorA, colorB, uv().sub(0.5).length().mul(2));
  if (normalize) mixed = mixed.div(luminance(mixed));
  material.colorNode = mixed.mul(intensity);
  material.fog = false;
  cache.set(name, material);
  return material;
}

// Swap the materials of a loaded model for his shared ones, by material name (Game/Materials.js updateObject).
export function updateObject(object: THREE.Object3D): void {
  object.traverse((child: any) => {
    if (!child.isMesh) return;
    const name = child.material?.name;
    if (name === 'palette') child.material = paletteMaterial();
    else if (name === 'emissiveOrangeRadialGradient') child.material = emissiveGradient(name, '#ff8641', '#ff3e00', 1.7);
    else if (name === 'emissivePurpleRadialGradient') child.material = emissiveGradient(name, '#454bbc', '#ff2eb4', 1.7);
    else if (name === 'emissiveBlueRadialGradient') child.material = emissiveGradient(name, '#91f0ff', '#128fff', 1.7);
    else if (name === 'emissiveGreenRadialGradient') child.material = emissiveGradient(name, '#f8ffa6', '#74ff00', 1.5);
    else if (name === 'emissiveWhiteRadialGradient') child.material = emissiveGradient(name, '#ffffff', '#666666', 2.7, false);
  });
}
