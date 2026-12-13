# T19 step 6, Objects: dressing in an architecture-magazine measure. CC0 models from Poly Haven (downloaded once to
# blender/ph_modelos, images packed into the .blend), placed on the furniture they belong to; sheer linen curtains on ceiling
# tracks at the suites' and the living room's glass. Everything goes in Detalhes_render (photos only, not the GLB); upper-floor
# pieces are parented to "Superior" so the site's floor cutaway hides them. Idempotent: earlier T19 objects are removed first.
import bpy, bmesh, json, math, os, urllib.request
from mathutils import Vector, Matrix

AQUI = os.path.dirname(bpy.data.filepath)
CACHE = os.path.join(AQUI, 'ph_modelos')
COL = bpy.data.collections['Detalhes_render']
SUP = bpy.data.objects['Superior']

for o in [o for o in bpy.data.objects if o.get('t19_obj')]: bpy.data.objects.remove(o)
bpy.ops.outliner.orphans_purge(do_recursive=True)

def baixar(aid):
    pasta = os.path.join(CACHE, aid); arq = os.path.join(pasta, f'{aid}_1k.blend')
    if os.path.exists(arq): return arq
    req = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'blender-scene-tool'}), timeout=60).read()
    info = json.loads(req(f'https://api.polyhaven.com/files/{aid}'))['blend']['1k']['blend']
    for rel, f in info.get('include', {}).items():
        os.makedirs(os.path.join(pasta, os.path.dirname(rel)), exist_ok=True)
        open(os.path.join(pasta, rel), 'wb').write(req(f['url']))
    os.makedirs(pasta, exist_ok=True); open(arq, 'wb').write(req(info['url']))
    return arq

_cache = {}
def modelo(aid):  # a fresh copy of the asset's objects (first time: appended; then copies sharing the mesh data)
    if aid not in _cache:
        with bpy.data.libraries.load(baixar(aid), link=False) as (src, dst):
            dst.objects = [n for n in src.objects]
        objs = [o for o in dst.objects if o and o.type in ('MESH', 'EMPTY') and not o.hide_render and 'stash' not in o.name.lower()]  # the files carry hidden preview spheres
        for im in bpy.data.images:
            if im.filepath and not im.packed_file and aid in im.filepath:
                try: im.pack()
                except RuntimeError: pass
        _cache[aid] = objs
        return objs
    mapa = {o: o.copy() for o in _cache[aid]}
    for o, c in mapa.items():
        if o.parent in mapa: c.parent = mapa[o.parent]
    return list(mapa.values())

def bbox(objs):
    bpy.context.view_layer.update()
    ps = [o.matrix_world @ Vector(v) for o in objs if o.type == 'MESH' for v in o.bound_box]
    return Vector([min(p[i] for p in ps) for i in range(3)]), Vector([max(p[i] for p in ps) for i in range(3)])

def por(aid, onde, giro=0.0, escala=1.0):
    objs = modelo(aid)
    for o in objs:
        if o.name not in COL.objects: COL.objects.link(o)
        for c in list(o.users_collection):
            if c != COL: c.objects.unlink(o)
        o['t19_obj'] = True
    raizes = [o for o in objs if o.parent not in objs]
    for r in raizes: r.matrix_world = Matrix.Rotation(giro, 4, 'Z') @ Matrix.Scale(escala, 4) @ r.matrix_world
    a, b = bbox(objs)
    d = Vector(onde) - Vector(((a.x + b.x) / 2, (a.y + b.y) / 2, a.z))
    for r in raizes: r.matrix_world.translation += d
    if onde[2] > 2.9:
        for r in raizes:
            mw = r.matrix_world.copy(); r.parent = SUP; r.matrix_parent_inverse = SUP.matrix_world.inverted(); r.matrix_world = mw
    return objs

def topo(nome, fx=0.5, fy=0.5):  # point on top of an object, at a fraction of its footprint
    o = bpy.data.objects[nome]; a, b = bbox([o])
    return (a.x + fx * (b.x - a.x), a.y + fy * (b.y - a.y), b.z)

