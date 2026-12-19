# Operator notes · export 02 (detail-v2 master)

## Run log

| Attempt | Machine | Result |
|---|---|---|
| operator-export-02 | Colab CPU (2 vCPU, 12 GB, no GPU), session `koyoi-export2`, Blender 5.2.5 LTS, 2026-12-03 17:56–18:08 UTC | Export completed on the first attempt (Blender wall time 285 s: support sweeps + 131 s batching/GLB). Inputs re-hashed OK after the run. **Rail clearance audit FAILED** (one grazing contact, see below). Session stopped; `colab sessions` = none. |

Input: `outputs/koyoi-2.0-model/detail-v2/koyoi-2.0-detail-v2.blend`, SHA-256 `448f65f85ad5cb919047785e366b08026fddeffd96086dd56c2acef85e705099` (identical on the VM and locally), plate-map `1bd8d1fd…9cbb4`, candidate assets `out/assets/{navigation,runtime-registry,motion-activities}.json` (same hashes as export 01). Command: `blender-v2/run_export_02.sh` (the runbook command with the new master and `blender-v2/export.py`).

## Script changes (all in `blender-v2/`, `blender/` untouched)

- `batch.py`
  - Guard: every object in a `20_DETAIL*` collection must land in a `district/20_DETAIL*` batch with no logical origin (never `entity/…` or `part/…`), and no pre-existing object may land in a detail batch. Why: the batcher assigns geometry to an entity/part if any ancestor carries a `decision_*` id; a detail object parented to a building entity would silently have become control geometry.
  - Guard: detail materials must resolve their colour from a Principled BSDF (records every material whose node named `Principled BSDF` is missing, which would fall back to `diffuse_color`) and must not resolve to pure white. Why: the white/missing-colour risk the brief named.
  - Logs `STATIC_DETAIL {…}` and adds `static_detail_batches` (objects, triangles, source materials per batch) and `materials_resolved_from_diffuse_color` (empty) to `web-export-record.json`; scene custom property `source_checkpoint` now names detail-v2.
  - Geometry, colour, batching and export options are unchanged. Batch naming needed no change: static objects are already keyed by their first collection, so the detail becomes `district/20_DETAIL_*` / `district/20_DETAIL2_*`.
- `export.py`, `rail.py`, `shelter.py`, `surfaces.py`, `weather.py`, `verify.mjs`, `witness.mjs`: unchanged copies (`export.py` runs its sibling scripts, so it runs the v2 `batch.py`).
- New, read-only helpers: `preflight.py` (inventory of detail objects/materials as the exporter will see them; output `operator-export-02/preflight.json`), `rail_diag.py` (fine and 4× dense re-sweep of the cars against all detail objects; output `operator-export-02/rail-diag-detail.json`), `compare-exports.mjs` (Draco-decodes two exports and compares every batch: triangles, per-material COLOR_0 sets, world bounds; output `operator-export-02/compare-with-export-01.json`), `run_export_02.sh`.

Preflight facts: 551 detail objects (550 meshes + 1 point light `D20 post lantern glow`, not exported), all with first collection `20_DETAIL*`, none parented, none with a `decision_*` id, none render-hidden, no modifiers, no empty material slots. All 49 materials they use resolve through `Mix A constant`, except the existing emissive `Lantern | gentle amber` (Base Color constant). No material lacks a node named `Principled BSDF`. Result: no new GLB material class (still 33 `WEB *` materials).

## Verification (local, Node 24.22.3)

- `blender-v2/verify.mjs`: `Matched decoded triangle witnesses for 1639 visible moved roots.` then **AssertionError `Rail sweep failed; retain candidate for repair`** (exit 1). Everything checked before that line passed: 205 entities / 701 ids, hierarchy equal to CP61, 701 pivots vs master within 1e-4, 1,658 roots vs plate, 466 catalogue controls, 686 batch bounds, COLOR_0 + Draco on every primitive, orthographic camera, witnesses.
- The assertions verify.mjs runs after the rail check (not reached) were run separately and pass: rail 240 points / 2 cars / 1,200 poses, weather 160 + 100, event-support 6,001 triangles, shelter 1,912 nodes / 32 residents.
- Runbook inline check: `Master versus offline predicted entity origins []`, exit 0.

## Rail audit failure (real, not fixed: needs a master edit)

Both cars (`Tram chassis`, `Tram chassis.001`) overlap round-1 object **`D20 rim c11 blades_long 7`** (collection `20_DETAIL_RIM`, mesh `D20 leaf blades long`, 30 triangles, origin (10.037, −5.005, 0.63), world bounds x 9.880…10.198, y −5.159…−4.834, z 0.63…1.20) at audit distance 64.4215 of 71.1185 (1 of 1,200 poses per car). Fine re-sweep at 0.005 steps: contact from 64.4015 to 64.4415 (≈0.04 units of travel), only this object, only the chassis. No blade vertex lies inside the chassis' posed box (local z 0.145…0.315 above the car root): it is a blade edge grazing the chassis edge, not a deep intrusion. A 4,800-pose sweep of the whole loop against all 550 detail meshes finds nothing else. Cause: round 1 (detail-v1) checked the rail with a 2D corridor rule (centreline ± 0.692); round 2 checked the full posed car mesh but only against round-2 objects, so this round-1 blade on the bend's outside was never tested against the swept car. Fix in the master (e.g. move/rotate that blade clump ~0.05–0.1 outward or shorten it), then re-export. The GLB itself is otherwise complete; hold it per the runbook until the master is fixed.

## Differences from export 01

- All 677 export-01 batches present and identical (triangles, per-material COLOR_0 sets, bounds within 1e-4). No batch changed: the noren that moved is a round-1 detail object (`D20 warm noren west_home`, in `20_DETAIL_WARM`), so it lives in a new batch, not an old one.
- 9 new static batches, 54,522 triangles; 0 pure-white corners anywhere.
- runtime-registry.json, activity-spaces.json, event-support.json: byte-identical to export 01 (no covered/umbrella flag changed). source-check: logical/roots/witnesses identical, +9 bounds. rail-path.json identical except `passed: false`.
- weather-support: rain unchanged; 20 of 160 snow columns changed (new roofs/trees/shoulder). Both former fallback columns now hit geometry: col 0 (−11, 7) 0.4 → −0.04 (shoulder below the old fallback), col 89 0.4 → 1.216.
- GLB material list order changed (`WEB emissive Lantern | gentle amber` index 10 → 8); same 33 names.
