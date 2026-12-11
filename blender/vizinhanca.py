# Neighbourhood detail for the site's 3D (T13): parapets and eaves on the neighbour houses, street walls and gates, shrubs the
# GLB can carry, and four cars. Everything it makes is tagged (t13=1) and rebuilt from scratch on each run.
#   F:\Blender\blender.exe -b sobrado.blend -P vizinhanca.py -- [--salvar]      (without --salvar nothing is written)
# Then run assar_luz.py (lightmaps + GLB) and, if walls near the house changed, caminhos.py.
import bpy, bmesh, math, random, sys
from mathutils import Matrix, Vector

SALVAR = '--salvar' in sys.argv
def log(*a): print('[viz]', *a, file=sys.__stderr__, flush=True)

for o in [o for o in bpy.data.objects if o.get('t13')]:
    bpy.data.objects.remove(o)
for me in [m for m in bpy.data.meshes if m.get('t13') and not m.users]: bpy.data.meshes.remove(me)

ENT = bpy.data.objects['Entorno']
def mat(nome, cor=None, metal=0.0, rug=0.5, emis=None):
    m = bpy.data.materials.get(nome)
    if m is None:
        m = bpy.data.materials.new(nome); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    if cor:
        b.inputs['Base Color'].default_value = (*[(int(cor[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)], 1)
        b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rug
        if emis: b.inputs['Emission Color'].default_value = (*[(int(emis[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)], 1); b.inputs['Emission Strength'].default_value = 1.0
    return m

def objeto(nome, bm, mats, pai=ENT, render=True):
    me = bpy.data.meshes.new(nome); bm.to_mesh(me); bm.free(); me['t13'] = 1
    for m in mats: me.materials.append(m)
    o = bpy.data.objects.new(nome, me); o['t13'] = 1
    ENT.users_collection[0].objects.link(o)
    o.parent = pai; o.matrix_parent_inverse = pai.matrix_world.inverted()
    o.hide_render = not render
    return o

def caixa(bm, lo, hi, mi=0):
    vs = [bm.verts.new((x, y, z)) for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])]
    for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
        bm.faces.new([vs[i] for i in f]).material_index = mi

# --- neighbour boxes: loose parts of the merged neighbour meshes ----------------------------------------------------------
def partes(nome):
    o = bpy.data.objects[nome]; bm = bmesh.new(); bm.from_mesh(o.data); bm.transform(o.matrix_world)
    vis, out = set(), []
    for f in bm.faces:
        if f.index in vis: continue
        pilha, fs = [f], []; vis.add(f.index)
        while pilha:
            g = pilha.pop(); fs.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in vis: vis.add(h.index); pilha.append(h)
        vs = {v for g in fs for v in g.verts}
        lo = Vector([min(v.co[i] for v in vs) for i in range(3)]); hi = Vector([max(v.co[i] for v in vs) for i in range(3)])
        out.append((lo, hi, o.data.materials[fs[0].material_index]))
    bm.free()
    return out
caixas = partes('Entorno_viz_a_viz') + partes('Entorno_viz_b_viz')
lajes = [c for c in caixas if abs(c[0].z - 6.0) < 0.05 and abs(c[1].z - 6.25) < 0.05]  # roof slabs
log(len(caixas), 'caixas,', len(lajes), 'lajes de cobertura')

# --- 1. parapets (platibandas) and eaves (beirais) ---------------------------------------------------------------------------
rnd = random.Random(13)
mats_p = sorted({c[2].name for c in lajes}); bm = bmesh.new()
for lo, hi, m in lajes:
    mi = mats_p.index(m.name)
    if rnd.random() < 0.65:  # parapet: a 15 cm rim, 0.35-0.7 m high, hides the flat roof as on most Brazilian sobrados
        h, t = rnd.choice((0.35, 0.5, 0.7)), 0.15
        z0, z1 = hi.z, hi.z + h
        caixa(bm, (lo.x, lo.y, z0), (hi.x, lo.y + t, z1), mi); caixa(bm, (lo.x, hi.y - t, z0), (hi.x, hi.y, z1), mi)
        caixa(bm, (lo.x, lo.y + t, z0), (lo.x + t, hi.y - t, z1), mi); caixa(bm, (hi.x - t, lo.y + t, z0), (hi.x, hi.y - t, z1), mi)
    else:  # eave: a thin slab 0.6 m wider than the roof all round
        caixa(bm, (lo.x - 0.6, lo.y - 0.6, hi.z), (hi.x + 0.6, hi.y + 0.6, hi.z + 0.12), mi)
objeto('T13_platibandas', bm, [bpy.data.materials[n] for n in mats_p])

# --- 2. street walls and gates ---------------------------------------------------------------------------------------------
# lots are 15 m wide along y; fronts on x=30 (our side, x<30) and x=44 (across the street). Our own lot (y 0..15, x<30) is left alone.
portas = [c for c in partes('Entorno_madeira_viz') if c[1].z - c[0].z > 2 and c[1].x - c[0].x < 0.2]  # neighbours' garage doors
muro, concreto, slat_m, madeira = bpy.data.materials['muro'], bpy.data.materials['viz_concreto'], bpy.data.materials['caixilho'], bpy.data.materials['madeira_viz']
bm_m, bm_p = bmesh.new(), bmesh.new()
n_lotes = 0
for lado, xf, dx in (('perto', 29.85, -1), ('longe', 44.15, 1)):
    for k in range(-5, 6):
        y0, y1 = 15 * k, 15 * k + 15
        if lado == 'perto' and k == 0: continue
        casa = [c for c in caixas if (c[0].x < 30) == (lado == 'perto') and y0 - 1 < (c[0].y + c[1].y) / 2 < y1 + 1 and c[0].x > -5]
        if not casa: continue
        n_lotes += 1
        porta = [p for p in portas if (p[0].x < 30) == (lado == 'perto') and y0 < (p[0].y + p[1].y) / 2 < y1]
        gy = (porta[0][0].y + porta[0][1].y) / 2 if porta else y0 + 4.5
        g0, g1 = gy - 1.7, gy + 1.7          # car gate, 3.4 m
        p0, p1 = g1 + 0.6, g1 + 1.6           # pedestrian gate, 1 m
        alto = rnd.random() < 0.5             # tall closed wall (1.9 m) or low wall + tall gates
        hm = 1.9 if alto else 1.1
        mm = 0 if rnd.random() < 0.6 else 1
        x0, x1 = (xf - 0.15, xf) if dx < 0 else (xf, xf + 0.15)
        for a, b in ((y0, g0), (g1, p0), (p1, y1)):
            if b - a > 0.05: caixa(bm_m, (x0, a, 0), (x1, b, hm), mm)
        for a, b in ((g0, g1), (p0, p1)):     # vertical slats, 12 cm wide with 4 cm gaps, plus a top rail
            m_slat = 0 if rnd.random() < 0.55 else 1
            y = a
            while y + 0.12 <= b + 1e-6:
                caixa(bm_p, (x0 + 0.03, y, 0.04), (x1 - 0.03, y + 0.12, 1.85), m_slat); y += 0.16
            caixa(bm_p, (x0 + 0.02, a, 1.85), (x1 - 0.02, b, 1.92), 0)
        if lado == 'longe':  # side walls between lots across the street (our side already has them)
            caixa(bm_m, (44.15, y0 - 0.06, 0), (70, y0 + 0.06, 2.2), mm)
objeto('T13_muros', bm_m, [muro, concreto]); objeto('T13_portoes', bm_p, [slat_m, madeira])
log(n_lotes, 'lotes com muro e portão')

# --- 3. shrubs the GLB can carry: the 76 render shrubs are geometry-node clusters of Poly Haven shrub_04 over an 80-face dome,
# far too heavy for the site; the site gets the dome itself, made lumpy, in leaf green (one shared mesh, ~80 faces each)
leve = bpy.data.meshes['arbusto_domo'].copy(); leve.name = 'arbusto_site'; leve['t13'] = 1
rv = random.Random(7)
for v in leve.vertices: v.co *= 1.12 + rv.uniform(-0.08, 0.08)  # the shrub instances stick out of the dome by ~10 %
leve.materials.clear(); leve.materials.append(mat('arbusto_site', '#55703c', 0.0, 0.95))
for p in leve.polygons: p.use_smooth = True
n_arb = 0
for o in [o for o in bpy.data.objects if o.name.startswith('arbusto_') and o.data and o.data.name == 'arbusto_domo']:
    a = bpy.data.objects.new('T13_arbusto', leve); a['t13'] = 1; ENT.users_collection[0].objects.link(a)
    a.parent = ENT; a.matrix_parent_inverse = ENT.matrix_world.inverted(); a.matrix_world = o.matrix_world.copy()
    a.hide_render = True  # Cycles (photos, bake) keeps the real shrubs; this copy is only for the site
    n_arb += 1
log(n_arb, 'arbustos para o site,', len(leve.polygons), 'faces cada (malha compartilhada)')

# --- 4. cars, modelled here (Poly Haven has none; Poly Pizza needs a key): a simple modern hatch/sedan at real scale ---------
VIDRO = mat('carro_vidro', '#0e1418', 0.0, 0.06); PNEU = mat('carro_pneu', '#141414', 0.0, 0.85)
ARO = mat('carro_aro', '#b9bdc1', 1.0, 0.3); FAROL = mat('carro_farol', '#f4f3ee', 0.0, 0.2, emis='#fff6e0')
LANT = mat('carro_lanterna', '#7a0d0d', 0.0, 0.3)
def carro(nome, cor, pos, rumo, comp=4.45, larg=1.80):
    pint = mat('carro_pintura_' + nome, cor, 0.55, 0.28)
    bm = bmesh.new()  # 0 paint, 1 glass, 2 tyre, 3 rim, 4 headlight, 5 tail light
    corpo = bmesh.ops.create_cube(bm, size=1.0)['verts']
    bmesh.ops.scale(bm, vec=(comp, larg, 0.62), verts=corpo); bmesh.ops.translate(bm, vec=(0, 0, 0.28 + 0.31), verts=corpo)
    bmesh.ops.bevel(bm, geom=list({e for v in corpo for e in v.link_edges}), offset=0.14, segments=3, affect='EDGES', profile=0.6)
    cab = bmesh.ops.create_cube(bm, size=1.0)['verts']
    for v in cab:  # cabin: tapered towards the top, windshield longer than the rear window
        v.co.x *= 2.55 if v.co.z < 0 else 1.55; v.co.y *= larg - 0.12 if v.co.z < 0 else larg - 0.36
        if v.co.z > 0: v.co.x -= 0.18
        v.co.z = 0.90 if v.co.z < 0 else 1.44
    bmesh.ops.translate(bm, vec=(-0.2, 0, 0), verts=cab)
    nc = set(cab)
    bmesh.ops.bevel(bm, geom=list({e for v in cab for e in v.link_edges}), offset=0.05, segments=2, affect='EDGES', profile=0.6)
    for f in bm.faces:
        f.material_index = 0
    for f in bm.faces:
        cz = f.calc_center_median().z
        if cz > 0.95 and f.normal.z < 0.85: f.material_index = 1  # cabin sides: glass; its roof stays paint
    for sx in (1, -1):
        for sy in (1, -1):
            r = bmesh.ops.create_cone(bm, cap_ends=True, segments=18, radius1=0.33, radius2=0.33, depth=0.24)['verts']
            bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'), verts=r)
            bmesh.ops.translate(bm, vec=(sx * comp * 0.33, sy * (larg / 2 - 0.1), 0.33), verts=r)
            for f in {f for v in r for f in v.link_faces}: f.material_index = 2
            a = bmesh.ops.create_cone(bm, cap_ends=True, segments=18, radius1=0.21, radius2=0.21, depth=0.02)['verts']
            bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'), verts=a)
            bmesh.ops.translate(bm, vec=(sx * comp * 0.33, sy * (larg / 2 + 0.025), 0.33), verts=a)
            for f in {f for v in a for f in v.link_faces}: f.material_index = 3
    for sy in (1, -1):
        caixa(bm, (comp / 2 - 0.06, sy * 0.62 - 0.2, 0.72), (comp / 2 + 0.01, sy * 0.62 + 0.2, 0.82), 4)
        caixa(bm, (-comp / 2 - 0.01, sy * 0.6 - 0.22, 0.74), (-comp / 2 + 0.06, sy * 0.6 + 0.22, 0.84), 5)
    o = objeto('T13_carro_' + nome, bm, [pint, VIDRO, PNEU, ARO, FAROL, LANT])
    o.matrix_world = Matrix.Translation(Vector((*pos, 0))) @ Matrix.Rotation(rumo, 4, 'Z')
    return o
# garage (x 19.9-25, y 5.2-12.9): 5.1 m deep, so a car along x would close the walk from the open bay (y 10.8-12.9) to the
# house door (x 20.6-21.4 on y=5.2); it stands along y by the closed wooden door, leaving a 2.9 m lane (caminhos.py checks it)
carro('garagem', '#e6e6e3', (23.6, 7.9), math.pi / 2)
carro('rua1', '#3a3e44', (33.55, -1.0), math.pi / 2)    # our side, by the kerb, at the corner of our lot (clear of the neighbour's car gate)
carro('rua2', '#a9aeb3', (40.45, 9.0), -math.pi / 2)    # across the street, facing our house
carro('rua3', '#1e2c45', (33.55, 19.5), math.pi / 2)    # our side, past the other neighbour's gate
log('4 carros')

if SALVAR:
    bpy.ops.wm.save_mainfile()
    log('salvo', bpy.data.filepath)
