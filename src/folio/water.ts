// Ported from Bruno Simon's folio-2025 (MIT), World/WaterSurface.js: one large plane at the water elevation that follows
// the view. Where it is not covered by the floor (the pond's hollow) it shows the blurred scene behind it, plus white
// details: ripples running over the depth slope and the shore line. His ice and rain splashes come with his weather,
// which this game does not have; his ripples are on above 0 °C, so always here.
import * as THREE from 'three/webgpu';
import { Fn, color, float, max, screenUV, select, texture, uniform, vec3, vec4, viewportSharedTexture, positionWorld } from 'three/tsl';
import { hashBlur } from 'three/addons/tsl/display/hashBlur.js';
import { F } from './core';
import { MeshDefaultMaterial, water } from './material';

type N = any;

export class WaterSurface {
  mesh: THREE.Mesh;

  constructor() {
    const geometry = new THREE.PlaneGeometry(1, 1, 1, 1);
    geometry.rotateX(-Math.PI * 0.5);

    // Ripples
    const ripplesRatio = uniform(1);
    const ripplesSlopeFrequency = uniform(10);
    const ripplesNoiseFrequency = uniform(0.1);
    const ripplesNoiseOffset = uniform(0.345);
    const ripplesNode = Fn(([terrainData]: [N]) => {
      const baseRipple = terrainData.b.add(F.wind.localTime.mul(0.5)).mul(ripplesSlopeFrequency);
      const rippleIndex = baseRipple.floor();
      const ripplesNoise = texture(F.noises.perlin, positionWorld.xz.add(rippleIndex.div(ripplesNoiseOffset)).mul(ripplesNoiseFrequency)).r;
      const ripples = terrainData.b
        .add(F.wind.localTime.mul(0.5))
        .mul(ripplesSlopeFrequency)
        .mod(1)
        .sub(terrainData.b.remap(0, 1, -0.3, 1).oneMinus())
        .add(ripplesNoise);
      ripples.assign(ripplesRatio.remap(0, 1, -1, -0.4).step(ripples));
      return ripples;
    });

    // Shore
    const shoreEdge = uniform(0.17);
    const shoreNode = Fn(([terrainData]: [N]) => shoreEdge.step(terrainData.b));

    const detailsMask = (): N =>
      Fn(() => {
        const terrainData = F.terrain.terrainNode(positionWorld.xz);
        const value = float(0).toVar();
        value.assign(max(value, ripplesNode(terrainData)));
        value.assign(max(value, shoreNode(terrainData)));
        return value;
      })();

    const material = new MeshDefaultMaterial({
      depthWrite: false,
      colorNode: color(0xffffff),
      alphaNode: detailsMask(),
      alphaTest: 0,
      hasCoreShadows: false,
      hasDropShadows: true,
      hasLightBounce: false,
      hasFog: true,
      hasWater: false,
      transparent: true,
    });
    // his quality level 0: the hollow shows the scene behind, blurred
    const baseOutput = material.outputNode as N;
    material.outputNode = Fn(() => {
      const blurOutput = vec3(hashBlur(viewportSharedTexture(screenUV), 0.01, { repeats: 25, premultipliedAlpha: true }));
      const surfaceAlpha = baseOutput.a;
      return select(surfaceAlpha.lessThan(0.5), vec4(blurOutput, 1), vec4(baseOutput.rgb, 1));
    })();
    (material as N).maskShadowNode = detailsMask().greaterThan(0.5);

    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.scale.setScalar(F.view.optimalArea.radius * 2);
    this.mesh.position.y = water.surfaceElevation;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 1;
    F.scene.add(this.mesh);
    const children = F.scene.children; // first in the scene, as in his code
    children.splice(children.indexOf(this.mesh), 1);
    children.unshift(this.mesh);
  }

  update(): void {
    this.mesh.position.x = F.view.optimalArea.position.x;
    this.mesh.position.z = F.view.optimalArea.position.z;
    this.mesh.scale.setScalar(F.view.optimalArea.radius * 2);
  }
}
