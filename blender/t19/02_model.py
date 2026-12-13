# T19 step 2, Model: glass with a real thickness in graphite frames (mullions on wide openings), stone sills under the
# windows, a metal flashing on the roof slab's edge, and render-only bevels so light catches the corners.
# Idempotent: rebuilt pieces are tagged and skipped on a second run; bevels are (re)set by name.
import bpy, bmesh, math
from mathutils import Vector

def material(nome, cor, metal, rug):
    m = bpy.data.materials.get(nome) or bpy.data.materials.new(nome)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*cor, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rug
    m.use_backface_culling = True  # glTF single-sided: the tour camera passes through frames and must not see their insides
    return m
ESQ =material('esquadria', (0.045, 0.045, 0.05), 0.9, 0.35)       # anodised graphite aluminium
PEIT = material('peitoril', (0.62, 0.58, 0.52), 0.0, 0.45)          # warm light stone

def caixa(bm, a, b):  # axis-aligned box between corners a and b
    (x0, x1), (y0, y1), (z0, z1) = (sorted((a[i], b[i])) for i in range(3))  # sorted corners keep the faces pointing out
    vs = [bm.verts.new(v) for v in ((x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1))]
    for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        bm.faces.new([vs[i] for i in f])

def ilhas(o):  # world-space bounding boxes of the mesh's loose parts
    bm = bmesh.new(); bm.from_mesh(o.data); M = o.matrix_world; seen = set(); out = []
    for v in bm.verts:
        if v.index in seen: continue
        st, comp = [v], []
        while st:
            x = st.pop()
            if x.index in seen: continue
            seen.add(x.index); comp.append(M @ x.co); st += [e.other_vert(x) for e in x.link_edges]
        out.append(([min(p[i] for p in comp) for i in range(3)], [max(p[i] for p in comp) for i in range(3)]))
    bm.free(); return out

def objeto(nome, pai, mats, bm):
    me = bpy.data.meshes.new(nome); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    o = bpy.data.objects.get(nome)
    if o: bpy.data.objects.remove(o)
    o = bpy.data.objects.new(nome, me); pai.users_collection[0].objects.link(o)
    o.parent = pai; o.matrix_parent_inverse = pai.matrix_world.inverted()
    return o

# --- glass + frames ---------------------------------------------------------------------------------------------------------------
F, VID = 0.05, 0.012  # frame face width, glass thickness
for andar, piso in (('Terreo', 0.0), ('Superior', 3.0)):
    vid = bpy.data.objects[f'{andar}_vidro']
    if 't19_ilhas' in vid: lista = [(list(v[:3]), list(v[3:])) for v in vid['t19_ilhas']]   # original openings, kept
    elif vid.get('t19_model'):  # thinned before the islands were stored: rebuild them, frames were 10 cm deep
        lista = [(a, b) for a, b in ilhas(vid)]
        for a, b in lista:
            ex = 0 if b[0] - a[0] < b[1] - a[1] else 1; m = (a[ex] + b[ex]) / 2; a[ex], b[ex] = m - 0.05, m + 0.05
    else: lista = ilhas(vid)
    vid['t19_ilhas'] = [list(a) + list(b) for a, b in lista]
    Mi = vid.matrix_world.inverted()
    bv, be = bmesh.new(), bmesh.new(); sills = 0
    for a, b in lista:
        ex = 0 if b[0] - a[0] < b[1] - a[1] else 1          # thin axis (across the wall)
        ln = 1 - ex                                          # along the wall
        meio, esp = (a[ex] + b[ex]) / 2, b[ex] - a[ex]
        def box(bmx, l0, l1, z0, z1, e):                    # box along the wall, e thick across it
            p, q = [0, 0, z0], [0, 0, z1]
            p[ln], q[ln] = l0, l1; p[ex], q[ex] = meio - e / 2, meio + e / 2
            caixa(bmx, Mi @ Vector(p), Mi @ Vector(q)) if bmx is bv else caixa(bmx, p, q)
        guarda = abs(a[2] - piso) < 0.02 and b[2] - a[2] < 1.2   # frameless glass railing: only made thin
        box(bv, a[ln], b[ln], a[2], b[2], VID)
        if guarda: continue
        prof = min(esp, 0.10)
        box(be, a[ln], b[ln], b[2] - F, b[2], prof); box(be, a[ln], b[ln], a[2], a[2] + F, prof)
        n = max(1, math.ceil((b[ln] - a[ln]) / 1.8))         # panels of at most 1.8 m: sliding-door leaves
        n += 1 - n % 2                                       # odd, so no mullion in the middle: the site tour exits there
        for k in range(n + 1):
            l0 = min(max(a[ln] + (b[ln] - a[ln]) * k / n - F / 2, a[ln]), b[ln] - F)  # jambs flush with the opening
            box(be, l0, l0 + F, a[2], b[2], prof)
        if a[2] > piso + 0.3:                                # a window: stone sill, 3 cm proud of both wall faces
            p, q = [0, 0, a[2] - 0.03], [0, 0, a[2]]
            p[ln], q[ln] = a[ln] - 0.03, b[ln] + 0.03; p[ex], q[ex] = a[ex] - 0.03, b[ex] + 0.03
            vs0 = len(be.faces); caixa(be, p, q); sills += 1
            for f in list(be.faces)[vs0:]: f.material_index = 1
    bv.to_mesh(vid.data); bv.free(); vid['t19_model'] = True
    objeto(f'{andar}_esquadria', bpy.data.objects[andar], [ESQ, PEIT], be)
    print('T19 02', andar, 'vidros finos + esquadrias,', sills, 'peitoris')

