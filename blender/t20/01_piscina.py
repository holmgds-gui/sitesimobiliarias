# T20 item 1: the pool read dark green from above. Cause: the grass planes (Terreno_grama, Entorno_grama_viz_viz, chao_longe,
# z -0.03 to -0.36) run straight through the pool, just under the water, so the water showed grass instead of the shell.
# Render only: the grass turns transparent inside the pool box (nodes T19r_pisc*, dropped for the GLB by assar_luz.py), and the
# shell/water get a lighter aqua. The GLB export also restores the water BSDF from m['t19_glb'], so the site is untouched.
import bpy
from mathutils import Vector

ag = bpy.data.objects['Terreno_agua']; c = [ag.matrix_world @ Vector(v) for v in ag.bound_box]
a = Vector([min(p[i] for p in c) for i in range(3)]); b = Vector([max(p[i] for p in c) for i in range(3)])

for nome in ('grama', 'grama_longe'):
    nt = bpy.data.materials[nome].node_tree
    for n in [n for n in nt.nodes if n.name.startswith('T19r_pisc')]:
        if n.name == 'T19r_pisc':  # relink BSDF -> output before rebuilding
            for l in list(n.outputs[0].links): nt.links.new(n.inputs[1].links[0].from_socket, l.to_socket)
        nt.nodes.remove(n)
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output)
    src = out.inputs['Surface'].links[0].from_socket
    geo = nt.nodes.new('ShaderNodeNewGeometry'); geo.name = 'T19r_piscgeo'
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); sep.name = 'T19r_piscsep'; nt.links.new(geo.outputs['Position'], sep.inputs[0])
    m = None
    for eixo, lo, hi in (('X', a.x, b.x), ('Y', a.y, b.y), ('Z', a.z - 1, b.z)):   # 1 inside the pool box, else 0
        for op, v in (('GREATER_THAN', lo), ('LESS_THAN', hi)):
            t = nt.nodes.new('ShaderNodeMath'); t.name = f'T19r_pisc{eixo}{op[0]}'; t.operation = op
            nt.links.new(sep.outputs[eixo], t.inputs[0]); t.inputs[1].default_value = v
            if m is None: m = t; continue
            mul = nt.nodes.new('ShaderNodeMath'); mul.name = f'T19r_pisc{eixo}{op[0]}m'; mul.operation = 'MULTIPLY'
            nt.links.new(m.outputs[0], mul.inputs[0]); nt.links.new(t.outputs[0], mul.inputs[1]); m = mul
    tr = nt.nodes.new('ShaderNodeBsdfTransparent'); tr.name = 'T19r_pisctr'
    mx = nt.nodes.new('ShaderNodeMixShader'); mx.name = 'T19r_pisc'
    nt.links.new(m.outputs[0], mx.inputs[0]); nt.links.new(src, mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs['Surface'])

pis = bpy.data.materials['piscina_azulejo']; pb = next(n for n in pis.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
pb.inputs['Base Color'].default_value = (0.42, 0.82, 0.84, 1); pb.inputs['Roughness'].default_value = 0.25
w = bpy.data.materials['agua'].node_tree; wb = next(n for n in w.nodes if n.type == 'BSDF_PRINCIPLED')
wb.inputs['Alpha'].default_value = 1.0                  # was 0.9
wb.inputs['Specular IOR Level'].default_value = 0.35    # less mirror of the dusk sky
w.nodes['T19r_mvol'].inputs['Density'].default_value = 0.12
print('T20 01 piscina ok, caixa', [round(v, 2) for v in a], [round(v, 2) for v in b])
s = bpy.context.scene  # the eye reaches the pool floor through 2 grass layers x 2 faces + the water: room for them
s.cycles.transparent_max_bounces = max(s.cycles.transparent_max_bounces, 24); s.cycles.transmission_bounces = max(s.cycles.transmission_bounces, 12)
print('T20 01 bounces', s.cycles.transparent_max_bounces, s.cycles.transmission_bounces, s.cycles.max_bounces)
