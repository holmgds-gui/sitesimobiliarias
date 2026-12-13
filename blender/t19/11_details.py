# T19 step 11, Details: baseboards on every inner wall face (7 cm, white lacquer), sockets and switches, a lever handle on the
# bathroom door, drains in the showers, and grime at the foot of the outside walls (render-only node, removed for the GLB).
# Geometry goes in Detalhes_render (photos only); upper-floor pieces under "Superior". Idempotent: T19 details are rebuilt.
import bpy, bmesh, random
from mathutils import Vector

COL = bpy.data.collections['Detalhes_render']; SUP = bpy.data.objects['Superior']
for o in [o for o in bpy.data.objects if o.get('t19_det')]: bpy.data.objects.remove(o)
random.seed(19)

def bb(o):
    c = [o.matrix_world @ Vector(v) for v in o.bound_box]
    return Vector([min(p[i] for p in c) for i in range(3)]), Vector([max(p[i] for p in c) for i in range(3)])
salas = [(bb(o), 3.0 if o['andar'] == 'Superior' else 0.0, o['nome']) for o in bpy.data.objects if o.name.startswith('room_')]
def sala_de(p):
    for (a, b), piso, nome in salas:
        if a.x <= p.x <= b.x and a.y <= p.y <= b.y and piso - 0.1 <= p.z <= piso + 2.9: return nome
    return None

def caixa(bm, centro, eixo_l, eixo_n, larg, esp, alt, z0, mat=0):  # box along eixo_l, thick along eixo_n, from z0 up
    l = Vector(eixo_l) * larg / 2; n = Vector(eixo_n) * esp
    base = [centro - l, centro + l, centro + l + n, centro - l + n]
    vs = [bm.verts.new((p.x, p.y, z0)) for p in base] + [bm.verts.new((p.x, p.y, z0 + alt)) for p in base]
    for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        bm.faces.new([vs[i] for i in f]).material_index = mat

def objeto(nome, bm, mats, superior):
    me = bpy.data.meshes.new(nome); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    o = bpy.data.objects.new(nome, me); COL.objects.link(o); o['t19_det'] = True
    if superior: o.parent = SUP; o.matrix_parent_inverse = SUP.matrix_world.inverted()
    return o

laca, esq = bpy.data.materials['laca'], bpy.data.materials['esquadria']
cont = {}
for andar, piso in (('Terreo', 0.0), ('Superior', 3.0)):
    par = bpy.data.objects[f'{andar}_parede']; M = par.matrix_world; R = M.to_3x3()
    bm = bmesh.new(); trechos = []
    for f in par.data.polygons:
        n = (R @ f.normal).normalized()
        if abs(n.z) > 0.1: continue
        vs = [M @ par.data.vertices[i].co for i in f.vertices]
        pe = [v for v in vs if abs(v.z - piso) < 0.02]
        if len(pe) < 2: continue
        a, b = pe[0], pe[1]
        if (b - a).length < 0.3: continue
        meio = (a + b) / 2
        if not sala_de(meio + n * 0.3 + Vector((0, 0, 0.5))): continue   # inner faces only
        d = (b - a).normalized()
        caixa(bm, meio, d, n, (b - a).length, 0.015, 0.07, piso)
        trechos.append((meio, d, n, (b - a).length, sala_de(meio + n * 0.3 + Vector((0, 0, 0.5)))))
    # one socket per long wall stretch (30 cm high), one switch at 1.10 m on the first stretch of each room
    feitos = set()
    for meio, d, n, comp, sala in trechos:
        if comp > 1.5:
            caixa(bm, meio + d * (comp / 4), d, n, 0.08, 0.008, 0.12, piso + 0.25, 1)
        if sala not in feitos and comp > 0.8:
            caixa(bm, meio - d * (comp / 2 - 0.25), d, n, 0.08, 0.008, 0.12, piso + 1.04, 1); feitos.add(sala)
    cont[andar] = len(trechos)
    objeto(f'T19_rodape_{andar}', bm, [laca, laca], andar == 'Superior')

# bathroom door lever and shower drains
bm = bmesh.new()
p = bpy.data.objects['bm_porta']; a, b = bb(p)
ln = Vector((1, 0, 0)) if b.x - a.x > b.y - a.y else Vector((0, 1, 0)); nn = Vector((ln.y, ln.x, 0))
c = (a + b) / 2; c = c - ln * ((b - a).dot(ln) / 2 - 0.07)
for lado in (1, -1):
    caixa(bm, c + nn * lado * ((b - a).dot(nn) / 2), ln, nn * lado, 0.14, 0.05, 0.02, a.z + 1.0)
for pre in ('b01', 'b02', 'bm'):
    bp = bpy.data.objects[f'{pre}_box_piso']; a, b = bb(bp); c = (a + b) / 2
    caixa(bm, Vector((c.x, c.y - 0.05, 0)), (1, 0, 0), (0, 1, 0), 0.1, 0.1, 0.002, b.z)
objeto('T19_ferragens', bm, [esq], True)

# grime at the foot of the outside walls (boundary walls and neighbours): darker, rougher in the first ~40 cm, patchy
for nome in ('muro', 'viz_a', 'viz_b', 'viz_areia', 'viz_concreto'):
    m = bpy.data.materials.get(nome)
    if not m: continue
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    for n in [n for n in nt.nodes if n.name.startswith('T19r_suj')]:
        if n.name == 'T19r_suj':
            src = next(s for s in n.inputs if s.identifier == 'A_Color')
            if src.is_linked:
                for l in list(next(s for s in n.outputs if s.identifier == 'Result_Color').links): nt.links.new(src.links[0].from_socket, l.to_socket)
        nt.nodes.remove(n)
    alvo = b.inputs['Base Color']
    geo = nt.nodes.new('ShaderNodeNewGeometry'); geo.name = 'T19r_sujgeo'
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); sep.name = 'T19r_sujsep'; nt.links.new(geo.outputs['Position'], sep.inputs[0])
    ru = nt.nodes.new('ShaderNodeTexNoise'); ru.name = 'T19r_sujru'; ru.inputs['Scale'].default_value = 3.0
    nt.links.new(geo.outputs['Position'], ru.inputs['Vector'])
    h = nt.nodes.new('ShaderNodeMath'); h.name = 'T19r_sujh'; h.operation = 'MULTIPLY_ADD'   # height + noise wobble
    nt.links.new(ru.outputs['Fac'], h.inputs[0]); h.inputs[1].default_value = 0.25; nt.links.new(sep.outputs['Z'], h.inputs[2])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.name = 'T19r_sujmr'
    mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = 0.15, 0.55
    mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = 0.35, 0.0
    nt.links.new(h.outputs[0], mr.inputs['Value'])
    mx = nt.nodes.new('ShaderNodeMix'); mx.name = 'T19r_suj'; mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'
    sA = next(s for s in mx.inputs if s.identifier == 'A_Color'); sB = next(s for s in mx.inputs if s.identifier == 'B_Color')
    if alvo.is_linked: nt.links.new(alvo.links[0].from_socket, sA)
    else: sA.default_value = alvo.default_value[:]
    sB.default_value = (0.55, 0.5, 0.45, 1)
    nt.links.new(mr.outputs['Result'], mx.inputs['Factor'])
    nt.links.new(next(s for s in mx.outputs if s.identifier == 'Result_Color'), alvo)
print('T19 11 details ok: rodapes', cont)