# --- living rooms --------------------------------------------------------------------------------------------------------------
por('throw_pillows_01', topo('sofa_base', 0.7, 0.4), giro=0)
por('wooden_bowl_01', topo('mesa_centro_estar', 0.35, 0.5))
por('book_encyclopedia_set_01', topo('mesa_centro_estar', 0.72, 0.5), giro=math.radians(90), escala=0.7)
por('potted_plant_01', (22.35, 4.85, 0.0), escala=1.3)                 # living room corner, by the glass
por('calathea_orbifolia_01', (19.55, 4.85, 0.0))                       # TV room corner
# --- kitchen, dining, bar -------------------------------------------------------------------------------------------------------
por('wooden_bowl_02', topo('ilha_tampo', 0.35, 0.5))
por('pot_enamel_01', topo('cozinha_tampo', 0.25, 0.5))
por('vintage_electric_kettle', topo('cozinha_tampo', 0.4, 0.5))
por('carved_wooden_plate', topo('mesa_jantar', 0.3, 0.5))
for i, g in enumerate(o for o in por('wine_bottles_01', topo('bar_tampo', 0.5, 0.5)) if o.parent is None):
    g.matrix_world.translation.x += (i - 1.5) * 0.1  # the four bottles share one origin: line them up
# --- bedrooms and office --------------------------------------------------------------------------------------------------------
for c in ('master', 's01', 's02', 's03'):
    por('standing_picture_frame_01', topo(f'cama_{c}_mesa-1.3', 0.5, 0.5))
por('anthurium_botany_01', (21.9, 12.5, 3.0))                          # master suite corner
por('book_encyclopedia_set_01', topo('escrit_mesa', 0.75, 0.5), escala=0.8)
# --- outside: planters by the pool deck and the entrance ------------------------------------------------------------------------
por('planter_box_01', (8.3, 0.6, 0.0)); por('planter_box_01', (0.6, 4.7, 0.0), giro=math.radians(90))
por('potted_plant_04', (25.6, 4.3, 0.0))

# --- curtains: sheer linen, gathered at both ends of the suites' and the living room's glass, on a graphite ceiling track ---------
cor = bpy.data.materials.get('cortina') or bpy.data.materials.new('cortina'); cor.use_nodes = True
nt = cor.node_tree; nt.nodes.clear()
pb = nt.nodes.new('ShaderNodeBsdfPrincipled'); pb.inputs['Base Color'].default_value = (0.78, 0.75, 0.69, 1)
pb.inputs['Roughness'].default_value = 0.8; pb.inputs['Sheen Weight'].default_value = 0.5
tl = nt.nodes.new('ShaderNodeBsdfTranslucent'); tl.inputs['Color'].default_value = (0.8, 0.76, 0.68, 1)
mx = nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = 0.35
out = nt.nodes.new('ShaderNodeOutputMaterial')
nt.links.new(pb.outputs[0], mx.inputs[1]); nt.links.new(tl.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs['Surface'])
esq = bpy.data.materials['esquadria']

salas = []
for o in bpy.data.objects:
    if o.name.startswith('room_') and (o['nome'].startswith('Suíte') or o['nome'] == 'Sala de Estar'):
        a, b = bbox([o]); salas.append((o['nome'], a, b, 3.0 if o['andar'] == 'Superior' else 0.0))
bm = bmesh.new(); n_cort = 0
def painel(x0, x1, eixo, plano, z0, z1):  # pleated panel along `eixo` (0 = x), its plane at `plano` on the other axis
    passos = max(4, int(abs(x1 - x0) / 0.04))
    vs = []
    for i in range(passos + 1):
        t = x0 + (x1 - x0) * i / passos; dz = 0.035 * math.sin(i * math.pi / 1.5)
        for z in (z0, z1):
            p = [0, 0, z]; p[eixo] = t; p[1 - eixo] = plano + dz; vs.append(bm.verts.new(p))
    for i in range(passos): bm.faces.new((vs[2 * i], vs[2 * i + 2], vs[2 * i + 3], vs[2 * i + 1]))
def barra(a, b):  # thin box between two corners: the track
    x0, y0, z0 = a; x1, y1, z1 = b
    v = [bm.verts.new(p) for p in ((x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1))]
    for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        bm.faces.new([v[i] for i in f]).material_index = 1
