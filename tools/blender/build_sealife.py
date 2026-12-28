"""Makes world/data/sealife.glb: the animals and corals of the game, light enough for a phone, out of detailed ones.

    python3 tools/blender/build_sealife.py <folder of the unpacked downloads> world/data/sealife.glb        (needs bpy, numpy and Pillow)

Sources, all from Sketchfab, see README for the links:
  Dolphin    "Dolphin - animated - marine mammals series" by nolanfa, CC BY 4.0
  Turtle     "Sea Turtle Lowpoly Animated" by kenchoo, CC BY 4.0, after "Sea turtle" by C.J. Goldman, CC BY 4.0
  Eagle      "Eagle_Ray_fbx" by Minambiente_Col, CC BY 4.0
  Sting      "Common Stingray" by ianchrisjohn, CC BY 4.0
  Branch     "Acropora cervicornis" by the Smithsonian, CC0
  Brain      "Brain Coral" by wattinstitution, CC BY 4.0
  Finger     "Acropora digitifera A001" by renataferrari, CC BY 4.0
  Manta      made here
Changed here: far fewer triangles, one colour per point instead of pictures, real sizes, no skeletons (world/sealife.js moves them).

In the game: x to the left, y up, z to the nose, metres. The colour's fourth number says what moves: for the turtle over .5 a front flipper, under .5 a hind one.
"""
import bpy, sys, json, struct
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
SRC, OUT = sys.argv[1:3]
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
clear = lambda: bpy.ops.wm.read_factory_settings(use_empty=True)

def picture(path, side):                      # as fine as the points lie, and no finer
    im = Image.open(f'{SRC}/{path}').convert('RGB'); im.draft('RGB', (side * 2, side * 2)); return np.asarray(im.resize((side, side), Image.BOX)) / 255.

def alone(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o

def light(o, tris):
    """fewer triangles; doubles welded first, so that no seam opens"""
    alone(o); o.animation_data_clear()
    for m in list(o.modifiers): o.modifiers.remove(m)
    if o.data.shape_keys: o.shape_key_clear()
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=max(o.dimensions) / max(o.matrix_world.to_scale()) * 1e-5); bpy.ops.object.mode_set(mode='OBJECT')
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > tris: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = tris / n; bpy.ops.object.modifier_apply(modifier='d')
    return o

def arrays(o, pic, weight=None, axes=None):
    """places, normals, colours and triangles; a point on a seam of the picture takes the mean of its corners"""
    m = o.data; m.calc_loop_triangles(); M = np.array(o.matrix_world); n = len(m.vertices)
    V = np.empty(n * 3); m.vertices.foreach_get('co', V); V = V.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
    I = np.empty(len(m.loop_triangles) * 3, int); m.loop_triangles.foreach_get('vertices', I); I = I.reshape(-1, 3)
    if np.linalg.det(M[:3, :3]) < 0: I = I[:, ::-1]
    W = np.full(n, .5)
    if weight:
        names = [g.name for g in o.vertex_groups]
        for v in m.vertices:
            for g in v.groups: W[v.index] += weight(names[g.group]) * g.weight
    C = np.ones((n, 3)) * .5
    if pic is not None:
        L = np.empty(len(m.loops), int); m.loops.foreach_get('vertex_index', L); uv = np.empty(len(L) * 2); m.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2) % 1.
        h, w, _ = pic.shape; c = lin(pic[np.minimum(h - 1, ((1 - uv[:, 1]) * h).astype(int)), np.minimum(w - 1, (uv[:, 0] * w).astype(int))])
        ink = (c.sum(1) > .012) + 1e-3; S = np.zeros((n, 3)); np.add.at(S, L, c * ink[:, None]); C = S / np.maximum(1e-9, np.bincount(L, ink, minlength=n))[:, None]      # the black between the pieces of a picture does not count
    P = V @ np.array(axes, float).T
    if np.linalg.det(np.array(axes, float)) < 0: I = I[:, ::-1]
    return P, C, W, I

