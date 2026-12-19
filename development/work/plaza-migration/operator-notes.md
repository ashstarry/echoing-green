# Operator notes · locked plaza base A export

## Run log

| Attempt | Machine | Result |
|---|---|---|
| operator-export-01 | Colab CPU (2 vCPU, 12 GB), Blender 5.2.5 LTS (hash 5f2fd03c4701), Node 22.23.4 on VM | Succeeded on first attempt. Blender wall time 230 s (sweeps + GLB). Inputs re-hashed OK after the run. |

Inputs staged at repository-relative paths under `/content/koyoi-proj/`: locked blend (SHA-256 `dd23394b…a51fa17`, confirmed on the VM), plate-map.json (`1bd8d1fd…9cbb4`), `blender/` in full, `out/assets/{navigation,runtime-registry,motion-activities}.json`, CP61 `town.glb` + `action-inventory.json`, CP61 Draco wrapper + wasm.

## Script fixes

None. `export.py`, `surfaces.py`, `weather.py`, `shelter.py`, `rail.py` and `batch.py` ran unchanged on Blender 5.2.5. Only Python deprecation warnings (`Material.use_nodes`, removed in Blender 6.0) were printed.

Tooling note outside this directory (not changed): the Colab skill's `setup_blender.py` calls `nvidia-smi` unconditionally and crashes on a CPU machine (FileNotFoundError), so `cj.sh blender` silently installs nothing there. I ran a scratch copy that skips `nvidia-smi`; its tar unpack also exceeds `colab exec`'s 30 s silent-output limit (the kernel kept going and finished; poll afterwards).

## Verification (local, Node 24.22.3)

- `verify.mjs`: `Matched decoded triangle witnesses for 1639 visible moved roots.` / `Verified 205 entities, 496 part pivots, 466 catalogue controls, 677 batch bounds and 1658 recorded roots.` Exit 0.
- Inline runbook check: `Master versus offline predicted entity origins []`. Exit 0.

## Extra checks I ran

- GLB vs CP61 GLB (Draco-decoded): 677 meshes / 927 primitives / 427,610 triangles / 1,379 nodes / 33 materials / 2 embedded normal images in both. Per-batch triangle counts identical. Per-batch, per-material COLOR_0 colour sets identical (0 differences, 0 pure-white corners) → the Mix-node colour recovery worked; no white materials.
- Locked blend materials: 112 used; 92 Base Color ← Mix (A constant, B constant, factor linked = edge mask), 20 plain constant. No other Base Color sources.
- 19 roots without witness are all lights (lantern pools, warm bounces, fills) — no mesh geometry, expected.
- Camera differs from CP61: ortho xmag 14.552 (scale 29.104) vs 13.6 (27.2); translation (6.110, 29.244, 28.743) vs (6.237, 28.585, 29.344) in Y-up; rotation identical. This comes from the locked blend's saved camera.
- Weather: 2 snow columns (0, 89; far NW corner) miss all geometry and use the 0.4 fallback — same two columns were 0.4 in CP61. 92 snow / 69 rain columns changed height by >0.02 because geometry moved; expected.
- activity-spaces: 1,912 nodes, 3 covered (CP61 also 3), 1,767 umbrella-clear; residents 32 (9 covered, 12 umbrella-clear).
- event-support: 6,001 upward triangles (CP61 6,001).
- Rail: 240 points, 241 cumulative lengths, length 71.1185 (CP61 67.4710); car starts 59.4734 (front) / 55.7322 (rear), cars sit on the line (offset 4.8e-7). Clearance audit passed: 0 bad poses of 1,200 per car.
