// Ported from Bruno Simon's folio-2025 (MIT), World/PoleLights.js: the glass of his pole lights shows only at night
// (his 'night' interval of the day cycle), and five fireflies per light fade in over 5 s around it.
import * as THREE from 'three/webgpu';
import { color, hash, instancedArray, instanceIndex, luminance, mix, sin, uniform, uv, vec3 } from 'three/tsl';
import { F } from './core';

type N = any;

export const POLE_RADIUS = 0.2; // his collider: cuboid 0.2 x 1.7 x 0.2 (half sizes)
const COUNT_PER_LIGHT = 5;
const FADE = 5; // s, his gsap duration

export class PoleLights {
  private glass: THREE.Object3D[] = [];
  private scale: N = uniform(0);
  private time: N = uniform(0);
  private night = false;

  constructor(lights: THREE.Object3D[]) {
    for (const l of lights) l.traverse((c) => c.name.startsWith('glass') && this.glass.push(c));

    // Fireflies
    const count = lights.length * COUNT_PER_LIGHT;
    const positions = new Float32Array(count * 3);
    let i = 0;
    for (const l of lights) {
      for (let j = 0; j < COUNT_PER_LIGHT; j++) {
        const angle = Math.random() * Math.PI * 2;
        // his reference position is the centre of the 3.56 m pole (1.7 m up), +1 m
        positions[i * 3] = l.position.x + Math.cos(angle);
        positions[i * 3 + 1] = 1.7 + 1;
        positions[i * 3 + 2] = l.position.z + Math.sin(angle);
        i++;
      }
    }
    const positionAttribute: N = instancedArray(positions, 'vec3').toAttribute();
    const material = new THREE.SpriteNodeMaterial({ transparent: true });
    // his emissiveOrangeRadialGradient (Materials.js): #ff8641 -> #ff3e00, normalized, x1.7
    const mixed: N = mix(uniform(color('#ff8641')), uniform(color('#ff3e00')), uv().sub(0.5).length().mul(2));
    material.colorNode = mixed.div(luminance(mixed)).mul(1.7);
    material.fog = false;
    const baseTime = this.time.add(hash(instanceIndex).mul(999));
    const flyOffset = vec3(sin(baseTime.mul(0.4)).mul(0.5), sin(baseTime).mul(0.2), sin(baseTime.mul(0.3)).mul(0.5));
    material.positionNode = positionAttribute.add(flyOffset);
    material.scaleNode = this.scale;
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.015, 8), material);
    (mesh as N).count = count;
    mesh.frustumCulled = false;
    F.scene.add(mesh);
    this.apply(F.day.isNight(), true);
  }

  private apply(night: boolean, instant = false): void {
    this.night = night;
    for (const g of this.glass) g.visible = night;
    if (instant) this.scale.value = night ? 1 : 0;
  }

  update(dt: number): void {
    this.time.value += dt;
    const night = F.day.isNight();
    if (night !== this.night) this.apply(night);
    const target = this.night ? 1 : 0;
    const v = this.scale.value as number;
    this.scale.value = target > v ? Math.min(target, v + dt / FADE) : Math.max(target, v - dt / FADE);
  }
}