def normals(P, I):
    f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); N = np.zeros_like(P)
    for k in range(3): np.add.at(N, I[:, k], f)
    return N / np.maximum(1e-12, np.linalg.norm(N, axis=1))[:, None]

def meshes(): return [o for o in bpy.data.objects if o.type == 'MESH']
def sized(P, axis, size): lo, hi = P.min(0), P.max(0); return (P - (lo + hi) / 2) * (size / (hi - lo)[axis])
out = {}

# ---- dolphin, 2 m: nose at -y
bpy.ops.wm.open_mainfile(filepath=f'{SRC}/dolphin/source/Sketchfab_2018_04_26_07_56_43.blend', load_ui=False, use_scripts=False)
o = bpy.data.objects['Dolphin']; P, C, W, I = arrays(light(o, 4000), picture('dolphin/textures/tex-delphinidae.png', 256), None, [(1, 0, 0), (0, 0, 1), (0, -1, 0)])
out['Dolphin'] = (sized(P, 2, 2.0), C, W, I)

# ---- turtle, 1 m from nose to tail: nose at +x
clear(); bpy.ops.import_scene.gltf(filepath=f'{SRC}/turtle/source/sea turtle lowpoly.glb')
o = max(meshes(), key=lambda q: len(q.data.polygons))
for a in bpy.data.objects:
    if a.type == 'ARMATURE': a.data.pose_position = 'REST'
def part(n):
    if n.startswith('LegFnt'): return .5 * min(1, (int(n[6:8]) - 1) / 3)
    if n.startswith('LegBk') and n[5:7].isdigit(): return -.5 * min(1, int(n[5:7]) / 3)
    return 0
P, C, W, I = arrays(light(o, 9000), picture('turtle/textures/Image_1_3.png', 512)[::-1], part, [(0, 1, 0), (0, 0, 1), (1, 0, 0)])
out['Turtle'] = (sized(P, 2, 1.0), C, W, I)

# ---- spotted eagle ray, 1.6 m from wing tip to wing tip: nose at -y
clear(); bpy.ops.import_scene.fbx(filepath=f'{SRC}/eagle/x/Eagle_Ray_fbx/Eagle_Ray.FBX')
o = max(meshes(), key=lambda q: len(q.data.polygons)); P, C, W, I = arrays(light(o, 6500), picture('eagle/textures/Eagle_Ray_diffuse.png', 512), None, [(1, 0, 0), (0, 0, 1), (0, -1, 0)])
out['Eagle'] = (sized(P, 0, 1.6), C, W, I)

# ---- stingray, 1.1 m wide: nose at -y. The one in the file lives in Europe; in a Maldivian lagoon it is the pink whipray, a greyish pink one
clear(); bpy.ops.wm.obj_import(filepath=f'{SRC}/sting/x/Common_Stingray/Common_Stingray_02.obj')
o = max(meshes(), key=lambda q: len(q.data.polygons)); P, C, W, I = arrays(light(o, 4500), picture('sting/textures/Common_Stingray_BaseColor.tga.png', 256), None, [(1, 0, 0), (0, 0, 1), (0, -1, 0)])
out['Sting'] = (P, C, W, I)

# ---- corals: z is up in all of them once they are read
def coral(name, path, load, side, tris, size, axes=((1, 0, 0), (0, 0, 1), (0, -1, 0))):
    clear(); load(f'{SRC}/{path}'); o = max(meshes(), key=lambda q: len(q.data.polygons)); alone(o)
    pic = picture(side, 512) if side else None
    P, C, W, I = arrays(light(o, tris), pic, None, axes); out[name] = (P, C, W, I, size)
