"""Writes meshes as one small .glb: places, normals and one colour per point, no pictures. Used by build_sealife.py and build_reef.py."""
import json, struct
import numpy as np

def normals(P, I):
    f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); N = np.zeros_like(P)
    for k in range(3): np.add.at(N, I[:, k], f)
    return N / np.maximum(1e-12, np.linalg.norm(N, axis=1))[:, None]

def write(path, shapes, material, **asset):
    """shapes: {name: (places, colours linear 0 to 1, fourth number of the colour, triangles)}, metres, x to the left, y up, z to the nose"""
    bin_, views, acc, mesh, nodes = b'', [], [], [], []
    def put(a, n, comp, typ, norm, target, stride=None, **more):
        nonlocal bin_
        bin_ += b'\0' * (-len(bin_) % 4); views.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': a.nbytes, 'target': target, **({'byteStride': stride} if stride else {})}); bin_ += a.tobytes()
        acc.append({'bufferView': len(views) - 1, 'componentType': comp, 'count': n, 'type': typ, **({'normalized': True} if norm else {}), **more}); return len(acc) - 1
    def pad(a, t): return np.concatenate([a, np.zeros((len(a), 1))], 1).astype(t)
    for name, (P, C, W, I) in shapes.items():
        N = normals(P, I); used = np.unique(I); at = np.zeros(len(P), int); at[used] = np.arange(len(used)); P, C, W, N, I = P[used], C[used], W[used], N[used], at[I]
        n = len(P); s = float(abs(P).max()); q = np.round(P / s * 32767); a = {'POSITION': put(pad(q, '<i2'), n, 5122, 'VEC3', True, 34962, 8, min=q.min(0).astype(int).tolist(), max=q.max(0).astype(int).tolist()),
            'NORMAL': put(pad(np.round(N * 127), 'i1'), n, 5120, 'VEC3', True, 34962, 4), 'COLOR_0': put(np.round(np.clip(np.concatenate([C, W[:, None]], 1), 0, 1) * 65535).astype('<u2'), n, 5123, 'VEC4', True, 34962, 8)}
        mesh.append({'name': name, 'primitives': [{'attributes': a, 'indices': put(I.astype('<u2').reshape(-1), I.size, 5123, 'SCALAR', False, 34963), 'material': 0}]}); nodes.append({'name': name, 'mesh': len(mesh) - 1, 'scale': [s] * 3})
        print(name, n, 'points', len(I), 'triangles', P.min(0).round(2), P.max(0).round(2), 'colour', C.mean(0).round(3))
    bin_ += b'\0' * (-len(bin_) % 4)
    js = json.dumps({'asset': {'version': '2.0', **asset}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
        'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': mesh, 'materials': [{'name': material, 'doubleSided': True}], 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(bin_)}]}, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bin_)
