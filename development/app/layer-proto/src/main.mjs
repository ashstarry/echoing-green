// Koyoi layer prototype: painted (ray-traced) town + live movers.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeBake } from './bake.mjs';
import { makeTown } from './town.mjs';
import { buildLightGrid } from './lightgrid.mjs';
import { makeMovers, placeUnit, LIGHT_GAIN, LIGHT_DESAT, LIGHT_LIFT, LIGHT_REF } from './movers.mjs';
import { WALKERS, TRAM } from './paths.mjs';

const ASSETS = new URL('../assets/', import.meta.url);
const errors = [];
window.addEventListener('error', e => errors.push(String(e.message || e)));
window.addEventListener('unhandledrejection', e => errors.push('unhandled: ' + String(e.reason)));
const origErr = console.error.bind(console);
console.error = (...a) => { errors.push(a.map(String).join(' ')); origErr(...a); };

const meta = await (await fetch(new URL('layers.json', ASSETS))).json();
const bake = makeBake(meta);

// ---------- renderer ----------
const view = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // our shaders already output display values (LUT)
renderer.toneMapping = THREE.NoToneMapping;
renderer.setClearColor(0x1d1b22, 1);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
view.appendChild(renderer.domElement);
const gl = renderer.getContext();
const dbg = gl.getExtension('WEBGL_debug_renderer_info');
const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);

// ---------- textures ----------
const loader = new THREE.TextureLoader();
const texInfo = [];
function loadTex(file, { nearest = false, mips = true, colorSpace = THREE.NoColorSpace } = {}) {
  return loader.loadAsync(new URL(file, ASSETS).href).then(t => {
    t.colorSpace = colorSpace; // NoColorSpace: raw bytes, and three disables the browser's colour conversion on upload
    t.flipY = true;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.magFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter;
    t.minFilter = nearest ? THREE.NearestFilter : (mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter);
    t.generateMipmaps = !nearest && mips;
    t.anisotropy = 1;
    texInfo.push({ file, w: t.image.width, h: t.image.height, mips: t.generateMipmaps });
    return t;
  });
}
const tex = { layers: {} };
await Promise.all([
  ...meta.groups.map(g => loadTex(meta.layers[g].file).then(t => { tex.layers[g] = t; })),
  loadTex(meta.depth.file, { nearest: true }).then(t => { tex.depth = t; }),
  loadTex('lut.png', { mips: false }).then(t => { tex.lut = t; }),
]);

// ---------- scene ----------
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, bake.near, bake.far);
camera.position.copy(bake.position); camera.quaternion.copy(bake.quaternion); camera.updateMatrixWorld(true);
const town = makeTown(bake, meta, tex);
town.uniforms.uProj.value = camera.projectionMatrix;
if (new URLSearchParams(location.search).has('nodither')) town.uniforms.uDither.value = 0;
scene.add(town.mesh, town.ref);

const grid = buildLightGrid(renderer, bake, meta, tex);
const districts = ['tree', 'tea', 'west', 'station', 'garden', 'hill'].filter(g => meta.groups.includes(g))
  .sort((a, b) => grid.centroid[a] - grid.centroid[b]);

const shared = { glow: { value: 1 }, lut: { value: tex.lut } };
const gltf = await new GLTFLoader().loadAsync(new URL('dynamic.glb', ASSETS).href);
const glbTex = new Map();
gltf.scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) for (const k of ['map', 'emissiveMap', 'normalMap']) if (m[k] && !glbTex.has(m[k].uuid)) glbTex.set(m[k].uuid, { file: 'dynamic.glb:' + (m[k].name || k) + (k === 'map' ? '' : ' (' + k + ', unused by mover shader)'), w: m[k].image?.width, h: m[k].image?.height, mips: true }); });
texInfo.push(...glbTex.values());
const movers = makeMovers(gltf, bake, shared);
scene.add(movers.root, movers.shadowGroup);
const unitByName = Object.fromEntries(movers.units.map(u => [u.name, u]));

// walkers: straight back-and-forth paths given in Blender world coordinates (see paths.mjs)
const walkers = WALKERS.map(w => {
  const u = unitByName[w.unit];
  const a = bake.blenderToThree(w.from), b = bake.blenderToThree(w.to);
  return { ...w, u, a, b, len: a.distanceTo(b), phase: w.phase ?? 0 };
}).filter(w => w.u);
const tramUnits = TRAM.units.map(n => unitByName[n]).filter(Boolean);
const tramDir = tramUnits.length === 2 ? tramUnits[0].basePos.clone().sub(tramUnits[1].basePos).setY(0).normalize() : new THREE.Vector3(1, 0, 0);

