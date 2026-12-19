// node compare-exports.mjs OLD_DIR NEW_DIR DECODER_DIR VERIFY_MJS OUT_JSON
// Decodes both GLBs batch by batch (Draco), compares triangles, COLOR_0 sets and world bounds (Blender XYZ).
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
const [oldDir, newDir, decoderDir, verifyPath, outFile] = process.argv.slice(2);
const {glb, inspect} = await import(verifyPath);
const wrapper = fs.readFileSync(path.join(decoderDir, 'draco_wasm_wrapper.js'), 'utf8');
const factory = vm.runInNewContext(wrapper + ';DracoDecoderModule', {WebAssembly, TextDecoder, console, setTimeout, clearTimeout});
const m = await factory({wasmBinary: fs.readFileSync(path.join(decoderDir, 'draco_decoder.wasm'))});
const norm = {5121: 255, 5123: 65535, 5126: 1};

function attr(d, mesh, id, comps, type = 5126) {
  const spec = {5126: [m.DT_FLOAT32, Float32Array], 5123: [m.DT_UINT16, Uint16Array], 5121: [m.DT_UINT8, Uint8Array]}[type];
  const a = d.GetAttributeByUniqueId(mesh, id), len = mesh.num_points() * comps, bytes = len * spec[1].BYTES_PER_ELEMENT, ptr = m._malloc(bytes);
  if (!d.GetAttributeDataArrayForAllPoints(mesh, a, spec[0], bytes, ptr)) throw new Error('attribute read failed');
  const out = Float64Array.from(new spec[1](m.HEAPU8.buffer, ptr, len));
  m._free(ptr);
  return out;
}

function load(dir) {
  const file = path.join(dir, 'town.glb'), g = glb(file), n = inspect(g), raw = fs.readFileSync(file);
  const start = 28 + raw.readUInt32LE(12), batches = {};
  let tris = 0, prims = 0;
  for (const [key, node] of n.batches) {
    const w = n.world.get(node), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    const row = {triangles: 0, primitives: [], colourSum: [0, 0, 0], colourCount: 0};
    for (const p of g.meshes[node.mesh].primitives) {
      const ext = p.extensions.KHR_draco_mesh_compression, bv = g.bufferViews[ext.bufferView];
      const bytes = raw.subarray(start + (bv.byteOffset || 0), start + (bv.byteOffset || 0) + bv.byteLength);
      const d = new m.Decoder(), mesh = new m.Mesh();
      if (!d.DecodeArrayToMesh(bytes, bytes.length, mesh).ok()) throw new Error('decode ' + key);
      const pos = attr(d, mesh, ext.attributes.POSITION, 3);
      const cacc = g.accessors[p.attributes.COLOR_0], cc = cacc.type === 'VEC4' ? 4 : 3;
      const col = attr(d, mesh, ext.attributes.COLOR_0, cc, cacc.componentType), scale = cacc.normalized ? norm[cacc.componentType] : 1;
      for (let i = 0; i < pos.length; i += 3) {
        const x = pos[i], y = pos[i + 1], z = pos[i + 2];
        const wv = [0, 1, 2].map(k => w[k] * x + w[k + 4] * y + w[k + 8] * z + w[k + 12]);
        const b = [wv[0], -wv[2], wv[1]]; // glTF Y-up -> Blender Z-up
        for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], b[k]); hi[k] = Math.max(hi[k], b[k]); }
      }
      const set = new Set();
      let white = 0;
      for (let i = 0; i < col.length; i += cc) {
        const c = [col[i], col[i + 1], col[i + 2]];
        set.add(c.join(','));
        for (let k = 0; k < 3; k++) row.colourSum[k] += c[k] / scale;
        row.colourCount++;
        if (c.every(v => v / scale > 0.999)) white++;
      }
      const t = mesh.num_faces();
      row.triangles += t; tris += t; prims++;
      row.primitives.push({material: g.materials[p.material]?.name, triangles: t, colours: [...set].sort(), whitePoints: white, points: mesh.num_points()});
      m.destroy(mesh); m.destroy(d);
    }
    row.bounds = [lo, hi];
    row.meanColour = row.colourSum.map(v => v / row.colourCount);
    batches[key] = row;
  }
  const size = fs.statSync(file).size;
  return {g, n, batches, tris, prims, size};
}

