// Small CPU copies of every light layer (160 x 90, decoded to linear, box-averaged 16 x 16 on the GPU) plus a
// matching grid of mean surface distance. Movers read their light from these at their foot position, using the
// same weights as the town, so they follow the sliders.
import * as THREE from 'three';

export const GW = 160, GH = 90;

export function buildLightGrid(renderer, bake, meta, tex) {
  const bw = meta.resolution[0] / GW, bh = meta.resolution[1] / GH; // 16 x 16 texels per cell
  const rt = new THREE.WebGLRenderTarget(GW, GH, { type: THREE.FloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTex: { value: null }, uScale: { value: 1 }, uMode: { value: 0 }, uZmin: { value: meta.depth.zmin }, uZmax: { value: meta.depth.zmax } },
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uTex; uniform float uScale; uniform int uMode; uniform float uZmin, uZmax;
      void main() {
        ivec2 cell = ivec2(gl_FragCoord.xy);
        vec3 acc = vec3(0.0); float cnt = 0.0;
        for (int y = 0; y < ${bh}; y++) for (int x = 0; x < ${bw}; x++) {
          vec3 t = texelFetch(uTex, cell * ivec2(${bw}, ${bh}) + ivec2(x, y), 0).rgb;
          if (uMode == 0) { acc += t * t * uScale; cnt += 1.0; }
          else {
            float n = (floor(t.r * 255.0 + 0.5) * 256.0 + floor(t.g * 255.0 + 0.5)) / 65535.0;
            if (n < 1.0) { acc.x += uZmin + n * (uZmax - uZmin); cnt += 1.0; }
          }
        }
        gl_FragColor = vec4(acc / max(cnt, 1.0), cnt / ${bw * bh}.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  const scene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false; scene.add(quad);
  const cam = new THREE.OrthographicCamera();
  const read = () => { const a = new Float32Array(GW * GH * 4); renderer.readRenderTargetPixels(rt, 0, 0, GW, GH, a); return a; };
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(rt);
  const layers = {};
  for (const g of meta.groups) {
    mat.uniforms.uTex.value = tex.layers[g]; mat.uniforms.uScale.value = meta.layers[g].scale; mat.uniforms.uMode.value = 0;
    renderer.render(scene, cam); layers[g] = read();
  }
  mat.uniforms.uTex.value = tex.depth; mat.uniforms.uMode.value = 1;
  renderer.render(scene, cam); const depth = read();
  renderer.setRenderTarget(prev);
  rt.dispose(); mat.dispose(); quad.geometry.dispose();

  // Energy-weighted horizontal centre of each layer (0 = left edge, 1 = right edge): used to order districts west -> east.
  const centroid = {};
  for (const g of meta.groups) {
    let sx = 0, s = 0; const a = layers[g];
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const i = (y * GW + x) * 4; const l = a[i] * 0.2126 + a[i + 1] * 0.7152 + a[i + 2] * 0.0722; sx += l * (x + 0.5) / GW; s += l; }
    centroid[g] = s > 0 ? sx / s : 0.5;
  }

  const combined = new Float32Array(GW * GH * 3);
  let key = '';
  function combine(weights) {
    const k = meta.groups.map(g => weights[g].toFixed(4)).join(',');
    if (k === key) return; key = k;
    combined.fill(0);
    for (const g of meta.groups) { const w = weights[g]; if (!w) continue; const a = layers[g]; for (let i = 0, j = 0; j < combined.length; i += 4, j += 3) { combined[j] += a[i] * w; combined[j + 1] += a[i + 1] * w; combined[j + 2] += a[i + 2] * w; } }
  }
  const pr = {};
  // Light at a world position: depth-aware tent filter over the nearest cells, so a foot hidden behind a roof does
  // not pick up the roof's light. Returns linear RGB (radiance of the painted surface there).
  // If the foot is hidden (e.g. behind a roof), widen the search (2, 4, 8 cells) until cells at a matching depth are
  // found; cells in FRONT of the foot (occluders) are penalised much more than cells behind it (ground further back).
  function sample(p, out) {
    bake.project(p, pr);
    const gx = pr.u * GW - 0.5, gy = pr.v * GH - 0.5;
    let r2 = 0, g2 = 0, b2 = 0, w2 = 0;
    for (const R of [2, 4, 8]) {
      const x0 = Math.floor(gx), y0 = Math.floor(gy);
      let r = 0, g = 0, b = 0, wsum = 0, best = 0;
      for (let iy = y0 - R + 1; iy <= y0 + R; iy++) for (let ix = x0 - R + 1; ix <= x0 + R; ix++) {
        if (ix < 0 || iy < 0 || ix >= GW || iy >= GH) continue;
        const tw = Math.max(0, 1 - Math.abs(ix - gx) / R) * Math.max(0, 1 - Math.abs(iy - gy) / R);
        if (tw <= 0) continue;
        const c = iy * GW + ix, d = depth[c * 4], cov = depth[c * 4 + 3];
        const diff = d - pr.depth;
        const dd = cov > 0 ? (diff < 0 ? diff / 0.5 : diff / 1.0) : 10;
        const dw = Math.exp(-dd * dd), w = tw * dw;
        r += combined[c * 3] * w; g += combined[c * 3 + 1] * w; b += combined[c * 3 + 2] * w; wsum += w;
        best = Math.max(best, dw);
        if (R === 2) { r2 += combined[c * 3] * tw; g2 += combined[c * 3 + 1] * tw; b2 += combined[c * 3 + 2] * tw; w2 += tw; }
      }
      if (best > 0.3 && wsum > 1e-4) return out.set(r / wsum, g / wsum, b / wsum);
    }
    return w2 > 0 ? out.set(r2 / w2, g2 / w2, b2 / w2) : out.set(0, 0, 0);
  }
  // Wide, depth-agnostic tent average (R cells, ~1.5 world units at R = 8): the general light level of the area.
  function sampleWide(p, out, R = 8) {
    bake.project(p, pr);
    const gx = pr.u * GW - 0.5, gy = pr.v * GH - 0.5, x0 = Math.floor(gx), y0 = Math.floor(gy);
    let r = 0, g = 0, b = 0, w = 0;
    for (let iy = y0 - R + 1; iy <= y0 + R; iy++) for (let ix = x0 - R + 1; ix <= x0 + R; ix++) {
      if (ix < 0 || iy < 0 || ix >= GW || iy >= GH) continue;
      const tw = Math.max(0, 1 - Math.abs(ix - gx) / R) * Math.max(0, 1 - Math.abs(iy - gy) / R), c = iy * GW + ix;
      r += combined[c * 3] * tw; g += combined[c * 3 + 1] * tw; b += combined[c * 3 + 2] * tw; w += tw;
    }
    return w > 0 ? out.set(r / w, g / w, b / w) : out.set(0, 0, 0);
  }
  return { layers, depth, centroid, combine, sample, sampleWide, bytes: (meta.groups.length + 1) * GW * GH * 4 * 4 };
}
