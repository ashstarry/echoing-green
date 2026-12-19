"""Refresh the reproducible concordance at the end of the hand-reviewed inventory."""
from pathlib import Path
import re, json
from hashlib import sha256
base=Path(__file__).resolve().parents[3]
runtime=base/'development/app/runtime-cp61'
work=Path(__file__).resolve().parent
report=base/'outputs/koyoi-2.0-kernel/plaza/inventory.md'
manifest=json.loads((work/'out/manifest.json').read_text())
token=r'[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?'
pair=rf'{token}\s*,\s*{token}'
literal=re.compile(rf'\[\s*{pair}|(?:Vector[234]|\.set|lookAt|translate|box|vec|point)\s*\(\s*{pair}|\bx\s*:\s*{token}\s*,\s*y\s*:\s*{token}')
spatial=re.compile(r'(?i)\b(?:nav|grid|position|yaw|origin|sockets|matrixWorld|worldToLocal|localToWorld|camera|slot|route|anchor|portal|heightAt|lookTarget|focus|bounds|footprint|center|centre|housing|pathTo|Vector[23]|railPose|paving|stand|covered|umbrellaClear)\b|\.p\[[012]\]|\bp\[[012]\]|\b[xyz]\s*[<>]')
identity=re.compile(r"""['"`][^'"\s`]*(?:resident|animal|tree|star|moon|plant|bicycle|tram|boat|fox|seat|light|cup|food|workstation|component|kite|weather|door|curtain|bird|fish|letter|book|instrument|watering_can|umbrella)\.[a-z0-9_]+|\b(?:part_id|entity_id|owner_entity|parent_entity)\b""")
def spans(lines):
    if not lines:return '—'
    out=[];start=prior=lines[0]
    for v in [*lines[1:],None]:
        if v==prior+1:prior=v;continue
        out.append(str(start) if prior==start else f'{start}–{prior}');start=prior=v
    return ', '.join(out)
def lens(s,regex):return sorted({s.count('\n',0,m.start())+1 for m in regex.finditer(s)})
marker='## Reproducible source concordance'
body=[report.read_text().split(marker)[0].rstrip(),'',
marker,'',
'Paths in this table are relative to CP61. The columns locate numeric tuple/call literals (including multiline pairs), world/grid/pose expressions and literal identity uses. Line numbers are one-based. Hits on timings, colours, mock coordinates and local body geometry are retained so the review can be repeated. The semantic tables above identify what moves. Each generated B line is separately listed here. A numeric match on a D review line is a review location, not an instruction to transform every number.',
'',
'| CP61 file | Numeric literal lines | Spatial expressions | Identity uses | B candidate lines |',
'|---|---|---|---|---|']
files=sorted([*runtime.glob('src/**/*.mjs'),*runtime.glob('tests/**/*.mjs'),*runtime.glob('scripts/*.mjs'),runtime/'qa-harness.mjs'])
for f in files:
    s=f.read_text()
    candidates=manifest['sourceCandidates'].get(f.name,{}) if f.parent==runtime/'src' else {}
    b=sorted({x['line'] for x in candidates.get('entries',[])})
    body.append('| '+' | '.join(['`'+str(f.relative_to(runtime))+'`',spans(lens(s,literal)),spans(lens(s,spatial)),spans(lens(s,identity)),spans(b)])+' |')
body+=['','## Asset lineage and counts','',
'For source checkpoints available locally, the first column after the name is the earliest public/assets copy with the same SHA-256 as CP61. This identifies an identical snapshot; a later packaging script can copy bytes written many checkpoints earlier. Original generator evidence is in the asset table above. All class-B output hashes are in out/manifest.json.',
'','| CP61 file | Earliest identical available CP | SHA-256 prefix |','|---|---:|---|']
for f in sorted((runtime/'public/assets').iterdir()):
    digest=sha256(f.read_bytes()).digest(); earliest=None
    for i in range(17,62):
        c=runtime.parent/f'runtime-cp{i}'/'public/assets'/f.name
        if c.is_file() and c.stat().st_size==f.stat().st_size and sha256(c.read_bytes()).digest()==digest:
            earliest=i;break
    body.append(f'| {f.name} | {earliest} | {digest.hex()[:16]} |')
body+=['','## Test fixtures','',
'The following fixture data may contain serialized entity selections or old-world expectations. The CP61 test file determines how each is consumed. Preserve language, caller intent and stable IDs when updating geometry or stage allocation.','',
'| Directory | Files | Asset type |','|---|---:|---|']
for d in [runtime/'tests/fixtures',runtime/'tests/fixtures/k3b']:
    fs=sorted(d.glob('*.json'));body.append(f"| {d.relative_to(runtime)} | {len(fs)} | "+', '.join(f.name for f in fs)+' |')
report.write_text('\n'.join(body)+'\n')
