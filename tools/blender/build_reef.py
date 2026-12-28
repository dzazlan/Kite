"""Makes world/data/reef.glb: more corals, reef fish, a reef shark and flying fish. All drawn here, after nothing but descriptions of the species.

    python3 tools/blender/build_reef.py world/data/reef.glb        (needs numpy)

x to the left, y up, z to the nose, metres. Corals stand on y = 0.
"""
import sys, os
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb import normals, write
rnd = np.random.default_rng(5); out = {}; TAU = 2 * np.pi
col = lambda *c: np.array(c, float)
mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[..., None]
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def grid(nu, nv, closed):
    """triangles of a sheet of nu rings with nv points each"""
    I = []
    for i in range(nu - 1):
        for k in range(nv if closed else nv - 1): a = i * nv + k; b = i * nv + (k + 1) % nv; I += [(a, a + nv, b), (b, a + nv, b + nv)]
    return np.array(I)
def join(*parts):
    P, C, I, o = [], [], [], 0
    for p, c, i in parts: P.append(p); C.append(np.broadcast_to(c, p.shape)); I.append(i + o); o += len(p)
    P, C, I = map(np.concatenate, (P, C, I)); return P, C, np.full(len(P), .5), I
def ball(nu, nv):
    """points of a half ball and a little below, as directions; first ring is the top"""
    th = np.linspace(0, 1.95, nu)[:, None]; ph = np.arange(nv) / nv * TAU + (np.arange(nu) % 2)[:, None] * np.pi / nv
    return np.stack([np.sin(th) * np.cos(ph), np.broadcast_to(np.cos(th), ph.shape), np.sin(th) * np.sin(ph)], -1).reshape(-1, 3), grid(nu, nv, True)
def seeds(n, low=-.2):
    k = np.arange(n) + .5; y = 1 - k / n * (1 - low); r = np.sqrt(1 - y * y); a = k * 2.39996; d = np.stack([r * np.cos(a), y, r * np.sin(a)], -1) + rnd.normal(0, .07, (n, 3)); return d / np.linalg.norm(d, axis=1)[:, None]
def lumps(D, S, wide):                         # 1 on top of a lump, 0 in the groove between
    d = np.sort(np.arccos(np.clip(D @ S.T, -1, 1)), 1); return np.clip(1 - d[:, 0] / wide, 0, 1), d[:, 1] - d[:, 0]

# ---- corals
def table():                                   # Acropora hyacinthus and its like: a flat plate on a foot
    nu, nv = 13, 40; r = np.linspace(0, 1, nu)[:, None]; a = np.arange(nv) / nv * TAU; edge = 1 + .10 * np.sin(3 * a + 1) + .07 * np.sin(5 * a) + .04 * np.sin(11 * a + 2); R = .85 * r * edge
    b = .035 * (rnd.random((nu, nv)) - .5) * (r > .05); y = .42 + .07 * r ** 2 + b; top = np.stack([R * np.cos(a), y, R * np.sin(a)], -1).reshape(-1, 3)
    c = mix(col(.20, .15, .085), col(.27, .215, .145), np.broadcast_to(step(.80, 1, r), b.shape) + b * 9).reshape(-1, 3)
    ru = np.array([1, .8, .5, .22, .13, .15, .22])[:, None]; yu = np.array([.47, .43, .37, .28, .16, .05, -.04])[:, None]; low = np.stack([.85 * ru * edge * np.cos(a), np.broadcast_to(yu, (7, nv)), .85 * ru * edge * np.sin(a)], -1).reshape(-1, 3)
    return join((top, c, grid(nu, nv, True)[:, ::-1]), (low, col(.09, .07, .045), grid(7, nv, True)[:, ::-1]))
def lobed():                                   # Porites lobata, lutea: a big yellow brown boulder of soft lumps
    D, I = ball(20, 36); h, g = lumps(D, seeds(26), .52); r = .50 + .17 * np.sqrt(h); P = D * r[:, None] * [1.05, .88, .95]; P[:, 1] += .04
    return join((P, mix(col(.045, .036, .018), col(.27, .215, .105), h * 1.5) * (.35 + .65 * np.clip(P[:, 1:2] * 5, 0, 1)), I[:, ::-1]))
def cauliflower():                             # Pocillopora: a tight round bush with knobbed ends
    D, I = ball(24, 46); h, g = lumps(D, seeds(60, -.05), .30); r = .20 + .15 * np.sqrt(h) + .02 * rnd.random(len(D)); P = D * r[:, None] * [1, .85, 1]; P[:, 1] += .03
    return join((P, mix(col(.07, .040, .035), col(.46, .29, .26), h ** .8 * 1.3), I[:, ::-1]))
