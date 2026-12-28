#!/usr/bin/env python3
"""Cuts Shaviyani Atoll out of the Lyzal Air map and writes it to world/.

    python3 tools/cut-map.py <Lyzal Air checkout>

Lyzal Air is only read. Coordinates stay those of Lyzal Air (metres, X east, Z south, zero at
Velana), so a place has the same numbers in both games. Needs Pillow and numpy.
"""
import io, json, math, re, shutil, struct, sys, zlib
from pathlib import Path
import numpy as np
from PIL import Image

# The cut, clockwise from the north-west: 5 deg 58' N to 6 deg 30' N. Every edge runs through open water.
# The step in the south-west leaves out Alifushi (Raa), the south-east corner Henbadhoo and Kendhikulhudhoo (Noonu).
CUT = [(-77000, -255700), (-18900, -255700), (-18900, -195750), (-58000, -195750), (-58000, -204000), (-77000, -204000)]
FEATHER = 300                                   # metres over which the sea colour is blended outside the cut
LEVELS = {'t': 10, 'm': 40, 'o': 160}           # metres a pixel
TP, TILE = 1024, 10240
SEA = np.array([24, 40, 57], np.float32)        # open sea as the tiles have it

ENGINE = '''chart.js folk.js isles-boats.js isles-build.js isles-data.js isles-dock.js isles-folk.js isles-geo.js isles-life.js
isles-plants.js isles-villa.js isles-work.js isles.js colour-preview-post.js weather-preview-core.js kitesurfers.js lean.js
pack.js sea-creatures.js sea-glsl.js sea-wake.js sea.js sky.js ui-map.js ui-tone.js weather-preview-puddles.js
glsl assets/sky lib assets/folk.json
assets/life/creatures.json assets/life/creatures.bin assets/life/ray.webp assets/life/kitesurfer.json assets/life/kitesurfer.bin'''.split()
PACKED = ('assets/folk.bin', 'assets/sky/', 'assets/isles/leaf', 'assets/isles/mats', 'assets/sea/')
# changes to the copied engine: (file, old, new)
PATCH = [
    # the shark model may not be used commercially, so it stays behind
    ('sea-creatures.js', ",shark:{n:4,size:[1.1,2.3],v:[.7,1.4],beat:.85,deep:[.75,9],turn:.45}};", '};'),
    # the second kitesurfing lagoon is at Hulhumale, outside the cut
    ('kitesurfers.js', "{name:'Hulhumalé',X:1948,Z:-2500,h:.265,L:430,W:125},", ''),
    # two more lagoons, so that there is one with clean wind and an island behind it whichever way it blows
    ('kitesurfers.js', "X:-26290,Z:-218130,h:-.02,L:470,W:245}", "X:-26290,Z:-218130,h:-.02,L:470,W:245},{name:'West wind',X:-26600,Z:-219650,h:0,L:400,W:190},{name:'North wind',X:-26650,Z:-218860,h:PI/2,L:400,W:150}"),
    # the wind is felt where the player is, weaker behind an island: api.lee(X, Z) says how much is left. The others always keep a breeze to ride on
    ('kitesurfers.js', "const w=ctx.m.sky.wind(spot.X,8,spot.Z,wv),s=hypot(w.x,w.z),h=", "const w=ctx.m.sky.wind((me||spot).X,8,(me||spot).Z,wv),s=hypot(w.x,w.z)*(me&&api.lee?api.lee(me.X,me.Z):1),h="),
    ('kitesurfers.js', "clamp(s,5.6,13)", "clamp(s,me?.5:5.6,me?19:13)"),
    # the player's rules are in rider.js: api.rules = {pilot, touch}, and api.tools is what they need from here
    ('kitesurfers.js', "=pilot(r,dt,gust", "=(api.rules?.pilot||pilot)(r,dt,gust"),
    ('kitesurfers.js', "if(r.me)touch(r,sea)", "if(r.me)(api.rules?.touch||touch)(r,sea)"),
    ('kitesurfers.js', "api.trick=trick;", "api.trick=trick;api.tools={wind:()=>[wdir,wspd],axis,wet,pfit,burst,hit:(X,Y,Z)=>ctx.m.isles?.hit?.(X,Y,Z),riders:()=>riders};"),
    # a kite that loops is faster (rider.kv, rad/s), one in the water lies lower (rider.low), and kites have sizes (rider.size, m2; the model is 9)
    ('kitesurfers.js', "v*2.1),l=len(want),m=1.05;", "v*(r.kv>2?7:2.1)),l=len(want),m=r.kv||1.05;"),
    ('kitesurfers.js', "min(1,dt*3.2);r.D[i]", "min(1,dt*(r.kv>2?10:3.2));r.D[i]"),
    ('kitesurfers.js', "if(r.D[1]<.16){r.D[1]=.16;", "if(r.D[1]<(r.low??.16)){r.D[1]=r.low??.16;"),
    ('kitesurfers.js', "y=unit(add(r.D,f,-dot(r.D,f))),X=cross(y,f);", "y=unit(add(r.D,f,-dot(r.D,f))),X=cross(y,f);if(r.size)for(const q of[X,y,f])for(let i=0;i<3;i++)q[i]*=sqrt(r.size/9);"),
    # board off: the board goes up and to the side in his hand (rider.bo, 0 to 1), the feet stay where they are
    ('kitesurfers.js', "set(18,BR,[0,0,0],[0,0,0]);", "const Bo=r.bo>.01?mul(BR,[(r.side>0?1:-1)*.34*r.bo,.42*r.bo,-.34*r.bo]):[0,0,0];set(18,BR,[0,0,0],Bo);"),
    ('kitesurfers.js', "o=mul(BR,[g*.46,.04,-.12]);", "o=add(mul(BR,[g*.46,.04,-.12]),Bo);"),
    # after a change of the wind: start over at the next chance
    ('kitesurfers.js', "api.ride=ride;", "api.reset=()=>{leave();spot=null;riders=[];wait=0};api.ride=ride;"),
]


