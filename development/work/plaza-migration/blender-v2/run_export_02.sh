set -eu
cd /content/koyoi-proj
W="$PWD/development/work/plaza-migration"
M="$PWD/outputs/koyoi-2.0-model"
DEST="$W/operator-export-02"
BLENDER=/content/blender-5.2.5-linux-x64/blender
"$BLENDER" --version | head -2
date -u +START=%FT%TZ
sha256sum "$M/detail-v2/koyoi-2.0-detail-v2.blend" "$M/locked/plate-map.json" > "$PWD/scratch/inputs-before.sha256"
T0=$(date +%s)
"$BLENDER" -b --factory-startup "$M/detail-v2/koyoi-2.0-detail-v2.blend" \
  --python-exit-code 1 --python "$W/blender-v2/export.py" -- \
  --candidates "$W/out/assets" --plate "$M/locked/plate-map.json" --out "$DEST"
echo "BLENDER_WALL_SECONDS $(( $(date +%s)-T0 ))"
sha256sum -c "$PWD/scratch/inputs-before.sha256"
cp "$PWD/scratch/inputs-before.sha256" "$DEST/inputs-before.sha256"
date -u +END=%FT%TZ
ls -la "$DEST"
