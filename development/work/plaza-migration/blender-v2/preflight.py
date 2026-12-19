"""Read-only inventory of the static detail added to the master (run before export.py, in memory, never saves).

blender -b --factory-startup MASTER.blend --python-exit-code 1 --python preflight.py -- --out preflight.json

Reports, for every object whose collections start with 20_DETAIL: its type, collections, parent chain, any
decision_* id on itself or an ancestor (would make the batcher treat it as an entity/part), render visibility; and for
every material those objects use: how the exporter will resolve its colour (Principled node found by name, Base Color
source, Mix A constant/linked, emission, alpha, metallic) and the exporter's material class.
"""
import argparse
import collections
import json
import sys
from pathlib import Path

import bpy

args = argparse.ArgumentParser()
args.add_argument('--out', type=Path, required=True)
args = args.parse_args(sys.argv[sys.argv.index('--') + 1:])


def chain(o):
    while o:
        yield o
        o = o.parent


def is_detail(o):
    return any(c.name.startswith('20_DETAIL') for c in o.users_collection)


def resolve(m):
    """Mirror export.py (Mix detachment) + batch.py category() without changing anything."""
    row = {'material': m.name, 'use_nodes': bool(m.use_nodes)}
    tree = m.node_tree if m.use_nodes else None
    p = tree.nodes.get('Principled BSDF') if tree else None
    row['principled_by_name'] = p is not None
    row['principled_nodes'] = [n.name for n in tree.nodes if n.type == 'BSDF_PRINCIPLED'] if tree else []
    if p is None:
        row['colour'] = list(m.diffuse_color)
        row['colour_source'] = 'diffuse_color (no node named Principled BSDF)'
        return row
    base = p.inputs['Base Color']
    if base.is_linked:
        src = base.links[0].from_node
        row['base_link'] = src.type
        if src.type in ('MIX', 'MIX_RGB'):
            a = next((s for s in src.inputs if s.identifier == 'A_Color'), None)
            if a is None and src.type == 'MIX_RGB':
                a = src.inputs[1]
            row['mix_a_linked'] = bool(a is None or a.is_linked)
            row['colour'] = list(a.default_value) if a is not None else None
            row['colour_source'] = 'Mix A constant'
        else:
            row['colour'] = list(base.default_value)
            row['colour_source'] = 'UNRESOLVED: Base Color linked from ' + src.type
    else:
        row['colour'] = list(base.default_value)
        row['colour_source'] = 'Base Color constant'
    alpha = p.inputs['Alpha'].default_value
    emission = p.inputs['Emission Strength'].default_value
    metal = p.inputs['Metallic'].default_value
    row.update(alpha=alpha, emission=emission, metallic=metal)
    if alpha < .99:
        key = 'glass'
    elif emission > 0:
        key = 'emissive ' + m.name
    elif metal > .3:
        key = 'metal'
    elif m.name == 'Layered paper water':
        key = 'water'
    elif any(x in m.name.lower() for x in ['wood', 'cedar']):
        key = 'wood'
    else:
        key = 'paper'
    row['web_class'] = key
    return row


objects = []
mats = collections.OrderedDict()
for o in sorted(bpy.context.scene.objects, key=lambda x: x.name):
    if not is_detail(o):
        continue
    anc = list(chain(o))
    ids = {a.name: {k: a[k] for k in a.keys() if k.startswith('decision_')} for a in anc}
    ids = {k: v for k, v in ids.items() if v}
    tris = 0
    if o.type == 'MESH':
        o.data.calc_loop_triangles()
        tris = len(o.data.loop_triangles)
        for slot in o.material_slots:
            if slot.material is not None and slot.material.name not in mats:
                mats[slot.material.name] = resolve(slot.material)
    objects.append({
        'name': o.name, 'type': o.type, 'collections': [c.name for c in o.users_collection],
        'first_collection': o.users_collection[0].name, 'parents': [a.name for a in anc[1:]],
        'decision_ids_in_chain': ids, 'hide_render': o.hide_render,
        'collection_hide_render': any(c.hide_render for c in o.users_collection),
        'empty_material_slots': sum(1 for s in o.material_slots if s.material is None),
        'material_slots': len(o.material_slots), 'mesh_triangles_unevaluated': tris,
        'modifiers': [md.type for md in o.modifiers],
        'world': [list(r) for r in o.matrix_world],
    })

# Whole-scene facts the exporter depends on.
noname = []
for m in bpy.data.materials:
    if m.use_nodes and m.node_tree and m.node_tree.nodes.get('Principled BSDF') is None and \
            any(n.type == 'BSDF_PRINCIPLED' for n in m.node_tree.nodes):
        noname.append(m.name)
lights = [{'name': o.name, 'type': o.data.type, 'collections': [c.name for c in o.users_collection],
           'location': list(o.matrix_world.translation), 'energy': o.data.energy}
          for o in bpy.context.scene.objects if o.type == 'LIGHT' and is_detail(o)]
counts = collections.Counter(o['first_collection'] for o in objects)
out = {
    'blend': bpy.data.filepath, 'blender': bpy.app.version_string,
    'scene_objects': len(bpy.context.scene.objects),
    'detail_objects': len(objects), 'detail_by_first_collection': dict(counts),
    'detail_with_decision_ids': [o['name'] for o in objects if o['decision_ids_in_chain']],
    'detail_with_parent': [o['name'] for o in objects if o['parents']],
    'detail_first_collection_not_detail': [o['name'] for o in objects if not o['first_collection'].startswith('20_DETAIL')],
    'detail_render_hidden': [o['name'] for o in objects if o['hide_render'] or o['collection_hide_render']],
    'detail_lights': lights,
    'detail_materials': list(mats.values()),
    'materials_unresolved': [r['material'] for r in mats.values()
                             if not r['principled_by_name'] or r.get('mix_a_linked') or
                             str(r.get('colour_source', '')).startswith('UNRESOLVED')],
    'scene_materials_with_principled_not_named_Principled_BSDF': noname,
    'objects': objects,
}
args.out.write_text(json.dumps(out, indent=1, ensure_ascii=False))
print('PREFLIGHT', json.dumps({k: v for k, v in out.items() if k not in ('objects', 'detail_materials')}, ensure_ascii=False))
for r in mats.values():
    print('MAT', r['material'], r.get('web_class'), r.get('colour_source'), [round(c, 4) for c in (r.get('colour') or [])])
