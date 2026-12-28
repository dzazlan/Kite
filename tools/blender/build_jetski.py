"""Makes world/data/jetski.glb: a light jet ski for the game out of a detailed one.

Source: "2012 Sea-Doo GTI SE 130" by boatusfoundation, https://sketchfab.com/3d-models/2012-sea-doo-gti-se-130-d7b3e903d7dc43a694720bd347f4fadf , CC BY 4.0.
Changed here: 108,000 triangles made about 30,000, the pictures replaced by one colour per part, the registration number left out, the handlebar a part of its own.

    python3 tools/blender/build_jetski.py <folder of the unpacked download> world/data/jetski.glb        (needs bpy, numpy and Pillow)

In the game: x to the left, y up from the water line, z to the bow, metres. Two meshes: Body, and Bar, which has its origin in the steering column.
"""
import bpy, sys, json, struct, math
import numpy as np
from PIL import Image
SRC, OUT = sys.argv[1:3]
DRAUGHT = .08                      # how deep the keel lies in the water (m)
COLUMN = (0, -.365, 1.000)         # Blender's frame: what the handlebar turns about
SHARP = math.radians(38)
# where a corner of the picture has about this colour (sRGB), the part gets this one, with this roughness and metalness
LOOK = [((190, 20, 34), (196, 16, 28), .24, 0), ((29, 29, 29), (24, 25, 28), .62, 0), ((240, 240, 240), (236, 238, 238), .34, 0), ((234, 234, 234), (236, 238, 238), .34, 0),
        ((201, 201, 201), (150, 154, 158), .30, .9), ((114, 125, 114), (30, 32, 36), .42, 0), ((75, 155, 64), (70, 160, 60), .5, 0), ((176, 176, 176), (120, 124, 128), .4, .5)]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=f'{SRC}/source/Sea Doo.fbx')
src = next(o for o in bpy.data.objects if o.type == 'MESH')
names = [s.material.name for s in src.material_slots]
pics = {n: np.asarray(Image.open(f'{SRC}/textures/{f}_D.tga.png').convert('RGB')) for n, f in (('Base', 'Base_Other_02'), ('Foot', 'Foot_Pads_Other_01'))}
me = src.data
uv = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2) % 1.0
ref = np.array([l[0] for l in LOOK], float)
kinds = []
for p in me.polygons:
    pic = pics.get(names[p.material_index][:4])
    if pic is None: kinds.append(1); continue
    u, v = uv[list(p.loop_indices)].mean(0); h, w, _ = pic.shape
    c = pic[min(h - 1, int((1 - v) * h)), min(w - 1, int(u * w))].astype(float)
    kinds.append(int(((ref - c) ** 2).sum(1).argmin()))
glass = {i for i, n in enumerate(names) if n in ('Mirror', 'Glass')}
drop = {i for i, n in enumerate(names) if n == 'Registration'}

# into its parts: what hangs together
par = list(range(len(me.vertices)))
def root(a):
    while par[a] != a: par[a] = par[par[a]]; a = par[a]
    return a
for e in me.edges:
    a, b = map(root, e.vertices); par[a] = b
co = np.array([src.matrix_world @ v.co for v in me.vertices])
parts = {}
for i, p in enumerate(me.polygons):
    if p.material_index not in drop: parts.setdefault(root(p.vertices[0]), []).append(i)
def wanted(n, size):               # triangles a part keeps: small ones few, large ones most
    return max(12, min(n, 30 + n * .07 + 560 * size))
groups = {'Body': [], 'Bar': []}
for faces in parts.values():
    vs = sorted({v for f in faces for v in me.polygons[f].vertices}); at = {v: i for i, v in enumerate(vs)}; P = co[vs]
    lo, hi = P.min(0), P.max(0); size = float(np.linalg.norm(hi - lo))
    m = bpy.data.meshes.new('p'); m.from_pydata(P.tolist(), [], [[at[v] for v in me.polygons[f].vertices] for f in faces])
    for k in range(len(LOOK) + 1): m.materials.append(bpy.data.materials.get(f'k{k}') or bpy.data.materials.new(f'k{k}'))
    for q, f in zip(m.polygons, faces): q.material_index = len(LOOK) if me.polygons[f].material_index in glass else kinds[f]
    o = bpy.data.objects.new('p', m); bpy.context.scene.collection.objects.link(o)
    n = sum(len(q.vertices) - 2 for q in m.polygons); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, wanted(n, size) / n)
    bar = lo[2] > .87 and lo[1] > -.50 and hi[1] < -.10
    groups['Bar' if bar else 'Body'].append(o)