gl = lambda p: bpy.ops.import_scene.gltf(filepath=p)
ob = lambda p: bpy.ops.wm.obj_import(filepath=p)
import glob, os
def find(folder, *ends): return next(os.path.relpath(p, SRC) for p in sorted(glob.glob(f'{SRC}/{folder}/**/*', recursive=True)) if p.lower().endswith(ends))
coral('Branch', find('cervi', '.gltf'), gl, None, 2600, .9)
coral('Brain', find('brain', '.obj'), ob, find('brain', 'basecolor.png'), 1500, 1.0)
def colony(p):
    """the scan is a piece of reef with a measuring cube on it: only the one colony is kept, and stood upright"""
    ob(p); o = max(meshes(), key=lambda q: len(q.data.polygons)); m = o.data; n = len(m.vertices); V = np.empty(n * 3); m.vertices.foreach_get('co', V); V = V.reshape(-1, 3) @ np.array(o.matrix_world)[:3, :3].T
    c = V.mean(0); _, F = np.linalg.eigh(np.cov((V - c)[::20].T)); Q = (V - c) @ F; Q -= Q.min(0); keep = (Q[:, 0] > 4.05) & (np.hypot(Q[:, 1] - 3.64, Q[:, 2] - 9.2) < 2.45)
    m.vertices.foreach_set('select', ~keep); alone(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='VERT'); bpy.ops.object.mode_set(mode='OBJECT'); m.vertices.foreach_set('select', ~keep); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.delete(type='VERT'); bpy.ops.object.mode_set(mode='OBJECT')
    G = np.array([F[:, 1], F[:, 2], F[:, 0]]); G[1] *= np.sign(np.linalg.det(G)); n = len(m.vertices); V = np.empty(n * 3); m.vertices.foreach_get('co', V); V = V.reshape(-1, 3) @ np.array(o.matrix_world)[:3, :3].T @ G.T
    m.vertices.foreach_set('co', V.reshape(-1)); o.matrix_world = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]; m.update()
coral('Finger', find('digi', '.obj'), colony, find('digi', '.jpg'), 3200, .7)
P, C, W, I, size = out['Branch']; m = P.mean(0); up = m - P[np.linalg.norm(P - m, axis=1).argmax()]; up /= np.linalg.norm(up); x = np.cross(up, [0, 0, 1.]); x /= np.linalg.norm(x); out['Branch'] = (P @ np.array([x, up, np.cross(x, up)]).T, C, W, I, size)   # the broken foot points down

# ---- manta: a reef manta, 3.2 m from tip to tip, drawn here. s runs from the middle (0) to the wing tip (1), t from the front edge (0) to the back edge (1)
def manta(ns=22, nt=16):
    P, C, W, I = [], [], [], []
    lead = lambda s: np.interp(s, [0, .10, .16, .30, .55, .80, .93, 1], [.70, .70, .66, .54, .30, -.04, -.30, -.52])
    back = lambda s: np.interp(s, [0, .08, .18, .35, .55, .75, .90, 1], [-.72, -.70, -.58, -.44, -.36, -.40, -.50, -.56])
    thick = lambda s, t: (.165 * np.exp(-(s / .22) ** 2) + .052 * (1 - s) + .004) * np.clip(np.sin(np.pi * np.clip(t, 0, 1) ** .62), 0, None) ** .75
    def sheet(top):
        o = len(P)
        for i in range(-ns, ns + 1):
            s = abs(i) / ns
            for j in range(nt + 1):
                t = j / nt; z = lead(s) + (back(s) - lead(s)) * t; h = thick(s, t); P.append((1.6 * i / ns, h if top else -h * .62, z))
                if top:                    # black, with the two pale shoulder patches that run back from the mouth, and pale wing tips
                    a = np.exp(-(((t - .20 - .32 * s) / .070) ** 2)) * np.clip((s - .10) / .08, 0, 1) * np.clip((.60 - s) / .22, 0, 1); b = np.clip((s - .93) / .07, 0, 1) * .35; k = max(a * .85, b)
                    C.append(np.array([.012, .015, .020]) * (1 - k) + np.array([.50, .53, .55]) * k)
                else:                      # white below, grey along the back edge
                    k = np.clip((t - .72) / .2, 0, 1) * np.clip((s - .25) / .3, 0, 1) * .8 + .5 * np.clip((s - .9) / .1, 0, 1); k = max(k, float(t < .04 or t > .93 or s > .95)); C.append(np.array([.72, .74, .75]) * (1 - k) + np.array([.05, .055, .06]) * k)
                W.append(.5)
        for i in range(2 * ns):
            for j in range(nt):
                a = o + i * (nt + 1) + j; b = a + nt + 1; q = [(a, b, a + 1), (b, b + 1, a + 1)]; I.extend(q if not top else [t[::-1] for t in q])
    sheet(True); sheet(False)
    def tube(path, rx, ry, col, n=8):
        o = len(P)
        for (x, y, z), a, b in zip(path, rx, ry):
            for k in range(n): f = 2 * np.pi * k / n; P.append((x + a * np.cos(f), y + b * np.sin(f), z)); C.append(np.array(col)); W.append(.5)
        for i in range(len(path) - 1):
            for k in range(n): a = o + i * n + k; b = o + i * n + (k + 1) % n; I.extend([(a, a + n, b), (b, a + n, b + n)])
    for g in (1, -1): tube([(g * .235, .00, .60), (g * .250, -.01, .74), (g * .235, -.05, .88), (g * .205, -.10, .97), (g * .19, -.13, .99)], [.030, .030, .026, .018, .002], [.070, .085, .075, .045, .003], (.03, .035, .04))
    tube([(0, .03, -.62), (0, .03, -.90), (0, .02, -1.35), (0, .01, -1.75)], [.030, .014, .009, .003], [.030, .014, .009, .003], (.012, .014, .018), 5)
    tube([(0, .05, -.56), (0, .11, -.66), (0, .12, -.72), (0, .06, -.74)], [.012, .010, .006, .004], [.03, .045, .03, .01], (.012, .014, .018), 6)
    return np.array(P), np.array(C), np.array(W), np.array(I)
