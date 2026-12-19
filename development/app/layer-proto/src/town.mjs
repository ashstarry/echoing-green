// The painted town: one quad fixed in world space at the bake camera pose. It decodes and sums the light layers,
// applies the baked view transform, and writes gl_FragDepth from depth.png in the CURRENT camera's clip depth, so
// everything drawn afterwards is depth-tested against the painting.
import * as THREE from 'three';
import { LUT_GLSL } from './lut.mjs';

export const QUAD_DISTANCE = 30; // where the quad sits along the bake view axis (any value inside the clip range)

export function makeTown(bake, meta, tex) {
  const groups = meta.groups;
  const n = groups.length;
  const samplerDecl = groups.map((g, i) => `uniform sampler2D uL${i};`).join('\n');
  const sumCode = groups.map((g, i) => `  { vec3 e = max(texture2D(uL${i}, vUv).rgb + dq, 0.0); c += e * e * (uS[${i}] * uW[${i}]); }`).join('\n');
  const uniforms = {
    uS: { value: groups.map(g => meta.layers[g].scale) },
    uW: { value: groups.map(() => 1) },
    uLut: { value: tex.lut },
    uDepth: { value: tex.depth },
    uZmin: { value: meta.depth.zmin }, uZmax: { value: meta.depth.zmax },
    uD0: { value: QUAD_DISTANCE },
    uFwd: { value: bake.forward.clone() },
    uProj: { value: null }, // set to the live camera.projectionMatrix
    uMode: { value: 0 },
    uDither: { value: 1 },
  };
  groups.forEach((g, i) => { uniforms['uL' + i] = { value: tex.layers[g] }; });
  const material = new THREE.ShaderMaterial({
    name: 'town',
    uniforms,
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec3 vWorld;
      ${samplerDecl}
      uniform float uS[${n}];
      uniform float uW[${n}];
      uniform sampler2D uDepth;
      uniform float uZmin, uZmax, uD0;
      uniform vec3 uFwd;
      uniform mat4 uProj;
      uniform int uMode;
      uniform float uDither;
      ${LUT_GLSL}
      // interleaved gradient noise: spreads the 8-bit square-root steps of the layers so dark gradients do not band
      float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      void main() {
        vec3 c = vec3(0.0);
        vec3 dq = vec3((ign(gl_FragCoord.xy) - 0.5) / 255.0 * uDither);
${sumCode}
        vec3 dt = texture2D(uDepth, vUv).rgb;
        float n = (floor(dt.r * 255.0 + 0.5) * 256.0 + floor(dt.g * 255.0 + 0.5)) / 65535.0;
        float fd = 1.0;
        float dist = uZmin + n * (uZmax - uZmin);
        if (n < 1.0) {
          vec3 w = vWorld + uFwd * (dist - uD0);
          vec4 clip = uProj * viewMatrix * vec4(w, 1.0);
          fd = clamp(clip.z / clip.w * 0.5 + 0.5, 0.0, 1.0);
        }
        gl_FragDepth = fd;
        vec3 col = lutSample(c);
        if (uMode == 1) col = vec3(fract(dist));              // debug: depth bands of 1 world unit
        gl_FragColor = vec4(col, 1.0);
      }`,
    depthTest: true, depthWrite: true,
  });
  const geo = new THREE.PlaneGeometry(bake.ow, bake.oh);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(bake.position).addScaledVector(bake.forward, QUAD_DISTANCE);
  mesh.quaternion.copy(bake.quaternion);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;
  mesh.name = 'town';

  // Reference overlay (beauty_static.png), same placement, drawn last without depth.
  const refMat = new THREE.ShaderMaterial({
    name: 'reference',
    uniforms: { uRef: { value: null }, uOpacity: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vUv; uniform sampler2D uRef; uniform float uOpacity; void main(){ gl_FragColor = vec4(texture2D(uRef, vUv).rgb, uOpacity); }',
    transparent: true, depthTest: false, depthWrite: false,
  });
  const ref = new THREE.Mesh(geo, refMat);
  ref.position.copy(mesh.position); ref.quaternion.copy(mesh.quaternion);
  ref.frustumCulled = false; ref.renderOrder = 1000; ref.visible = false; ref.name = 'reference';

  return {
    mesh, ref, material, uniforms,
    setWeights(w) { groups.forEach((g, i) => { uniforms.uW.value[i] = w[g]; }); },
  };
}