def blue():                                    # Heliopora coerulea: upright blades and columns, grey green with a blue foot
    parts = []
    for k in range(13):
        a = k * 2.4; q = .36 * np.sqrt(k / 13); w, t, h = .06 + .07 * rnd.random(), .030 + .015 * rnd.random(), .30 + .26 * rnd.random() - .25 * q; ph = np.arange(8) / 8 * TAU; s = np.array([1.1, 1, 1.05, .9, .5, .0])[:, None]; y = np.array([-.04, .1, .55, .85, .98, 1.])[:, None] * h; ya = rnd.random() * TAU
        x0, z0 = w * s * np.cos(ph), t * s * np.sin(ph); lean = .25 * y; P = np.stack([q * np.cos(a) * (1 + lean) + x0 * np.cos(ya) - z0 * np.sin(ya), np.broadcast_to(y, x0.shape), q * np.sin(a) * (1 + lean) + x0 * np.sin(ya) + z0 * np.cos(ya)], -1).reshape(-1, 3)
        u = np.broadcast_to(y / h, x0.shape).reshape(-1); parts.append((P, mix(mix(col(.05, .075, .13), col(.17, .185, .15), u * 1.9), col(.36, .37, .31), step(.86, 1, u)), grid(6, 8, True)[:, ::-1]))
    return join(*parts)
def mushroom():                                # Fungia: a loose oval disc with fine ribs from a slit in the middle
    nu, nv = 7, 48; r = np.linspace(0, 1, nu)[:, None]; a = np.arange(nv) / nv * TAU; rib = np.where(np.arange(nv) % 2, 1., -1.) * step(.1, .5, r); y = .055 * (1 - r ** 2.4) + .008 * rib + .012 - .03 * (r < .02)
    P = np.stack([.15 * r * np.cos(a), y, .19 * r * np.sin(a)], -1).reshape(-1, 3); return join((P, mix(col(.13, .085, .055), col(.42, .30, .20), (rib * .35 + .5).reshape(-1)), grid(nu, nv, True)[:, ::-1]))
def clam():                                    # Tridacna maxima: half sunk, a wavy blue mantle between two shells
    a = np.arange(40) / 40 * TAU; wave = np.sin(a * 8) * abs(np.sin(a)); prof = [(0, .070, 0), (.35, .085, 0), (.70, .115, 1), (.98, .100, 2), (1.02, .085, 3), (.95, -.03, 3)]; P, C = [], []
    for r, y, k in prof: P.append(np.stack([.095 * r * np.sin(a) * (1 + .22 * wave * (r > .5)), y + .022 * wave * (r > .5), .165 * r * np.cos(a)], -1)); spot = (rnd.random(40) > .6)[:, None]; C.append([np.tile(col(.004, .008, .02), (40, 1)), np.where(spot, col(.02, .20, .30), col(.015, .06, .26)), np.where(spot, col(.03, .34, .36), col(.03, .10, .42)), np.tile(col(.42, .40, .34), (40, 1))][k])
    return join((np.concatenate(P), np.concatenate(C), grid(6, 40, True)[:, ::-1]))
def cucumber():                                # Holothuria atra, the lollyfish: a black sausage, dusted with sand
    z = np.linspace(-1, 1, 11)[:, None]; a = np.arange(10) / 10 * TAU; r = .042 * np.sqrt(np.clip(1 - abs(z) ** 5, 0, 1)) * (1 + .12 * (rnd.random((11, 10)) - .5)); P = np.stack([r * np.cos(a) + .03 * np.sin(z * 2.2), r * np.sin(a) * .85 + .030, np.broadcast_to(.17 * z, r.shape)], -1).reshape(-1, 3)
    return join((P, mix(col(.010, .008, .008), col(.24, .20, .15), step(.045, .068, P[:, 1]) * (rnd.random(len(P)) > .45) * .8), grid(11, 10, True)[:, ::-1]))
out.update(Table=table(), Lobed=lobed(), Cauliflower=cauliflower(), Blue=blue(), Mushroom=mushroom(), Clam=clam(), Cucumber=cucumber())

