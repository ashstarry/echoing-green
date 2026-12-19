// Moving things: every top-level node of dynamic.glb is one unit. Shaded with albedo x (light read from the layers at
// the unit's foot) x a gentle form term, then the same baked view transform as the town. Contact shadows are soft
// ellipses on the ground, depth-tested against the painting.
import * as THREE from 'three';
import { LUT_GLSL } from './lut.mjs';

const AIRBORNE = /cloud|bird|kite/i;
// Key direction (view space): from the upper left front.
const KEY = new THREE.Vector3(-0.45, 0.7, 0.55).normalize();
const Q = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
// Figure lighting, tuned by eye against painted paper of similar colour (overridable with ?gain=&desat=&form=base,amp).
export const LIGHT_GAIN = +(Q.get('gain') ?? 1.0); // painted-surface radiance -> light on a figure
// The layers are radiance (light x surface colour), so a figure on the orange deck or blue water inherits that colour.
// Keep the luminance and only part of the chroma: light' = lum + (light - lum) * (1 - LIGHT_DESAT).
export const LIGHT_DESAT = +(Q.get('desat') ?? 0.6);
// Dark or strongly coloured ground (water, stained wood) under-reports the light falling there, because the layers hold
// light x surface colour. Brightness is taken half from luminance, half from the brightest channel (a coloured surface
// is usually bright in its own hue), then compressed around the plaza level: b' = REF * (b / REF)^LIGHT_LIFT.
export const LIGHT_LIFT = +(Q.get('lift') ?? 0.75);
export const LIGHT_REF = 0.7;
export const FORM = (Q.get('form') ?? '0.65,0.45').split(',').map(Number);

const VERT = /* glsl */`
  varying vec3 vN; varying vec2 vUv; varying vec4 vCol;
  void main() {
    vUv = uv;
    vN = normalMatrix * normal;
  #if defined(USE_COLOR_ALPHA)
    vCol = color;
  #elif defined(USE_COLOR)
    vCol = vec4(color, 1.0);
  #else
    vCol = vec4(1.0);
  #endif
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const FRAG = /* glsl */`
  varying vec3 vN; varying vec2 vUv; varying vec4 vCol;
  uniform vec3 uColor; uniform float uOpacity; uniform vec3 uEmissive; uniform float uGlow;
  uniform vec3 uLight; uniform vec3 uKey; uniform float uAlphaTest; uniform vec2 uForm;
#ifdef HAS_MAP
  uniform sampler2D uMap;
#endif
  ${LUT_GLSL}
  void main() {
    vec4 base = vec4(uColor, uOpacity) * vCol;
  #ifdef HAS_MAP
    base *= texture2D(uMap, vUv);
  #endif
    if (base.a < uAlphaTest) discard;
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    float form = uForm.x + uForm.y * max(0.0, dot(n, uKey));
    vec3 c = base.rgb * uLight * form + uEmissive * uGlow;
    gl_FragColor = vec4(lutSample(c), base.a);
  }`;

export function makeMovers(gltf, bake, shared) {
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  const units = [];
  const matCache = new Map();
  const box = new THREE.Box3(), size = new THREE.Vector3(), center = new THREE.Vector3();
  const shadowGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const shadowMat = new THREE.ShaderMaterial({
    name: 'contact-shadow',
    uniforms: { uStrength: { value: 0.5 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vP; uniform float uStrength; void main(){ float r = length(vP); float a = uStrength * (1.0 - smoothstep(0.15, 1.0, r)); gl_FragColor = vec4(0.0, 0.0, 0.0, a); }',
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    depthTest: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const nodes = [...root.children];
  for (const node of nodes) {
    const unit = {
      name: node.name, node, kind: node.userData?.entity_kind || '', airborne: AIRBORNE.test(node.name),
      basePos: node.position.clone(), light: { value: new THREE.Vector3(0.1, 0.1, 0.1) }, target: new THREE.Vector3(),
      footOffset: new THREE.Vector3(), foot: new THREE.Vector3(), primed: false, shadow: null, path: null, size: new THREE.Vector3(),
    };
    box.setFromObject(node); box.getSize(size); box.getCenter(center);
    unit.size.copy(size);
    unit.footOffset.set(center.x - node.position.x, (unit.airborne ? center.y : box.min.y) - node.position.y, center.z - node.position.z);
    node.traverse(o => {
      if (!o.isMesh) return;
      o.frustumCulled = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const out = mats.map(m => {
        const hasColor = !!o.geometry.attributes.color;
        const ck = m.uuid + '|' + unit.name + '|' + hasColor;
        if (matCache.has(ck)) return matCache.get(ck);
        const nm = new THREE.ShaderMaterial({
          name: 'mover:' + m.name,
          uniforms: {
            uColor: { value: (m.color || new THREE.Color(1, 1, 1)).clone() },
            uOpacity: { value: m.opacity ?? 1 },
            uEmissive: { value: (m.emissive ? m.emissive.clone().multiplyScalar(m.emissiveIntensity ?? 1) : new THREE.Color(0, 0, 0)) },
            uGlow: shared.glow,
            uLight: unit.light,
            uKey: { value: KEY },
            uForm: { value: new THREE.Vector2(FORM[0], FORM[1]) },
            uAlphaTest: { value: m.alphaTest || 0 },
            uMap: { value: m.map || null },
            uLut: shared.lut,
          },
          defines: m.map ? { HAS_MAP: '' } : {},
          vertexShader: VERT, fragmentShader: FRAG,
          vertexColors: hasColor,
          side: m.side, transparent: m.transparent, depthWrite: m.depthWrite, depthTest: true,
        });
        matCache.set(ck, nm);
        return nm;
      });
      o.material = Array.isArray(o.material) ? out : out[0];
    });
    if (!unit.airborne) {
      const s = new THREE.Mesh(shadowGeo, shadowMat);
      const rx = Math.max(0.16, size.x * 0.62), rz = Math.max(0.16, size.z * 0.62);
      s.scale.set(rx, 1, rz);
      s.renderOrder = -50; s.name = 'shadow:' + unit.name;
      unit.shadow = s;
    }
    units.push(unit);
  }
  const shadowGroup = new THREE.Group(); shadowGroup.name = 'shadows';
  for (const u of units) if (u.shadow) shadowGroup.add(u.shadow);
  return { root, units, shadowGroup, shadowMat, materialCount: matCache.size };
}

// Place a unit: base position + offset; updates foot point and shadow.
export function placeUnit(u, offset, bob = 0) {
  u.node.position.copy(u.basePos).add(offset);
  u.node.position.y += bob;
  u.foot.copy(u.node.position).add(u.footOffset); u.foot.y -= bob;
  if (u.shadow) { u.shadow.position.copy(u.foot); u.shadow.position.y += 0.02; }
}