// ---------- state ----------
const weights = Object.fromEntries(meta.groups.map(g => [g, 1]));
const state = { movers: true, shadows: true, walking: true, ref: 0, zoom: 1, cx: 0, cy: 0, simTime: 0, river: null, fixedTime: null };
const PRESETS = {
  'Dusk': () => Object.fromEntries(meta.groups.map(g => [g, 1])),
  'Deep night': () => ({ ...Object.fromEntries(meta.groups.map(g => [g, 1])), sky: 0.35 }),
  'Lights out': () => ({ ...Object.fromEntries(meta.groups.map(g => [g, 0.15])), sky: 1 }),
  'Tree only': () => ({ ...Object.fromEntries(meta.groups.map(g => [g, 0])), tree: 1 }),
};
const RIVER = { duration: 3, ramp: 1, base: 0.15 };
function riverWeights(t, sky) {
  const w = { sky, glow: RIVER.base + (1 - RIVER.base) * Math.min(1, Math.max(0, t / RIVER.duration)) };
  const step = (RIVER.duration - RIVER.ramp) / Math.max(1, districts.length - 1);
  districts.forEach((g, i) => { const s = i * step; const x = Math.min(1, Math.max(0, (t - s) / RIVER.ramp)); w[g] = RIVER.base + (1 - RIVER.base) * x * x * (3 - 2 * x); });
  for (const g of meta.groups) if (w[g] === undefined) w[g] = 1;
  return w;
}

// ---------- UI ----------
const slidersEl = document.getElementById('sliders');
const sliderEls = {};
for (const g of meta.groups) {
  const row = document.createElement('div'); row.className = 'row';
  row.innerHTML = `<span>${g}</span><input type="range" min="0" max="2" step="0.01" value="1"><output>1.00</output>`;
  const inp = row.querySelector('input'), out = row.querySelector('output');
  inp.addEventListener('input', () => { state.river = null; weights[g] = +inp.value; out.textContent = (+inp.value).toFixed(2); markPreset(null); });
  sliderEls[g] = { inp, out }; slidersEl.appendChild(row);
}
function syncSliders() { for (const g of meta.groups) { sliderEls[g].inp.value = weights[g]; sliderEls[g].out.textContent = weights[g].toFixed(2); } }
const presetsEl = document.getElementById('presets');
const presetButtons = {};
for (const name of [...Object.keys(PRESETS), 'Light river']) {
  const b = document.createElement('button'); b.textContent = name; presetsEl.appendChild(b); presetButtons[name] = b;
  b.addEventListener('click', () => applyPreset(name));
}
function markPreset(name) { for (const [n, b] of Object.entries(presetButtons)) b.classList.toggle('on', n === name); }
function applyPreset(name, riverTime = null) {
  if (name === 'Light river') { state.river = { start: performance.now() / 1000 - (riverTime || 0), sky: weights.sky > 0 ? weights.sky : 0.35, fixed: riverTime }; /* keeps the current sky */ }
  else { state.river = null; Object.assign(weights, PRESETS[name]()); syncSliders(); }
  markPreset(name);
}
markPreset('Dusk');
document.getElementById('collapse').addEventListener('click', e => { const p = document.getElementById('panel'); p.classList.toggle('collapsed'); e.target.textContent = p.classList.contains('collapsed') ? '+' : '–'; });
const tg = (id, key) => { const el = document.getElementById(id); el.addEventListener('change', () => { state[key] = el.checked; }); return el; };
const tgMovers = tg('tg-movers', 'movers'), tgShadows = tg('tg-shadows', 'shadows'), tgWalk = tg('tg-walk', 'walking');
let refTex = null;
async function setRef(v) {
  state.ref = v;
  for (const b of document.querySelectorAll('#ref button')) b.classList.toggle('on', +b.dataset.ref === v);
  if (v > 0 && !refTex) { refTex = await loadTex('beauty_static.png', { mips: true }); town.ref.material.uniforms.uRef.value = refTex; }
}
for (const b of document.querySelectorAll('#ref button')) b.addEventListener('click', () => setRef(+b.dataset.ref));
document.getElementById('reset').addEventListener('click', () => resetView());