# ---- fishes. prof: along the body from the nose (0) to the root of the tail (1): how high above, how deep below, how wide; all in body lengths
def body(prof, L, paint, n=10, tail=.18, rings=0):
    prof = np.array(prof, float); q = np.linspace(0, 1, rings) if rings else prof[:, 0]; prof = np.stack([np.interp(q, prof[:, 0], prof[:, k]) for k in range(4)], 1); u = prof[:, 0][:, None]; a = np.arange(n) / n * TAU; up = np.sin(a); y = np.where(up > 0, prof[:, 1][:, None] * up, prof[:, 2][:, None] * up); x = prof[:, 3][:, None] * np.cos(a); z = .5 - (1 - tail) * u
    P = np.stack([x, y, np.broadcast_to(z, x.shape)], -1).reshape(-1, 3) * L; return P, paint(np.broadcast_to(u, x.shape).reshape(-1), np.broadcast_to(up, x.shape).reshape(-1)), grid(len(prof), n, True)
def plate(points, L, paint, thick=0):          # a fin: a flat outline, drawn as a fan
    P = np.array(points, float) * L; P = np.concatenate([P.mean(0, keepdims=True), P]); n = len(P) - 1; return P, np.array([paint(*p) if callable(paint) else paint for p in P / L]), np.array([(0, 1 + k, 1 + (k + 1) % n) for k in range(n)])
BLACK, WHITE = col(.010, .010, .012), col(.70, .71, .70)

def shark():                                   # Carcharhinus melanopterus, 1.2 m: tan back, white belly, black tips on every fin
    L = 1.2; tan, tip = col(.21, .165, .115), col(.012, .012, .014)
    paint = lambda u, up: mix(mix(WHITE, col(.36, .30, .23), step(-.45, -.10, up)), tan, step(-.05, .45, up))
    fin = lambda pts, i, c=tan: plate(pts, L, lambda x, y, z: tip if min(np.linalg.norm(np.array(pts[k]) - (x, y, z)) for k in i) < .001 else c)
    def tipped(root, end, back, c=tan):        # two pieces, so that the black stays at the tip
        r0, r1, e, b = map(np.array, (root[0], root[1], end, back)); m0, m1 = r0 + (e - r0) * .68, r1 + (b - r1) * .68 + (e - b) * .3 * .68; return [plate([r0, m0, m1, r1], L, c), plate([m0, e, m1], L, tip)]
    parts = [body([(0, .004, .004, .010), (.04, .022, .018, .042), (.12, .042, .036, .062), (.25, .060, .052, .070), (.40, .066, .056, .068), (.58, .052, .044, .052), (.76, .032, .028, .032), (.92, .018, .016, .017), (1, .014, .014, .010)], L, paint, 12, .20)]
    parts += tipped([(0, .060, .17), (0, .060, .06)], (0, .168, .035), (0, .085, .03)) + tipped([(0, .030, -.17), (0, .026, -.215)], (0, .062, -.225), (0, .034, -.235)) + tipped([(0, .012, -.28), (0, -.002, -.31)], (0, .165, -.49), (0, .045, -.37)) + tipped([(0, -.012, -.28), (0, .002, -.31)], (0, -.085, -.385), (0, -.015, -.35))
    for g in (1, -1): parts += tipped([(g * .060, -.026, .24), (g * .055, -.028, .14)], (g * .225, -.060, .095), (g * .10, -.035, .12)) + tipped([(g * .035, -.034, -.09), (g * .030, -.032, -.14)], (g * .080, -.050, -.15), (g * .045, -.036, -.155)); parts.append(plate([(g * .046, .010, .425), (g * .051, .016, .417), (g * .053, .010, .409), (g * .051, .004, .417)], L, BLACK))
    return join(*parts)
def flying():                                  # Exocoetidae, 28 cm: a blue back, silver below, wings
    L = .28; paint = lambda u, up: mix(col(.62, .66, .70), col(.018, .055, .14), step(-.05, .35, up)); wing = col(.16, .24, .34)
    parts = [body([(0, .01, .01, .01), (.08, .045, .040, .045), (.25, .062, .062, .058), (.55, .058, .062, .052), (.82, .036, .036, .030), (1, .016, .016, .010)], L, paint, 8, .16), plate([(0, .01, -.33), (0, .11, -.47), (0, .0, -.38), (0, -.17, -.52), (0, -.01, -.33)], L, col(.05, .09, .16)), plate([(0, .045, -.12), (0, .10, -.22), (0, .035, -.27)], L, wing)]
    for g in (1, -1): parts += [plate([(g * .05, .025, .27), (g * .44, .075, .16), (g * .60, .085, .00), (g * .42, .070, -.06), (g * .20, .045, .02), (g * .05, .025, .15)], L, wing), plate([(g * .04, -.02, -.10), (g * .20, -.005, -.20), (g * .16, -.01, -.27), (g * .03, -.02, -.17)], L, wing)]
    return join(*parts)
