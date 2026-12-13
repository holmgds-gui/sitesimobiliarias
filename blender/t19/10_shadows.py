# T19 step 10, Shadows: interior lamps at 2700 K; Cycles light portals on every glazed opening that opens into a room, so the
# sky light comes in cleanly (less noise, right falloff and contact shadows); warm LED coves along the ceilings of the living rooms.
# New lights live in Detalhes_render, upper-floor ones parented to "Superior" (cutaway). Idempotent: T19 lights are rebuilt.
import bpy, bmesh, math
from mathutils import Vector

COL = bpy.data.collections['Detalhes_render']; SUP = bpy.data.objects['Superior']
QUENTE = (1.0, 0.67, 0.40)   # ~2700 K
for o in [o for o in bpy.data.objects if o.get('t19_luz')]: bpy.data.objects.remove(o)

n_lamp = 0
for o in bpy.data.objects:
    if o.type == 'LIGHT' and o.name != 'Sol':
        o.data.color = QUENTE; n_lamp += 1

def luz(nome, tipo, onde, direcao, **k):
    ld = bpy.data.lights.new(nome, tipo)
    for a, v in k.items(): setattr(ld, a, v)
    o = bpy.data.objects.new(nome, ld); COL.objects.link(o); o['t19_luz'] = True
    o.location = onde; o.rotation_euler = Vector(direcao).to_track_quat('-Z', 'Z').to_euler()
    if onde[2] > 2.9: o.parent = SUP; o.matrix_parent_inverse = SUP.matrix_world.inverted()
    return o

def bb(o):
    c = [o.matrix_world @ Vector(v) for v in o.bound_box]
    return Vector([min(p[i] for p in c) for i in range(3)]), Vector([max(p[i] for p in c) for i in range(3)])
salas = [(bb(o), 3.0 if o['andar'] == 'Superior' else 0.0) for o in bpy.data.objects if o.name.startswith('room_')]

n_portal = 0
for vid in ('Terreo_vidro', 'Superior_vidro'):
    o = bpy.data.objects[vid]; bm = bmesh.new(); bm.from_mesh(o.data); bm.transform(o.matrix_world)
    vistos = set()
    for v in bm.verts:
        if v.index in vistos: continue
        st, comp = [v], []
        while st:
            x = st.pop()
            if x.index in vistos: continue
            vistos.add(x.index); comp.append(x.co.copy()); st += [e.other_vert(x) for e in x.link_edges]
        a = Vector([min(p[i] for p in comp) for i in range(3)]); b = Vector([max(p[i] for p in comp) for i in range(3)])
        ex = 0 if b.x - a.x < b.y - a.y else 1; ln = 1 - ex; meio = (a + b) / 2
        if b.z - a.z < 0.4: continue
        for (ra, rb), piso in salas:  # the room this glass opens into: the side its centre lies on
            if not (ra[ln] - 0.05 < meio[ln] < rb[ln] + 0.05 and ra[ex] - 0.3 < meio[ex] < rb[ex] + 0.3 and piso - 0.3 < a.z < piso + 2.0): continue
            dentro = Vector((0, 0, 0)); dentro[ex] = 1 if (ra[ex] + rb[ex]) / 2 > meio[ex] else -1
            p = meio + dentro * 0.06
            pt = luz('T19_portal', 'AREA', p, dentro, shape='RECTANGLE', size=b[ln] - a[ln], size_y=b.z - a.z)
            pt.data.cycles.is_portal = True; n_portal += 1
            break
    bm.free()

# LED coves: a thin upward strip 10 cm under the ceiling along the long walls of the living rooms
for nome in ('Sala de Estar', 'Sala de TV', 'Sala de Jantar'):
    r = next(o for o in bpy.data.objects if o.name.startswith('room_') and o['nome'] == nome)
    (a, b), teto = bb(r), (5.7 if nome == 'Sala de Estar' else 2.7)
    ln = 0 if b.x - a.x > b.y - a.y else 1; ex = 1 - ln
    for lado in (a[ex] + 0.08, b[ex] - 0.08):
        p = (a + b) / 2; p[ex] = lado; p.z = teto
        luz('T19_sanca', 'AREA', p, (0, 0, 1), shape='RECTANGLE', size=b[ln] - a[ln] - 0.2, size_y=0.04,
            energy=15.0 * (b[ln] - a[ln]), color=QUENTE)
print('T19 10 shadows ok:', n_lamp, 'lampadas a 2700 K,', n_portal, 'portais')