// ---------- view: pan / zoom change only the orthographic frustum ----------
const canvas = renderer.domElement;
function frameSize() {
  const w = canvas.width, h = canvas.height, aspect = w / h, bakeAspect = bake.ow / bake.oh;
  const halfH = (aspect >= bakeAspect ? bake.oh / 2 : bake.ow / 2 / aspect) / state.zoom;
  return { halfW: halfH * aspect, halfH };
}
function updateFrustum() {
  const { halfW, halfH } = frameSize();
  camera.left = state.cx - halfW; camera.right = state.cx + halfW; camera.top = state.cy + halfH; camera.bottom = state.cy - halfH;
  camera.updateProjectionMatrix();
}
function resetView() { state.zoom = 1; state.cx = 0; state.cy = 0; updateFrustum(); }
function resize() {
  if (state.fixedSize) return;
  renderer.setSize(view.clientWidth, view.clientHeight, true); updateFrustum();
}
window.addEventListener('resize', resize); resize();
let drag = null;
canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('dragging'); });
canvas.addEventListener('pointermove', e => {
  if (!drag) return;
  const r = canvas.getBoundingClientRect(), { halfW, halfH } = frameSize();
  state.cx -= (e.clientX - drag.x) * 2 * halfW / r.width; state.cy += (e.clientY - drag.y) * 2 * halfH / r.height;
  drag = { x: e.clientX, y: e.clientY }; updateFrustum();
});
canvas.addEventListener('pointerup', () => { drag = null; canvas.classList.remove('dragging'); });
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  const r = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) / r.width - 0.5, my = 0.5 - (e.clientY - r.top) / r.height;
  const before = frameSize();
  const wx = state.cx + mx * 2 * before.halfW, wy = state.cy + my * 2 * before.halfH;
  state.zoom = Math.min(10, Math.max(0.5, state.zoom * Math.exp(-e.deltaY * 0.0015)));
  const after = frameSize();
  state.cx = wx - mx * 2 * after.halfW; state.cy = wy - my * 2 * after.halfH; updateFrustum();
}, { passive: false });

// ---------- per-frame update ----------
const tmpV = new THREE.Vector3(), offset = new THREE.Vector3(), light = new THREE.Vector3();
let last = performance.now() / 1000;
function update(now, dt) {
  if (state.river) {
    const t = state.river.fixed ?? (now - state.river.start);
    Object.assign(weights, riverWeights(t, state.river.sky)); syncSliders();
  }
  town.setWeights(weights);
  shared.glow.value = weights.glow ?? 1;
  grid.combine(weights);
  movers.root.visible = state.movers;
  movers.shadowGroup.visible = state.movers && state.shadows;
  town.ref.visible = state.ref > 0 && !!refTex;
  town.ref.material.uniforms.uOpacity.value = state.ref;
  if (state.walking && state.fixedTime === null) state.simTime += dt;
  const t = state.fixedTime ?? state.simTime;
  for (const w of walkers) {
    // ping-pong 0..1 along the path, constant speed
    const T = w.len / w.speed, x = ((t / T + w.phase) % 2 + 2) % 2, s = w.fixedS ?? (x < 1 ? x : 2 - x);
    offset.copy(w.a).lerp(w.b, s); offset.y += (w.arch || 0) * 4 * s * (1 - s); offset.sub(w.u.basePos);
    w.u.walkS = s;
    placeUnit(w.u, offset, Math.abs(Math.sin(t * Math.PI * 2 * 1.6)) * 0.02);
  }
  const tramS = Math.sin(t * 2 * Math.PI / TRAM.period) * TRAM.amplitude;
  for (const u of tramUnits) placeUnit(u, offset.copy(tramDir).multiplyScalar(tramS));
  for (const u of movers.units) {
    if (!u.placed) { placeUnit(u, offset.set(0, 0, 0)); u.placed = true; }
    grid.sample(u.foot, light).multiplyScalar(LIGHT_GAIN);
    const lum = 0.2126 * light.x + 0.7152 * light.y + 0.0722 * light.z, keep = 1 - LIGHT_DESAT;
    const b = 0.5 * lum + 0.5 * Math.max(light.x, light.y, light.z);
    light.set(lum + (light.x - lum) * keep, lum + (light.y - lum) * keep, lum + (light.z - lum) * keep); // lum unchanged
    if (lum > 1e-6) light.multiplyScalar(LIGHT_REF * Math.pow(b / LIGHT_REF, LIGHT_LIFT) / lum);
    if (!u.primed || dt <= 0 || state.fixedTime !== null) { u.light.value.copy(light); u.primed = true; }
    else u.light.value.lerp(light, 1 - Math.exp(-dt / 0.25));
  }
}
for (const w of walkers) w.u.placed = true;
for (const u of tramUnits) u.placed = true;

