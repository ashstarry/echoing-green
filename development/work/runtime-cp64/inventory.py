"""Static cold-load accounting for the built desktop page (no HTTP requests)."""
import json
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[2] / 'app/runtime-cp64/dist'
out = Path(__file__).resolve().parents[3] / 'outputs/koyoi-2.0-kernel/k5'
label = sys.argv[1]
files = {p.relative_to(root).as_posix(): p.stat().st_size for name in ('assets', 'ui2')
         for p in (root/name).rglob('*') if p.is_file()}
other = {'action-inventory.json','action-list.html','interaction-catalog.json','shadow-puppets.json',
         '动作总表.csv','动作总表.html'}
sprite_source=(root/'src/ui2/ledge.mjs').read_text()
sprite_rows=re.search(r'const SPRITES\s*=\s*\{(.+?)\};',sprite_source,re.S)[1]
sprites={n+'.webp' for row in re.findall(r'\[(.*?)\]',sprite_rows) for n in re.findall(r"""['"]([^'"]+)['"]""",row)}
status = {}
for name in files:
    n = Path(name).name
    if name.startswith('ui2/') and n.endswith('.webp') and n not in sprites:
        status[name] = 'outside sprite manifest'
    elif name.startswith('ui2/hd/'):
        status[name] = 'HD ledge'
    elif name.startswith('ui2/') and n != 'poster.jpg':
        status[name] = 'small ledge'
    elif n in other:
        status[name] = 'reference only'
    elif n.endswith('.wav'):
        status[name] = 'optional audio'
    else:
        status[name] = 'startup'
# Static ESM imports plus the desktop boot entry and decoder pair. Fallback SVG
# requests depend on CSS visibility and sprite decode timing, so give a range.
modules = set()
def visit(p):
    p=p.resolve()
    if p in modules:
        return
    modules.add(p)
    for spec in re.findall(r"""(?:from\s*|import\s*(?:\(\s*)?)['"]([^'"]+)['"]""",p.read_text()):
        if spec.startswith('.'):
            target=p.parent/spec
        elif spec=='three':
            target=root/'vendor/three/build/three.module.js'
        elif spec.startswith('three/addons/'):
            target=root/'vendor/three/examples/jsm'/spec[len('three/addons/'):]
        else:
            continue
        if target.suffix in ('.js','.mjs') and target.exists():
            visit(target)
visit(root/'src/ui2/boot.mjs')
base=[root/'index.html',root/'src/ui2/ledge.css',
      *(root/'vendor/three/examples/jsm/libs/draco/gltf'/n for n in ('draco_wasm_wrapper.js','draco_decoder.wasm'))]
entry=sum(p.stat().st_size for p in [*modules,*base])
svg=sum(p.stat().st_size for p in (root/'src/ui2').glob('*.svg'))
totals={k:sum(files[n] for n,s in status.items() if s==k) for k in set(status.values())}
doc={'missingSprites':sorted(prefix+n for prefix in ('ui2/','ui2/hd/') for n in sprites if prefix+n not in files),'files':files,'status':status,'totals':totals,'modules':{p.relative_to(root).as_posix():p.stat().st_size for p in sorted(modules)},
     'htmlCSSDecoderModules':entry,'fallbackSVGUpper':svg,
     'desktopSmall':entry+totals['startup']+totals['small ledge'],
     'desktopHD':entry+totals['startup']+totals['HD ledge']}
(out/('inventory-'+label+'.json')).write_text(json.dumps(doc,indent=2,ensure_ascii=False))
print(label,doc['desktopSmall'],doc['desktopHD'],totals)