out['Manta'] = manta()

# ---- the last touches: sizes, colours, which way up
def two(name, back, belly, keep=.5, side=None):
    """dark above, pale below, as nearly everything that swims; keep: how much of the picture's own light and dark stays"""
    P, C, W, I = out[name]; n = normals(P, I)[:, 1:2]; g = C.mean(1, keepdims=True); up = np.clip(n * 1.6 + .5, 0, 1); c = np.array(back) * up + np.array(belly) * (1 - up)
    if side: c = c + (np.array(side) - c) * np.exp(-(n / .45) ** 2)
    out[name] = (P, c * np.clip(g / g.mean(), .4, 1.6) ** keep, W, I)
P, C, W, I = out['Finger'][:4]; root = np.arange(len(P))      # loose scraps of the scan go
for _ in range(400):
    low = np.minimum.reduceat(root[I].min(1)[np.argsort(I.reshape(-1), kind='stable') // 3], np.r_[0, np.cumsum(np.bincount(I.reshape(-1), minlength=len(P)))[:-1]].clip(0, I.size - 1)); new = np.minimum(root, np.where(np.bincount(I.reshape(-1), minlength=len(P)) > 0, low, root))
    if (new == root).all(): break
    root = new
out['Finger'] = (P, C, W, I[root[I[:, 0]] == np.bincount(root[I[:, 0]]).argmax()], out['Finger'][4])
P, C, W, I = out['Dolphin']; up = np.clip((P[:, 1:2] + .02) / .13 + .5, 0, 1); fin = (abs(P[:, 0:1]) > .15) | (P[:, 2:3] < -.70) | (P[:, 1:2] > .13); up = np.where(fin, 1, up)      # three tones, as a spinner has; all fins dark
C = np.array([.38, .38, .37]) * np.clip(1 - 2 * up, 0, 1) + np.array([.110, .122, .135]) * (1 - abs(2 * up - 1)) + np.array([.034, .040, .050]) * np.clip(2 * up - 1, 0, 1); out['Dolphin'] = (P, C, W, I)
two('Eagle', (.030, .034, .040), (.66, .67, .66), .12)      # its white spots are drawn by world/sealife.js
P, C, W, I = out['Sting']; out['Sting'] = (sized(P, 0, 1.1), C, W, I)
g = out['Sting'][1].mean(1, keepdims=True); up = np.clip(normals(out['Sting'][0], I)[:, 1:2] * 2 + .5, 0, 1); out['Sting'] = (out['Sting'][0], np.clip(g / g.mean(), .35, 1.7) * (np.array([.31, .225, .190]) * up + np.array([.55, .50, .47]) * (1 - up)), W, I)
for k in ('Branch', 'Brain', 'Finger'):
    P, C, W, I, size = out[k]; P = sized(P, 0, 1) * size / max(np.ptp(P[:, 0]), np.ptp(P[:, 2])) * np.ptp(P[:, 0]); P[:, 1] -= P[:, 1].min(); h = P[:, 1:2] / P[:, 1].max(); g = C.mean(1, keepdims=True); g = np.clip(g / g.mean(), .6, 1.5)
    # brown and gold in life, from the algae inside them; the tips that grow are pale, the foot lies in shade
    low, high = {'Branch': ((.12, .085, .045), (.42, .36, .27)), 'Brain': ((.10, .095, .045), (.24, .22, .10)), 'Finger': ((.10, .080, .055), (.34, .27, .24))}[k]
    out[k] = (P, g * (np.array(low) * (1 - h ** 1.5) + np.array(high) * h ** 1.5) * (.35 + .65 * np.clip(h * 2.2, 0, 1)), W, I)

bin_, views, acc, mesh, nodes = b'', [], [], [], []
def put(a, n, comp, typ, norm, target, stride=None, **more):
    global bin_
    bin_ += b'\0' * (-len(bin_) % 4); views.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': a.nbytes, 'target': target, **({'byteStride': stride} if stride else {})}); bin_ += a.tobytes()
    acc.append({'bufferView': len(views) - 1, 'componentType': comp, 'count': n, 'type': typ, **({'normalized': True} if norm else {}), **more}); return len(acc) - 1
def pad(a, t): return np.concatenate([a, np.zeros((len(a), 1))], 1).astype(t)
for name in ('Dolphin', 'Turtle', 'Eagle', 'Sting', 'Manta', 'Branch', 'Brain', 'Finger'):
    P, C, W, I = out[name]; N = normals(P, I); used = np.unique(I); at = np.zeros(len(P), int); at[used] = np.arange(len(used)); P, C, W, N, I = P[used], C[used], W[used], N[used], at[I]
    n = len(P); s = float(abs(P).max()); q = np.round(P / s * 32767); a = {'POSITION': put(pad(q, '<i2'), n, 5122, 'VEC3', True, 34962, 8, min=q.min(0).astype(int).tolist(), max=q.max(0).astype(int).tolist()),
        'NORMAL': put(pad(np.round(N * 127), 'i1'), n, 5120, 'VEC3', True, 34962, 4), 'COLOR_0': put(np.round(np.clip(np.concatenate([C, W[:, None]], 1), 0, 1) * 65535).astype('<u2'), n, 5123, 'VEC4', True, 34962, 8)}
    mesh.append({'name': name, 'primitives': [{'attributes': a, 'indices': put(I.astype('<u2').reshape(-1), I.size, 5123, 'SCALAR', False, 34963), 'material': 0}]}); nodes.append({'name': name, 'mesh': len(mesh) - 1, 'scale': [s] * 3})
    print(name, n, 'points', len(I), 'triangles', P.min(0).round(2), P.max(0).round(2), 'colour', C.mean(0).round(3))
bin_ += b'\0' * (-len(bin_) % 4)
js = json.dumps({'asset': {'version': '2.0', 'copyright': 'After models by nolanfa, kenchoo, C.J. Goldman, Minambiente_Col, ianchrisjohn, wattinstitution, renataferrari (Sketchfab, CC BY 4.0) and the Smithsonian (CC0), changed'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
    'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': mesh, 'materials': [{'name': 'Sea life', 'doubleSided': True}], 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(bin_)}]}, separators=(',', ':')).encode()
js += b' ' * (-len(js) % 4)
open(OUT, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bin_)