// ---------- stats ----------
const statsEl = document.getElementById('stats');
const frameTimes = [];
const assetBytes = () => performance.getEntriesByType('resource').filter(e => e.name.includes('/assets/'))
  .reduce((s, e) => s + (e.encodedBodySize || e.transferSize || 0), 0);
const texBytes = texInfo.filter(t => !/unused/.test(t.file)).reduce((s, t) => s + (t.w || 0) * (t.h || 0) * 4 * (t.mips ? 4 / 3 : 1), 0); // RGBA8 upload estimate
function fps() { const n = frameTimes.length; return n > 1 ? (n - 1) / (frameTimes[n - 1] - frameTimes[0]) : 0; }
let statsTick = 0;
function drawStats() {
  const info = renderer.info.render;
  statsEl.textContent = `${fps().toFixed(1)} fps · ${info.calls} draw calls · ${info.triangles.toLocaleString()} tris · ` +
    `${canvas.width}×${canvas.height} · ${renderer.info.memory.textures} GPU textures (8 layers 2560×1440 + depth + LUT, ~${(texBytes / 1048576).toFixed(0)} MB est. incl. mips) + light grid ${(grid.bytes / 1024).toFixed(0)} KB CPU · ` +
    `assets ${(assetBytes() / 1048576).toFixed(2)} MB downloaded · ${gpu}`;
}

function renderOnce() { updateFrustum(); renderer.render(scene, camera); }
function loop() {
  const now = performance.now() / 1000; const dt = Math.min(0.1, now - last); last = now;
  frameTimes.push(now); while (frameTimes.length > 2 && now - frameTimes[0] > 2) frameTimes.shift();
  update(now, dt);
  renderer.render(scene, camera);
  if (++statsTick % 15 === 0) drawStats();
  if (!state.paused) requestAnimationFrame(loop);
}
document.getElementById('loading').remove();
requestAnimationFrame(loop);

// ---------- test hooks (used by the automated acceptance run; harmless otherwise) ----------
window.__proto = {
  THREE, renderer, scene, camera, bake, meta, grid, movers, walkers, weights, state, districts, errors, gpu, texInfo, unitByName,
  PRESETS, applyPreset, riverWeights, setRef, resetView, updateFrustum, update, fps, assetBytes, texBytes,
  setToggles(o) { if ('movers' in o) { state.movers = o.movers; tgMovers.checked = o.movers; } if ('shadows' in o) { state.shadows = o.shadows; tgShadows.checked = o.shadows; } if ('walking' in o) { state.walking = o.walking; tgWalk.checked = o.walking; } },
  setView(zoom, cx, cy) { state.zoom = zoom; state.cx = cx; state.cy = cy; updateFrustum(); },
  // centre the view on a world point (Blender coordinates) at a zoom
  lookAt(b, zoom) { const p = bake.project(bake.blenderToThree(b)); state.zoom = zoom; state.cx = p.x; state.cy = p.y; updateFrustum(); },
  setFixedSize(w, h) { state.fixedSize = !!w; if (w) { renderer.setPixelRatio(1); renderer.setSize(w, h, false); } else { renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); resize(); } updateFrustum(); },
  pause(p) { state.paused = p; if (!p) { last = performance.now() / 1000; requestAnimationFrame(loop); } },
  step(t) { state.fixedTime = t; update(performance.now() / 1000, 0); renderOnce(); },
  release() { state.fixedTime = null; },
  renderOnce, drawStats, LIGHT_GAIN,
  setWalker(unit, s) { for (const w of walkers) if (w.unit === unit) w.fixedS = s; },
  clearWalkers() { for (const w of walkers) delete w.fixedS; },
};
if (new URLSearchParams(location.search).has('auto')) import('./auto.mjs').then(m => m.run(window.__proto)).catch(e => errors.push('auto: ' + e));
