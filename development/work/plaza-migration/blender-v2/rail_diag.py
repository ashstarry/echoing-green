"""Read-only diagnosis of a rail-audit failure (never saves the blend).

blender -b --factory-startup MASTER.blend --python-exit-code 1 --python rail_diag.py -- --out diag.json [--around 64.4215]

Re-uses rail.py's exact centreline and pose formula, then (1) sweeps both cars at 0.005-unit steps over +-0.6 around the
failing distance against ALL objects in 20_DETAIL* collections (so every detail offender is named, not only the first
pose sample that hit), (2) for the worst pose reports how deep each offending detail object enters the car: the
offender's vertices that are inside the car's posed bounding box (car-local), with their car-local coordinates, and the
offender's world bounds; (3) checks the same detail objects against all 1,200 audit poses at 4x density (4,800 poses)
to find any other near-miss the 1,200-pose audit could skip between samples.
"""
import argparse
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

ap = argparse.ArgumentParser()
ap.add_argument('--out', type=Path, required=True)
ap.add_argument('--around', type=float, default=64.42148305013625)
args = ap.parse_args(sys.argv[sys.argv.index('--') + 1:])
dg = bpy.context.evaluated_depsgraph_get()


def geometry(o):
    ev = o.evaluated_get(dg)
    me = ev.to_mesh()
    me.calc_loop_triangles()
    v = [ev.matrix_world @ p.co for p in me.vertices]
    f = [tuple(t.vertices) for t in me.loop_triangles]
    ev.to_mesh_clear()
    return v, f


rails = [bpy.data.objects[x] for x in ['CP02 continuous rail', 'CP02 continuous rail.001']]
points = [(rails[0].matrix_world @ Vector(a.co[:3]) + rails[1].matrix_world @ Vector(b.co[:3])) * .5
          for a, b in zip(rails[0].data.splines[0].points, rails[1].data.splines[0].points)]
N = len(points)
lengths = [0]
for i in range(N):
    lengths.append(lengths[-1] + (points[(i + 1) % N] - points[i]).length)
L = lengths[-1]


def sample(distance):
    d = distance % L
    j = next(i for i in range(N) if lengths[i + 1] >= d)
    u = (d - lengths[j]) / (lengths[j + 1] - lengths[j])
    return points[j].lerp(points[(j + 1) % N], u)


def pose(distance, root):
    p = sample(distance)
    t = (sample(distance + 1.166) - sample(distance - 1.166)).normalized()
    p.z += .124
    return Matrix.Translation(p) @ Matrix.Rotation(math.atan2(t.y, t.x), 4, 'Z') @ Matrix.Diagonal((*root.scale, 1))


detail = {}
for o in bpy.context.scene.objects:
    if o.type in ('MESH', 'CURVE') and not o.hide_render and any(c.name.startswith('20_DETAIL') for c in o.users_collection):
        detail[o.name] = geometry(o)
dv, df, dn = [], [], []
for name, (v, f) in detail.items():
    off = len(dv)
    dv += v
    df += [tuple(off + i for i in t) for t in f]
    dn += [name] * len(f)
dworld = BVHTree.FromPolygons(dv, df, all_triangles=True)

cars = {}
for name in ['tram_car_front', 'tram_car_rear']:
    root = bpy.data.objects[name]
    inv = root.matrix_world.inverted()
    v, f, bn = [], [], []
    for o in root.children_recursive:
        if o.type not in ('MESH', 'CURVE'):
            continue
        q, t = geometry(o)
        off = len(v)
        v += [inv @ p for p in q]
        f += [tuple(off + i for i in tri) for tri in t]
        bn += [o.name] * len(t)
    cars[name] = (root, v, f, bn)


def hits(name, d):
    root, v, f, bn = cars[name]
    m = pose(d, root)
    body = BVHTree.FromPolygons([m @ p for p in v], f, all_triangles=True)
    return sorted({(bn[i], dn[j]) for i, j in body.overlap(dworld)}), m


out = {'length': L, 'around': args.around, 'fine_sweep_step': 0.005, 'cars': {}}
for name in cars:
    rows = []
    d = args.around - .6
    while d <= args.around + .6 + 1e-9:
        pairs, _ = hits(name, d)
        if pairs:
            rows.append({'distance': round(d, 4), 'pairs': [list(p) for p in pairs]})
        d += .005
    # depth at the central failing pose: offender vertices inside the posed car-part bounds (car-local, scaled)
    pairs, m = hits(name, args.around)
    root, v, f, bn = cars[name]
    depth = []
    for car_part, det in sorted({p for p in pairs}):
        idx = [i for i, b in enumerate(bn) if b == car_part]
        loc = [Matrix.Diagonal((*root.scale, 1)).to_3x3() @ v[f[i][k]] for i in idx for k in range(3)]
        lo = [min(p[k] for p in loc) for k in range(3)]
        hi = [max(p[k] for p in loc) for k in range(3)]
        rigid = Matrix.Translation(m.translation) @ m.to_quaternion().to_matrix().to_4x4()
        rinv = rigid.inverted()
        inside = []
        for p in detail[det][0]:
            q = rinv @ p
            if all(lo[k] <= q[k] <= hi[k] for k in range(3)):
                inside.append({'world': [round(x, 4) for x in p], 'car_local': [round(x, 4) for x in q],
                               'depth_into_box': round(min(min(q[k] - lo[k], hi[k] - q[k]) for k in range(3)), 4)})
        dvv = detail[det][0]
        depth.append({'car_part': car_part, 'detail_object': det,
                      'car_part_local_box': [[round(x, 4) for x in lo], [round(x, 4) for x in hi]],
                      'detail_world_bounds': [[round(min(p[k] for p in dvv), 4) for k in range(3)],
                                              [round(max(p[k] for p in dvv), 4) for k in range(3)]],
                      'detail_vertices_inside_part_box': inside})
    # 4x density over the whole loop against detail only
    dense = []
    for k in range(4800):
        d = L * k / 4800
        pairs, _ = hits(name, d)
        if pairs:
            dense.append({'distance': round(d, 4), 'pairs': [list(p) for p in pairs]})
    out['cars'][name] = {'fine_sweep_hits': rows, 'at_around': depth, 'dense_4800_detail_hits': dense}
    print('CAR', name, 'fine', len(rows), 'dense', len(dense), flush=True)
args.out.write_text(json.dumps(out, indent=1))
print('RAIL_DIAG_DONE')