for vid in ('Terreo_vidro', 'Superior_vidro'):
    o = bpy.data.objects[vid]; bmv = bmesh.new(); bmv.from_mesh(o.data); bmv.transform(o.matrix_world)
    ilhas, vistos = [], set()
    for v in bmv.verts:
        if v.index in vistos: continue
        st, comp = [v], []
        while st:
            x = st.pop()
            if x.index in vistos: continue
            vistos.add(x.index); comp.append(x.co.copy()); st += [e.other_vert(x) for e in x.link_edges]
        ilhas.append((Vector([min(p[i] for p in comp) for i in range(3)]), Vector([max(p[i] for p in comp) for i in range(3)])))
    bmv.free()
    for a, b in ilhas:
        ex = 0 if b.x - a.x < b.y - a.y else 1; ln = 1 - ex; meio = (a[ex] + b[ex]) / 2
        if b[ln] - a[ln] < 0.8 or b.z - a.z < 1.5: continue      # small windows and railings: no curtain
        for nome, ra, rb, piso in salas:
            if not (ra[ln] - 0.1 < (a[ln] + b[ln]) / 2 < rb[ln] + 0.1 and ra[ex] - 0.25 < meio < rb[ex] + 0.25 and abs(a.z - piso) < 0.3): continue
            lado = 1 if (ra[ex] + rb[ex]) / 2 > meio else -1         # into the room
            plano = meio + lado * 0.14; z1 = piso + 2.76
            for l0, l1 in ((a[ln], a[ln] + 0.45), (b[ln] - 0.45, b[ln])):
                painel(l0, l1, ln, plano, piso + 0.015, z1 - 0.03)
            p, q = [0, 0, z1 - 0.03], [0, 0, z1]
            p[ln], q[ln] = a[ln], b[ln]; p[ex], q[ex] = plano - 0.02, plano + 0.02
            barra(p, q); n_cort += 1
            break
me = bpy.data.meshes.new('T19_cortinas'); bm.to_mesh(me); bm.free()
me.materials.append(cor); me.materials.append(esq)
for pol in me.polygons: pol.use_smooth = True
for andar, sel in (('t', lambda z: z < 2.9), ('s', lambda z: z >= 2.9)):
    m2 = me.copy(); bm2 = bmesh.new(); bm2.from_mesh(m2)
    bmesh.ops.delete(bm2, geom=[f for f in bm2.faces if not sel(f.calc_center_median().z)], context='FACES')
    bm2.to_mesh(m2); bm2.free()
    ob = bpy.data.objects.new(f'T19_cortinas_{andar}', m2); COL.objects.link(ob); ob['t19_obj'] = True
    if andar == 's': ob.parent = SUP; ob.matrix_parent_inverse = SUP.matrix_world.inverted()
    sol = ob.modifiers.new('esp', 'SOLIDIFY'); sol.thickness = 0.004
bpy.data.meshes.remove(me)

# pool shell: the water box had nothing under it, so through clear water the pool read as a dark pond; light aqua tiles
ag = bpy.data.objects['Terreno_agua']; a, b = bbox([ag])
pis = bpy.data.materials.get('piscina_azulejo') or bpy.data.materials.new('piscina_azulejo'); pis.use_nodes = True
pb = next(n for n in pis.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
pb.inputs['Base Color'].default_value = (0.42, 0.68, 0.74, 1); pb.inputs['Roughness'].default_value = 0.3
bm = bmesh.new(); e = 0.004
x0, y0, x1, y1, z0, z1 = a.x + e, a.y + e, b.x - e, b.y - e, a.z + e, b.z - 0.02
v = [bm.verts.new(p) for p in ((x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1))]
for f in ((0, 1, 2, 3), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):  # floor and walls, facing in
    bm.faces.new([v[i] for i in f])
pm = bpy.data.meshes.new('T19_piscina'); bm.to_mesh(pm); bm.free(); pm.materials.append(pis)
po = bpy.data.objects.new('T19_piscina', pm); COL.objects.link(po); po['t19_obj'] = True
print('T19 06 objects ok:', len([o for o in bpy.data.objects if o.get('t19_obj')]), 'objetos,', n_cort, 'janelas com cortina')
