import * as THREE from 'three/webgpu';
import {
  Fn, color, float, max, mix, normalWorld, positionWorld, rangeFogFactor, uniform, vec2, vec3, vec4, viewportUV,
} from 'three/tsl';

// The look, after Bruno Simon's folio-2025 (MIT, github.com/brunosimon/folio-2025: MeshDefaultMaterial, Lighting, Fog):
// - light: base colour times a warm light colour,
// - core shadow: faces turned from the sun fade (soft smoothstep) into a tinted shadow colour - never black,
// - drop shadows: the shadow map is caught as a factor and mixed into the same tinted shadow colour,
// - light bounce: faces looking down near the ground take on the ground colour,
// - fog: range fog into a radial screen gradient that is also the sky.
// Own implementation for One More Stone; values are TESTWERT, judged on screenshots.

export const LOOK = {
  lightDirection: uniform(new THREE.Vector3(-0.55, 0.7, 0.45).normalize()), // sun behind the start position
  lightColor: uniform(color('#ffe9d6')),
  lightIntensity: uniform(1.05),
  shadowColor: uniform(color('#8f78ff')),
  shadowStrength: uniform(0.7), // how far a shadowed face moves towards the shadow colour
  coreEdgeLow: uniform(-0.25),
  coreEdgeHigh: uniform(1.0),
  bounceColor: uniform(color('#86c34a')), // = ground
  bounceDistance: uniform(1.5),
  fogColorA: uniform(color('#9feaff')),
  fogColorB: uniform(color('#b7a4ff')),
  fogNear: uniform(40),
  fogFar: uniform(200),
};

// Sky and fog share one colour: a radial gradient over the screen.
export const fogColor = mix(LOOK.fogColorA, LOOK.fogColorB, vec2(viewportUV.x, viewportUV.y.oneMinus()).sub(vec2(0.5, 0.15)).length().smoothstep(0.1, 1.1));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyNode = any;

export interface LookOptions {
  color: THREE.ColorRepresentation | AnyNode;
  coreShadow?: boolean;
  dropShadow?: boolean;
  bounce?: boolean;
  fog?: boolean;
  side?: THREE.Side;
  normal?: AnyNode;
  alpha?: AnyNode;
  alphaTest?: number;
  extraShadow?: AnyNode;
}

export function makeLook(o: LookOptions): THREE.MeshLambertNodeMaterial {
  const m = new THREE.MeshLambertNodeMaterial();
  m.side = o.side ?? THREE.FrontSide;
  const base: AnyNode = typeof o.color === 'object' && o.color !== null && 'isNode' in o.color ? o.color : color(o.color as string);
  const normal = o.normal ?? normalWorld;
  const caught = float(1).toVar();
  if (o.dropShadow ?? true) {
    // Catch the shadow map result as a factor instead of letting it darken the light.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (m as any).receivedShadowNode = Fn(([shadow]: [any]) => {
      caught.mulAssign(shadow.r);
      return float(1);
    });
  }
  m.outputNode = Fn(() => {
    const out = vec3(base).toVar();
    if (o.bounce ?? true) {
      const facingDown = normal.dot(vec3(0, -1, 0)).smoothstep(-1, 1);
      const nearGround = LOOK.bounceDistance.sub(max(0, positionWorld.y)).div(LOOK.bounceDistance).max(0).pow(2);
      out.assign(mix(out, LOOK.bounceColor, facingDown.mul(nearGround).mul(0.6)));
    }
    out.mulAssign(LOOK.lightColor.mul(LOOK.lightIntensity));
    const core = (o.coreShadow ?? true) ? normal.dot(LOOK.lightDirection).smoothstep(LOOK.coreEdgeHigh, LOOK.coreEdgeLow) : float(0);
    const drop = (o.dropShadow ?? true) ? caught.oneMinus() : float(0);
    const shadow = max(core, drop, o.extraShadow ?? float(0)).clamp(0, 1).mul(LOOK.shadowStrength);
    out.assign(mix(out, vec3(base).mul(LOOK.shadowColor), shadow));
    if (o.fog ?? true) {
      out.assign(mix(out, fogColor, rangeFogFactor(LOOK.fogNear, LOOK.fogFar)));
    }
    const alpha = o.alpha ?? float(1);
    alpha.lessThan(o.alphaTest ?? 0.1).discard();
    return vec4(out, alpha);
  })();
  return m;
}

// Glowing things (sparks): colour above 1 so the bloom picks them up.
export function makeGlow(hex: string, intensity: number): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial();
  m.colorNode = color(hex).mul(intensity);
  return m;
}