def inside(x, z):
    """works for numbers and for numpy arrays"""
    r = np.zeros(np.broadcast(x, z).shape, bool)
    for (x0, z0), (x1, z1) in zip(CUT, CUT[1:] + CUT[:1]):
        if z0 != z1:
            r ^= ((z0 > z) != (z1 > z)) & (x < (x1 - x0) * (z - z0) / (z1 - z0) + x0)
    return r


def distance(x, z):
    d = np.full(np.broadcast(x, z).shape, 1e12)
    for (x0, z0), (x1, z1) in zip(CUT, CUT[1:] + CUT[:1]):
        dx, dz = x1 - x0, z1 - z0
        t = np.clip(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz), 0, 1)
        d = np.minimum(d, np.hypot(x - x0 - dx * t, z - z0 - dz * t))
    return d


class Source:
    """Lyzal Air's files, those in its packs too: a pack is a grey PNG whose pixels are the files, one after another."""
    def __init__(self, root):
        self.root = Path(root)
        self.list = json.loads((self.root / 'packs.json').read_text())
        self.open = {}

    def pack(self, name):
        if name not in self.open:
            f, p, data = (self.root / 'p' / f'{name}.png').read_bytes(), 8, b''
            while p < len(f):
                n, kind = struct.unpack('>I4s', f[p:p + 8])
                if kind == b'IHDR':
                    w, h = struct.unpack('>II', f[p + 8:p + 16])
                elif kind == b'IDAT':
                    data += f[p + 8:p + 8 + n]
                p += n + 12
            d = zlib.decompress(data)
            self.open[name] = b''.join(d[y * (w + 1) + 1:(y + 1) * (w + 1)] for y in range(h))
        return self.open[name]

    def __call__(self, path):
        if path in self.list:
            name, at, size, _ = self.list[path]
            return self.pack(name)[at:at + size]
        return (self.root / path).read_bytes()

    def json(self, path):
        return json.loads(self(path))


