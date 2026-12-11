# Neighbourhood detail for the site's 3D (T13): parapets and eaves on the neighbour houses, street walls and gates, and shrub
# cards the GLB can carry. Everything it makes is tagged (t13=1) and rebuilt from scratch on each run. No cars: no realistic
# CC0 car could be had (Poly Haven has none, Poly Pizza needs an API key), and a home-made box car looked like a scale model.
#   F:\Blender\blender.exe -b sobrado.blend -P vizinhanca.py -- [--salvar] [--atlas]   (--atlas re-renders tex/arbusto_atlas.png on the GPU)
# Then run assar_luz.py (lightmaps + GLB) and, if walls near the house changed, caminhos.py.
import bpy, bmesh, math, random, sys
from mathutils import Matrix, Vector

SALVAR = '--salvar' in sys.argv
def log(*a): print('[viz]', *a, file=sys.__stderr__, flush=True)

for o in [o for o in bpy.data.objects if o.get('t13')]:
    bpy.data.objects.remove(o)
for me in [m for m in bpy.data.meshes if m.get('t13') and not m.users]: bpy.data.meshes.remove(me)

ENT = bpy.data.objects['Entorno']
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

# --- 3. shrubs the GLB can carry: the 76 render shrubs are geometry-node clusters of Poly Haven shrub_04 (CC0) over a dome,
# far too heavy for the site. Like the trees (arvore_card), the site gets a card: two crossed vertical planes and one
# horizontal, textured with Cycles renders of one real shrub (side, side, top) -> tex/arbusto_atlas.png, 1536 x 512
import os
REF = bpy.data.objects['arbusto_0']
dg = bpy.context.evaluated_depsgraph_get()
pts = [REF.matrix_world @ Vector(v) for v in REF.evaluated_get(dg).bound_box]
for inst in dg.object_instances:  # the leaves are GN instances: bound_box only covers the dome
    if inst.is_instance and inst.parent and inst.parent.original == REF:
        pts += [inst.matrix_world @ Vector(v) for v in inst.object.bound_box]
lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)])
S = max(hi.x - lo.x, hi.y - lo.y, hi.z) * 1.04  # one square frame for every view, base at z = 0
cx, cy = (lo.x + hi.x) / 2, (lo.y + hi.y) / 2
ATLAS = os.path.join(os.path.dirname(bpy.data.filepath), 'tex', 'arbusto_atlas.png')
if not os.path.exists(ATLAS) or '--atlas' in sys.argv:
    import numpy as np
    cena = bpy.data.scenes.new('_arbusto_atlas'); cena.collection.objects.link(REF)
    cena.render.engine = 'CYCLES'; cena.cycles.device = 'GPU'; cena.cycles.samples = 64
    cp = bpy.context.preferences.addons['cycles'].preferences; cp.compute_device_type = 'HIP'; cp.get_devices()
    for d in cp.devices: d.use = d.type == 'HIP'
    assert any(d.use for d in cp.devices), 'no HIP GPU'
    cena.render.film_transparent = True; cena.render.resolution_x = cena.render.resolution_y = 512
    cena.view_settings.view_transform = 'Standard'  # a colour texture: no filmic curve baked in
    w = bpy.data.worlds.new('_arbusto_ceu'); w.use_nodes = True; cena.world = w
    fundo = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); fundo.inputs['Color'].default_value = (1, 1, 1, 1); fundo.inputs['Strength'].default_value = 1.0
    cam = bpy.data.objects.new('_arbusto_cam', bpy.data.cameras.new('_arbusto_cam')); cena.collection.objects.link(cam); cena.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = S; cam.data.clip_end = 100
    tiles = []
    # (position, rotation): from -y (plane along x), from +x (plane along y), from above (horizontal plane); right = +x, +y, +x
    for pos, rot in (((cx, cy - 10, S / 2), (math.pi / 2, 0, 0)), ((cx + 10, cy, S / 2), (math.pi / 2, 0, math.pi / 2)), ((cx, cy, 10), (0, 0, 0))):
        cam.location = pos; cam.rotation_euler = rot
        cena.render.filepath = ATLAS + '.tile.png'
        bpy.ops.render.render(write_still=True, scene=cena.name)
        im = bpy.data.images.load(ATLAS + '.tile.png'); px = np.array(im.pixels[:], np.float32).reshape(512, 512, 4); bpy.data.images.remove(im)
        tiles.append(px)
    os.remove(ATLAS + '.tile.png')
    out = bpy.data.images.new('arbusto_atlas_tmp', 1536, 512, alpha=True)
    out.pixels.foreach_set(np.concatenate(tiles, axis=1).ravel()); out.filepath_raw = ATLAS; out.file_format = 'PNG'; out.save(); bpy.data.images.remove(out)
    bpy.data.objects.remove(cam); bpy.data.worlds.remove(w); bpy.data.scenes.remove(cena)
    log('atlas do arbusto renderizado', ATLAS)
img = bpy.data.images.get('arbusto_atlas') or bpy.data.images.load(ATLAS); img.name = 'arbusto_atlas'
img.reload(); img.pack()
card_m = bpy.data.materials.get('arbusto_card') or bpy.data.materials['arvore_card'].copy()
card_m.name = 'arbusto_card'
next(n for n in card_m.node_tree.nodes if n.type == 'TEX_IMAGE').image = img
zt = 0.72 * (hi.z / S)  # the top card at ~3/4 of the shrub's height
bm = bmesh.new()
for k, quad in enumerate((
        [(-0.5, 0, 0), (0.5, 0, 0), (0.5, 0, 1), (-0.5, 0, 1)],
        [(0, -0.5, 0), (0, 0.5, 0), (0, 0.5, 1), (0, -0.5, 1)],
        [(-0.5, -0.5, zt), (0.5, -0.5, zt), (0.5, 0.5, zt), (-0.5, 0.5, zt)])):
    f = bm.faces.new([bm.verts.new(v) for v in quad])
uvl = bm.loops.layers.uv.new('UVMap')
for k, f in enumerate(bm.faces):
    for l, (u, v) in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[uvl].uv = ((k + u) / 3, v)
leve = bpy.data.meshes.new('arbusto_card'); bm.to_mesh(leve); bm.free(); leve['t13'] = 1; leve.materials.append(card_m)
rv = random.Random(7); n_arb = 0
ref_w = REF.dimensions.x; ref_h = REF.dimensions.z
for o in [o for o in bpy.data.objects if o.name.startswith('arbusto_') and o.data and o.data.name == 'arbusto_domo']:
    k = o.dimensions.x / ref_w; kz = o.dimensions.z / ref_h
    a = bpy.data.objects.new('T13_arbusto', leve); a['t13'] = 1; ENT.users_collection[0].objects.link(a)
    a.parent = ENT; a.matrix_parent_inverse = ENT.matrix_world.inverted()
    base = o.matrix_world.translation
    a.matrix_world = Matrix.Translation((base.x, base.y, 0)) @ Matrix.Rotation(rv.uniform(0, math.pi), 4, 'Z') @ Matrix.Diagonal((k * S, k * S, kz * S, 1))
    a.hide_render = True  # Cycles (photos, bake) keeps the real shrubs; this copy is only for the site
    n_arb += 1
log(n_arb, 'arbustos (cards) para o site, malha compartilhada de 3 faces')

if SALVAR:
    bpy.ops.wm.save_mainfile()
    log('salvo', bpy.data.filepath)
