# Walkable map for the site's camera walks: a 0.2 m grid over the plot where each cell holds up to two floor heights
# (ground level and upper floor / stairs). A cell is walkable when it has a floor below, 1.9 m of headroom and no wall,
# glass or furniture within 0.12 m (at 0.5 and 1.2 m). The site runs A* on it (src/caminho.js), so stairs come out of the 0.3 m step rule.
#   blender -b sobrado.blend -P caminhos.py      (or exec it in the open Blender)  -> site-sobrado/public/caminhos.json
import bpy, json, math, os
from collections import deque
from mathutils import Vector

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # raiz do repo (vale em qualquer worktree)
X0, Y0, X1, Y1, C = -1.0, -1.0, 34.0, 16.0, 0.2   # blender coords; the street is on +x
W, H = int((X1 - X0) / C), int((Y1 - Y0) / C)
S = bpy.context.scene
dg = bpy.context.evaluated_depsgraph_get()
# 'adega' sits across the Suíte 03 corridor entrance (y~8.5), so ignore it to keep Suíte 03 reachable
fora = {o.name for o in S.objects if o.name.startswith('room_') or o.name in ('DroneCam', 'DroneAlvo', 'adega')}

def raio(p, d, dist):
    p = Vector(p); d = Vector(d)
    for _ in range(4):  # skip the invisible room planes
        ok, loc, _n, _i, ob, _m = S.ray_cast(dg, p, d, distance=dist)
        if not ok or ob.name not in fora: return (ok, loc)
        dist -= (loc - p).length + 0.001; p = loc + d * 0.001
    return (False, None)

DIRS = [(math.cos(a), math.sin(a), 0) for a in [k * math.pi / 4 for k in range(8)]]
def livre(x, y, z):
    if raio((x, y, z + 0.05), (0, 0, 1), 1.9)[0]: return False
    for h in (0.5, 1.2):  # above a 0.4 m stair riser
        for d in DIRS:
            if raio((x, y, z + h), d, 0.12)[0]: return False
    return True

alturas = []  # per cell: [low, high] in cm, -1 = none
for j in range(H):
    for i in range(W):
        x, y = X0 + (i + 0.5) * C, Y0 + (j + 0.5) * C
        hs = []
        for topo in (1.95, 4.95):  # just under door lintels (2.1 m), above the 1.9 m headroom
            ok, loc = raio((x, y, topo), (0, 0, -1), 8)
            if ok and loc.z > -0.5 and all(abs(loc.z - h) > 0.3 for h in hs) and livre(x, y, loc.z): hs.append(loc.z)
        hs = sorted(round(h * 100) for h in hs)[:2]
        alturas += hs + [-1] * (2 - len(hs))

# reachability check from the street in front of the house
def no(i, j):
    return [(i, j, k) for k in range(2) if alturas[(j * W + i) * 2 + k] >= 0]
def h(n): return alturas[(n[1] * W + n[0]) * 2 + n[2]]
ini = min(no(int((29 - X0) / C), int((7.5 - Y0) / C)) or [None], key=lambda n: n and h(n))
vis = {ini}; fila = deque([ini])
while fila:
    a = fila.popleft()
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            i, j = a[0] + di, a[1] + dj
            if (di or dj) and 0 <= i < W and 0 <= j < H:
                for b in no(i, j):
                    if b not in vis and abs(h(b) - h(a)) <= 30: vis.add(b); fila.append(b)
cams = json.load(open(os.path.join(BASE, 'site-sobrado', 'src', 'cameras.json'), encoding='utf-8'))
for c in cams:
    e = c['eye']; bx, by, bz = e[0] + 15, 7.5 - e[2], e[1]
    if bz > 7: continue
    i, j = int((bx - X0) / C), int((by - Y0) / C)
    perto = [n for di in range(-3, 4) for dj in range(-3, 4) for n in no(i + di, j + dj) if n in vis and abs(h(n) / 100 + 1.55 - bz) < 0.6]
    print('ALCANCE', c['id'], 'ok' if perto else 'NAO')
json.dump({'x0': X0, 'y0': Y0, 'c': C, 'w': W, 'h': H, 'alt': alturas},
          open(os.path.join(BASE, 'site-sobrado', 'public', 'caminhos.json'), 'w'), separators=(',', ':'))
print('CAMINHOS', W, H, sum(1 for a in alturas if a >= 0), 'nos;', len(vis), 'alcancaveis')