const A = load(oldDir), B = load(newDir);
const summary = x => ({meshes: x.g.meshes.length, primitives: x.prims, triangles: x.tris, materials: x.g.materials.length,
  nodes: x.g.nodes.length, images: (x.g.images || []).length, batches: Object.keys(x.batches).length, bytes: x.size,
  camera: x.g.cameras});
const same = [], changed = [], missing = [], added = [];
for (const [k, a] of Object.entries(A.batches)) {
  const b = B.batches[k];
  if (!b) { missing.push(k); continue; }
  const diffs = [];
  if (a.triangles !== b.triangles) diffs.push(`triangles ${a.triangles} -> ${b.triangles}`);
  const pa = JSON.stringify(a.primitives.map(p => [p.material, p.triangles, p.colours])), pb = JSON.stringify(b.primitives.map(p => [p.material, p.triangles, p.colours]));
  if (pa !== pb) diffs.push('per-material triangles or COLOR_0 sets differ');
  const db = Math.max(...[0, 1].flatMap(i => [0, 1, 2].map(k => Math.abs(a.bounds[i][k] - b.bounds[i][k]))));
  if (db > 1e-4) diffs.push('bounds differ by ' + db);
  (diffs.length ? changed : same).push(diffs.length ? {batch: k, diffs} : k);
}
for (const [k, b] of Object.entries(B.batches)) if (!A.batches[k]) added.push({batch: k, triangles: b.triangles,
  bounds_blender_xyz: b.bounds.map(v => v.map(x => +x.toFixed(4))), mean_colour_linear: b.meanColour.map(x => +x.toFixed(4)),
  distinct_colours: new Set(b.primitives.flatMap(p => p.colours)).size, materials: b.primitives.map(p => p.material),
  white_points: b.primitives.reduce((s, p) => s + p.whitePoints, 0)});
const overall = (x, f = () => true) => { const lo = [Infinity, Infinity, Infinity], hi = lo.map(() => -Infinity);
  for (const b of Object.values(x.batches).filter(f)) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], b.bounds[0][k]); hi[k] = Math.max(hi[k], b.bounds[1][k]); }
  return [lo.map(v => +v.toFixed(4)), hi.map(v => +v.toFixed(4))]; };
const whiteNew = Object.entries(B.batches).flatMap(([k, b]) => b.primitives.filter(p => p.whitePoints).map(p => ({batch: k, material: p.material, whitePoints: p.whitePoints, points: p.points})));
const whiteOld = Object.entries(A.batches).flatMap(([k, b]) => b.primitives.filter(p => p.whitePoints).map(p => ({batch: k, material: p.material, whitePoints: p.whitePoints, points: p.points})));
const out = {old: summary(A), new: summary(B), identical_old_batches: same.length, changed, missing, added,
  added_triangles: added.reduce((s, a) => s + a.triangles, 0), white_points_new: whiteNew, white_points_old: whiteOld,
  overall_bounds_blender_xyz: {old: overall(A), new: overall(B)},
  ground_bounds_blender_xyz_batches_starting_below_z5: {old: overall(A, b => b.bounds[0][2] < 5), new: overall(B, b => b.bounds[0][2] < 5)},
  sky_batches_starting_above_z5: Object.entries(B.batches).filter(([k, b]) => b.bounds[0][2] >= 5).map(([k]) => k),
  extreme_batches: Object.fromEntries(['x-','y-','z-','x+','y+','z+'].map((t, i) => { const k = i % 3, mx = i > 2; const [old, nw] = [A, B].map(X => Object.entries(X.batches).sort((p, q) => mx ? q[1].bounds[1][k] - p[1].bounds[1][k] : p[1].bounds[0][k] - q[1].bounds[0][k])[0][0]); return [t, {old, new: nw}]; })),
  materials_old: A.g.materials.map(x => x.name), materials_new: B.g.materials.map(x => x.name)};
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
const s = {...out}; delete s.materials_old; delete s.materials_new;
console.log(JSON.stringify(s, null, 1));
