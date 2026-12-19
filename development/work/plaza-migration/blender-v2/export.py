"""Run on the locked master, in memory, with --python-exit-code 1."""
import argparse
import json
from pathlib import Path
import sys
import bpy

parser = argparse.ArgumentParser()
parser.add_argument('--candidates', type=Path, required=True)
parser.add_argument('--plate', type=Path, required=True)
parser.add_argument('--out', type=Path, required=True)
args = parser.parse_args(sys.argv[sys.argv.index('--')+1:])
OUT, CAND = args.out.resolve(), args.candidates.resolve()
if OUT.exists():
    raise ValueError('Choose a new output directory')
OUT.mkdir(parents=True)
HERE = Path(__file__).resolve().parent
registry = json.loads((CAND/'runtime-registry.json').read_text())
plate = json.loads(args.plate.read_text())
expected = {'roots': {}, 'logical': {}, 'bounds': {}, 'witnesses': {}}
for name, row in plate['roots'].items():
    xy = list(bpy.data.objects[name].matrix_world.translation)[:2]
    if max(abs(v-w) for v,w in zip(xy,row['to'])) > 1e-4:
        raise ValueError('Plate mismatch: '+name)
    expected['roots'][name] = xy
for entity in registry['entities']:
    name = entity['blender_object']
    entity['position'] = list(bpy.data.objects[name].matrix_world.translation)
    expected['logical'][entity['id']] = entity['position']
    for part in entity['parts']:
        key = entity['id']+'/'+part['id']
        expected['logical'][key] = list(bpy.data.objects[part['blender_object']].matrix_world.translation)
(OUT/'runtime-registry.json').write_text(json.dumps(registry,ensure_ascii=False))

def run(name):
    script = HERE/(name+'.py')
    exec(compile(script.read_text(),str(script),'exec'), dict(globals(), __file__=str(script)))

# BVHs and surface exports must see the master scene, before the exporter switches scenes.
for name in ('surfaces','weather','shelter','rail'):
    run(name)
restore = []
try:
    for material in bpy.data.materials:
        tree = material.node_tree
        if not tree:
            continue
        for bsdf in [n for n in tree.nodes if n.type=='BSDF_PRINCIPLED']:
            base = bsdf.inputs['Base Color']
            if not base.is_linked or base.links[0].from_node.type not in ('MIX','MIX_RGB'):
                continue
            link = base.links[0]
            mix = link.from_node
            color = next((s for s in mix.inputs if s.identifier=='A_Color'),None)
            if color is None and mix.type=='MIX_RGB':
                color = mix.inputs[1]
            if color is None or color.is_linked:
                raise ValueError('Resolve nonconstant Mix base before batching: '+material.name)
            restore.append((tree,base,link.from_socket,tuple(base.default_value)))
            tree.links.remove(link)
            base.default_value = color.default_value
    run('batch')
finally:
    for tree,base,source,rgba in reversed(restore):
        base.default_value = rgba
        tree.links.new(source,base)
expected['rootsWithoutVisibleWitness'] = sorted(set(expected['roots']) - set(expected['witnesses']))
(OUT/'source-check.json').write_text(json.dumps(expected))