# --- roof flashing: a 6 cm graphite cap over the outer edge of the roof slab --------------------------------------------------------
tl = bpy.data.objects['Telhado_laje']
bm = bmesh.new(); bm.from_mesh(tl.data); bm.transform(tl.matrix_world)
ztop = max(v.co.z for v in bm.verts)
topo = {f for f in bm.faces if f.normal.z > 0.9 and abs(f.calc_center_median().z - ztop) < 0.01}
from mathutils.bvhtree import BVHTree
bvh = BVHTree.FromPolygons([v.co.copy() for v in bm.verts], [[v.index for v in f.verts] for f in topo])
def coberto(p):  # is there roof top at this xy? (the slab is several boxes: their shared seams are not edges of the roof)
    return bvh.ray_cast(Vector((p.x, p.y, ztop + 1)), Vector((0, 0, -1)), 2)[0] is not None
br = bmesh.new()
for e in {e for f in topo for e in f.edges}:
    v0, v1 = e.verts[0].co, e.verts[1].co
    d = (v1 - v0).normalized(); n = Vector((-d.y, d.x, 0)) * 0.03
    meio = (v0 + v1) / 2
    if coberto(meio + n * 2) and coberto(meio - n * 2): continue  # roof on both sides: an inner seam
    vs = [br.verts.new(p) for p in (v0 - d * 0.03 + n, v1 + d * 0.03 + n, v1 + d * 0.03 - n, v0 - d * 0.03 - n)]
    vs += [br.verts.new(v.co + Vector((0, 0, 0.025))) for v in vs]
    for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        br.faces.new([vs[i] for i in f])
for v in br.verts: v.co.z = ztop - 0.005 if v.co.z < ztop + 0.01 else ztop + 0.02
bm.free()
objeto('Telhado_rufo', bpy.data.objects['Telhado'], [ESQ], br)

# --- render-only bevels (show_viewport off: the GLB export and the light bake use the viewport mesh) -----------------------------
GRANDES = ('Terreo_parede', 'Superior_parede', 'Terreo_laje', 'Superior_laje', 'Telhado_laje', 'Terreo_moldura', 'Superior_taupe', 'adega')
MOVEIS = ('cozinha_', 'ilha', 'gourmet_', 'bar_', 'lav_gab', 'lav_bancada', 'cama_', 'escrit_', 'of_lado', 'of_prat', 'of_estante',
          'mesa_jantar', 'mesa_centro', 'sofa_', 'c1_', 'c2_', 'cm_', 'b01_gabinete', 'b02_gabinete', 'bm_gabinete', 'b01_tampo',
          'b02_tampo', 'bm_tampo', 'espreg', 'Terreo_esquadria', 'Superior_esquadria', 'Terreo_ripado', 'Terreo_madeira')
def fechada(o):  # bevel only closed, clean meshes: on open or doubled ones it folds faces inside out (the kitchen island went black)
    bm = bmesh.new(); bm.from_mesh(o.data)
    ok = all(e.is_manifold for e in bm.edges) and all(f.calc_area() > 1e-8 for f in bm.faces)
    bm.free(); return ok
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    w = 0.012 if o.name in GRANDES else 0.004 if o.name.startswith(MOVEIS) else 0
    ja = any(m.type == 'BEVEL' and m.name != 't19_chanfro' for m in o.modifiers)  # a second bevel over the first one breaks the normal map
    if not w or ja or 'tapete' in o.name or 'manta' in o.name or (o.name not in GRANDES and not fechada(o)):
        if 't19_chanfro' in o.modifiers: o.modifiers.remove(o.modifiers['t19_chanfro'])
        continue
    m = o.modifiers.get('t19_chanfro') or o.modifiers.new('t19_chanfro', 'BEVEL')
    m.width = w; m.segments = 2; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(30)
    m.use_clamp_overlap = True; m.show_viewport = False; m.show_render = True
print('T19 02 chanfros:', sum('t19_chanfro' in o.modifiers for o in bpy.data.objects if o.type == 'MESH'), 'ilha:', 't19_chanfro' in bpy.data.objects['ilha'].modifiers)
print('T19 02 model ok')