def cut_tile(data, i, j, mpp):
    """A tile is four squares under each other: colour, distance to the shore, depth, plants. None: nothing left in it."""
    size = mpp * TP
    x = (i * size + (np.arange(TP) + .5) * mpp)[None, :]
    z = (j * size + (np.arange(TP) + .5) * mpp)[:, None]
    keep = inside(x, z)
    if not keep.any():
        return None
    if keep.all():
        return data
    a = np.asarray(Image.open(io.BytesIO(data)).convert('RGB')).astype(np.float32).copy()
    shore, depth = a[TP:2 * TP, :, 0], a[2 * TP:3 * TP, :, 0]
    shallow = (shore > 6) | (depth < 235)
    if not (shallow & keep).any():
        return None
    if not (shallow & ~keep).any():
        return data                             # only open sea is cut off: the file can stay as it is
    k = np.where(keep, 0, np.clip(distance(x, z) / FEATHER, 0, 1))[..., None].astype(np.float32)
    a[:TP] += (SEA - a[:TP]) * k
    for n, sea in ((1, 0), (2, 255), (3, 0)):
        a[n * TP:(n + 1) * TP] += (sea - a[n * TP:(n + 1) * TP]) * k
    out = io.BytesIO()
    Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8)).save(out, 'WEBP', quality=90, method=6)
    return out.getvalue()