def reef(L, high, wide, paint, fins, tail='fork', dorsal=.055, more=()):
    h = high / 2; paint3 = lambda u, up: np.array([paint(a, b) for a, b in zip(u, up)])
    prof = [(0, .01, .01, .008), (.05, h * .38, h * .34, wide * .55), (.14, h * .74, h * .66, wide * .9), (.28, h * .97, h * .92, wide), (.40, h, h, wide * .96), (.52, h * .96, h * .97, wide * .86), (.64, h * .84, h * .86, wide * .70), (.76, h * .62, h * .64, wide * .50), (.88, h * .34, h * .36, wide * .30), (1, h * .20, h * .20, wide * .14)]
    t = {'fork': [(0, .02, -.31), (0, h * .95, -.50), (0, 0, -.42), (0, -h * .95, -.50), (0, -.02, -.31)], 'fan': [(0, .02, -.31), (0, h * .62, -.47), (0, 0, -.49), (0, -h * .62, -.47), (0, -.02, -.31)]}[tail]; dor, ana, tl = fins
    parts = [body(prof, L, paint3, 8, rings=26 if tail == 'fan' or dorsal == .056 else 0), plate(t, L, tl), plate([(0, h * .80, .33), (0, h + dorsal, .18), (0, h + dorsal, -.12), (0, h * .55, -.25), (0, h * .7, -.05), (0, h * .9, .15)], L, dor), plate([(0, -h * .85, .05), (0, -h - dorsal * .7, -.05), (0, -h * .60 - dorsal * .6, -.20), (0, -h * .45, -.24), (0, -h * .8, -.05)], L, ana)]
    for g in (1, -1): parts.append(plate([(g * wide * .95, 0, .22), (g * (wide + .10), -.05, .10), (g * (wide + .05), .03, .08)], L, dor)); parts.append(plate([(g * wide * .62, h * .22, .400), (g * wide * .72, h * .30, .385), (g * wide * .78, h * .22, .370), (g * wide * .72, h * .14, .385)], L, BLACK))
    return join(*parts, *[plate(p, L, c) for p, c in more])
yellow = col(.72, .50, .02)
bars = lambda u: any(abs(u - k) < .032 for k in (.14, .28, .40, .52, .64, .88))
out.update(Shark=shark(), Flying=flying(),
    # Acanthurus triostegus, the convict: pale, five black bars
    Convict=reef(.17, .46, .075, lambda u, up: BLACK if bars(u) and up > -.75 else mix(WHITE, col(.55, .57, .42), np.array(up + .2)), (col(.45, .46, .36), WHITE, col(.45, .46, .38)), dorsal=.056),
    # Acanthurus leucosternon: powder blue, black face, white throat, yellow fin on the back
    Powder=reef(.20, .50, .075, lambda u, up: WHITE if u < .2 and up < -.5 else BLACK if u < .16 else col(.05, .24, .62), (yellow, col(.60, .64, .68), col(.50, .58, .70))),
    # Lutjanus kasmira: yellow with four blue lines
    Snapper=reef(.24, .34, .075, lambda u, up: col(.10, .34, .66) if up > .2 and up < .9 and u > .05 else yellow if up > -.6 else col(.72, .62, .50), (yellow, yellow, yellow)),
    # Caesio, Pterocaesio: slim and blue, a yellow line, dark tail tips
    Fusilier=reef(.23, .24, .065, lambda u, up: col(.04, .24, .50) if up > .4 else col(.62, .52, .06) if up > 0 else col(.34, .52, .66), (col(.12, .30, .46), col(.45, .55, .62), col(.05, .10, .20)), dorsal=.035),
    # Zanclus cornutus: white, black and yellow bands, the long white streamer
    Idol=reef(.19, .62, .065, lambda u, up: yellow if u > .56 and u < .72 else BLACK if .16 < u < .34 or .72 <= u < .95 else mix(WHITE, yellow, np.array(.25)), (WHITE, BLACK, BLACK), 'fan', .10, [([(0, .36, .16), (0, .62, -.10), (0, .74, -.50), (0, .56, -.12), (0, .36, .04)], WHITE)]),
    # Chlorurus sordidus, a parrotfish: green and turquoise with a pink cheek
    Parrot=reef(.36, .36, .090, lambda u, up: col(.50, .22, .22) if u < .16 and up < .5 else col(.05, .36, .32) if up > -.3 else col(.16, .50, .52), (col(.10, .24, .55), col(.10, .24, .55), col(.07, .36, .50)), 'fan', .04))
write(sys.argv[1], out, 'Reef')
