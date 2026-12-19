# Operator notes · export 03 (detail-v3 master)

## Run log

| Step | Machine | Result |
|---|---|---|
| fix + checks + export | Colab CPU (2 vCPU, 12 GB, no GPU), session `koyoi-export3`, Blender 5.2.5 LTS, 2026-12-03 ~18:11–18:28 UTC | All passed on the first attempt. Session stopped; `colab sessions` = none. |

1. `outputs/koyoi-2.0-model/detail-v3/fix_v3.py --fix` on detail-v2 (SHA-256 `448f65f8…5099`, equal on VM and locally): deleted `D20 rim c11 blades_long 7` (`20_DETAIL_RIM`, 30 triangles). Dense sweep (4,800 poses per car, rail_diag method) against all 550 `20_DETAIL*` objects: 0 hits for both cars, so nothing else removed. Saved `koyoi-2.0-detail-v3.blend` (SHA-256 `d871318a723bacd3af015cc7267c1a29e915424c7a243b640f0569b1ed825cfb`).
2. Fresh-load dumps of v2 and v3 compared object by object: 11,172 → 11,171, 0 other objects changed (world matrix, data hash, parenting, collections, props), no datablock differences. Dense sweep re-run on the reloaded v3: 0 hits.
3. `blender-v2/run_export_03.sh` (copy of `run_export_02.sh` with the v3 master and `operator-export-03`; no other script changed). Blender wall time 155 s. Inputs re-hashed OK. Rail audit inside the export: 0 bad poses of 1,200 for both cars, `passed: true`.

## Verification (local, bundled Node)

- `blender-v2/verify.mjs`: `Matched decoded triangle witnesses for 1639 visible moved roots.` / `Verified 205 entities, 496 part pivots, 466 catalogue controls, 686 batch bounds and 1658 recorded roots.` exit 0 (rail sweep included).
- Runbook inline check: `Master versus offline predicted entity origins []`, exit 0.
- `compare-exports.mjs` 02 → 03 (`operator-export-03/compare-with-export-02.json`): 685 of 686 batches identical; only `district/20_DETAIL_RIM` changed, 9,666 → 9,636 triangles (−30 = the removed object), its bounds shrink by 0.0029 (max z 1.2000 → 1.1972). Totals 686 meshes / 944 primitives / 33 materials; triangles 482,132 → 482,102. No missing/added batches, no white points.
- runtime-registry, activity-spaces, event-support, weather-support: byte-identical to export 02. rail-path differs only in `passed: false → true`. source-check differs only in the `district/20_DETAIL_RIM` bounds. web-export-record: source objects 10,291 → 10,290, triangles −30, rim batch 115 → 114 objects, output path.

## Note

`blender-v2/batch.py` hard-codes the GLB scene property `source_checkpoint = 'koyoi-2.0 detail-v2 (…)'`. The scripts had to stay unchanged, so export 03's GLB still carries that label although it was exported from detail-v3.