def main(root, out):
    src = Source(root)
    if out.exists():
        shutil.rmtree(out)

    def write(path, data):
        p = out / path
        p.parent.mkdir(parents=True, exist_ok=True)
        if not isinstance(data, bytes):
            data = json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode()
        p.write_bytes(data)
        return len(data)

    # satellite tiles
    index, tiles = src.json('data/tiles.json'), {}
    for k, mpp in LEVELS.items():
        tiles[k] = []
        for name in index[k]:
            i, j = map(int, name.split('_'))
            data = cut_tile(src(f'data/{k}/{name}.webp'), i, j, mpp)
            if data:
                write(f'data/{k}/{name}.webp', data)
                tiles[k].append(name)
    write('data/tiles.json', {**index, **tiles})
    here = set(tiles['t'])
    if not here:
        sys.exit('nothing is left: is the cut right?')

    # the overview picture for the map
    s = src.json('data/strip.json')
    im = Image.open(io.BytesIO(src('data/strip.webp'))).convert('RGB')
    m, xs, zs = s['mpp'], [p[0] for p in CUT], [p[1] for p in CUT]
    box = [(min(xs) - s['X0']) // m, (min(zs) - s['Z0']) // m, -((s['X0'] - max(xs)) // m), -((s['Z0'] - max(zs)) // m)]
    c = np.asarray(im.crop(box)).astype(np.float32).copy()
    X0, Z0 = s['X0'] + box[0] * m, s['Z0'] + box[1] * m
    x = (X0 + (np.arange(c.shape[1]) + .5) * m)[None, :]
    z = (Z0 + (np.arange(c.shape[0]) + .5) * m)[:, None]
    k = np.where(inside(x, z), 0, np.clip(distance(x, z) / FEATHER, 0, 1))[..., None]
    c += (np.median(c.reshape(-1, 3), 0) - c) * k
    b = io.BytesIO()
    Image.fromarray(np.clip(c + .5, 0, 255).astype(np.uint8)).save(b, 'WEBP', quality=92, method=6)
    write('data/strip.webp', b.getvalue())
    write('data/strip.json', {'X0': X0, 'Z0': Z0, 'mpp': m, 'w': c.shape[1], 'h': c.shape[0]})

    # houses: 12 bytes each, x and z in steps of 20 cm from the corner of the tile
    old, houses, blob, n = src('data/build.bin'), {}, b'', 0
    for name, (at, count) in src.json('data/build.json').items():
        i, j = map(int, name.split('_'))
        if name not in here:
            continue
        keep = []
        for q in range(at, at + count):
            r = old[q * 12:q * 12 + 12]
            u, v = struct.unpack('<HH', r[:4])
            if inside(i * TILE + u * .2, j * TILE + v * .2):
                keep.append(r)
        if keep:
            houses[name] = [n, len(keep)]
            n += len(keep)
            blob += b''.join(keep)
    write('data/build.json', houses)
    write('data/build.bin', blob)

    # piers, walks, breakwaters: whole lines, by where they begin
    lines = {}
    for name, l in src.json('data/lines.json').items():
        i, j = map(int, name.split('_'))
        keep = [q for q in l if inside(i * TILE + q['p'][0], j * TILE + q['p'][1])]
        if name in here and keep:
            lines[name] = keep
    write('data/lines.json', lines)

    # streets, pools, harbour basins: kind, width, number of points, points
    old, ways, blob = src('assets/isles/ways.bin'), {}, b''
    for name, (at, count) in src.json('assets/isles/ways.json').items():
        if name not in here:
            continue
        i, j = map(int, name.split('_'))
        start, kept = len(blob), 0
        for _ in range(count):
            size = 4 + struct.unpack_from('<H', old, at + 2)[0] * 4
            u, v = struct.unpack_from('<HH', old, at + 4)
            if inside(i * TILE + u * .2, j * TILE + v * .2):
                blob += old[at:at + size]
                kept += 1
            at += size
        if kept:
            ways[name] = [start, kept]
    write('assets/isles/ways.json', ways)
    write('assets/isles/ways.bin', blob)

    # places. all looks stay in the list: islands nobody has described draw one from it by chance, and are to look as before
    sites = [q for q in src.json('data/sites.json') if inside(q['X'], q['Z'])]
    write('data/sites.json', sites)
    runways = [q for q in src.json('data/runways.json') if inside(q['X0'], q['Z0'])]
    write('data/runways.json', runways)
    looks = src.json('data/looks.json')
    a = looks['A']
    write('data/looks.json', {**looks, 'A': [v for e in range(0, len(a), 3) if inside(a[e], a[e + 1]) for v in a[e:e + 3]]})

    # the world engine and the pictures it needs, without aircraft, airport, terminals, sounds and menus
    short = {}
    for path in ENGINE:
        p = Path(root) / path
        if not p.exists():                      # there its name has a word in front, which is left off here
            p, = Path(root).glob('*-' + path)
            short[p.name] = path
        for f in ([p] if p.is_file() else sorted(q for q in p.rglob('*') if q.is_file())):
            write(short.get(f.name) or str(f.relative_to(root)), f.read_bytes())
    for f in out.glob('*.js'):
        t = f.read_text()
        for a, b in short.items():
            t = t.replace(a, b)
        f.write_text(t)
    for path in src.list:
        if path.startswith(PACKED):
            write(path, src(path))
    for path, a, b in PATCH:
        t = (out / path).read_text()
        if t.count(a) != 1:
            sys.exit(f'{path} has changed in Lyzal Air: look at PATCH')
        (out / path).write_text(t.replace(a, b))
    write('packs.json', {})                     # nothing is packed here
    # who made what: only the groups that are still in here
    credits = [g for g in src.json('data/credits.json') if g['title'] in
               ('Satellite pictures and depth', 'Places, reefs and buildings', 'Sky and weather', 'Sea', 'Islands', 'Engine')]
    animals = [q for g in src.json('data/credits.json') for q in g['items'] if q['what'].startswith(('Eagle rays', 'Kitesurfers'))]
    credits.insert(0, {'title': 'The world', 'items': animals})
    for g in credits:
        g['items'] = [{**q, 'by': re.sub(', processed by the .*', '', q['by'])} for q in g['items'] if q['licence'] != 'own work']
    (out / 'data/credits.json').write_text(json.dumps(credits, ensure_ascii=False, indent=1) + '\n')

    size = lambda p: sum(f.stat().st_size for f in p.rglob('*') if f.is_file()) / 1e6
    print('tiles', {k: f'{len(v)} of {len(index[k])}' for k, v in tiles.items()}, '| houses', n, '| places', [q['name'] for q in sites],
          '| runways', [q['name'] for q in runways], f'| data {size(out / "data"):.1f} MB, world {size(out):.1f} MB')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]).resolve(), Path(__file__).resolve().parent.parent / 'world')