deps = bpy.context.evaluated_depsgraph_get()
def mesh_of(objs, origin):
    P, N, C, R, I = [], [], [], [], []; seen = {}
    for o in objs:
        m = o.evaluated_get(deps).to_mesh(); m.calc_loop_triangles(); V = np.array([v.co for v in m.vertices])
        fn = []; at = {}
        for t in m.loop_triangles:
            a, b, c = V[list(t.vertices)]; x = np.cross(b - a, c - a); fn.append(x)
            for v in t.vertices: at.setdefault(v, []).append(len(fn) - 1)
        un = [x / (np.linalg.norm(x) or 1) for x in fn]
        for i, t in enumerate(m.loop_triangles):
            if np.linalg.norm(fn[i]) < 1e-10: continue
            k = t.material_index; col, rm = ((14, 16, 20), (.04, .0)) if k == len(LOOK) else (LOOK[k][1], LOOK[k][2:])
            for v in t.vertices:
                n = sum((fn[j] for j in at[v] if un[j] @ un[i] > math.cos(SHARP)), np.zeros(3)); n = n / (np.linalg.norm(n) or 1); p = V[v] - origin
                key = (*(round(x * 1e4) for x in p), *(round(x * 24) for x in n), k)
                if key not in seen: seen[key] = len(P); P.append((p[0], p[2], -p[1])); N.append((n[0], n[2], -n[1])); C.append(col); R.append(rm)
                I.append(seen[key])
        o.evaluated_get(deps).to_mesh_clear()
    return [np.array(a) for a in (P, N, C, R, I)]

bin_, views, acc, meshes, nodes = b'', [], [], [], []
def put(a, n, comp, typ, norm, target, stride=None, **more):
    global bin_
    bin_ += b'\0' * (-len(bin_) % 4); views.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': a.nbytes, 'target': target, **({'byteStride': stride} if stride else {})}); bin_ += a.tobytes()
    acc.append({'bufferView': len(views) - 1, 'componentType': comp, 'count': n, 'type': typ, **({'normalized': True} if norm else {}), **more}); return len(acc) - 1
def pad(a, t): return np.concatenate([a, np.zeros((len(a), 1))], 1).astype(t)
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
for name, objs in groups.items():
    org = np.array(COLUMN if name == 'Bar' else (0, 0, DRAUGHT)); P, N, C, R, I = mesh_of(objs, org); n = len(P); s = float(abs(P).max()); q = np.round(P / s * 32767)
    a = {'POSITION': put(pad(q, '<i2'), n, 5122, 'VEC3', True, 34962, 8, min=q.min(0).astype(int).tolist(), max=q.max(0).astype(int).tolist()),
         'NORMAL': put(pad(np.round(N * 127), 'i1'), n, 5120, 'VEC3', True, 34962, 4),
         'COLOR_0': put(np.concatenate([np.round(lin(C / 255.) * 65535), np.full((n, 1), 65535)], 1).astype('<u2'), n, 5123, 'VEC4', True, 34962, 8),
         '_RM': put(np.concatenate([np.round(R * 255), np.zeros((n, 2))], 1).astype('u1'), n, 5121, 'VEC2', True, 34962, 4)}
    ix = put(I.astype('<u2' if n < 65536 else '<u4'), len(I), 5123 if n < 65536 else 5125, 'SCALAR', False, 34963)
    meshes.append({'name': name, 'primitives': [{'attributes': a, 'indices': ix, 'material': 0}]}); nodes.append({'name': name, 'mesh': len(meshes) - 1, 'scale': [s] * 3})
    print(name, len(objs), 'parts', n, 'points', len(I) // 3, 'triangles', P.min(0).round(3), P.max(0).round(3))
nodes[1]['translation'] = [COLUMN[0], round(COLUMN[2] - DRAUGHT, 4), -COLUMN[1]]
bin_ += b'\0' * (-len(bin_) % 4)
js = json.dumps({'asset': {'version': '2.0', 'copyright': '"2012 Sea-Doo GTI SE 130" by boatusfoundation (Sketchfab), CC BY 4.0, changed'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
    'scene': 0, 'scenes': [{'nodes': [0, 1]}], 'nodes': nodes, 'meshes': meshes, 'materials': [{'name': 'Jet ski', 'doubleSided': True}], 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(bin_)}]}, separators=(',', ':')).encode()
js += b' ' * (-len(js) % 4)
open(OUT, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bin_)
