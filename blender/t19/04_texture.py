# T19 step 4, Texture: the Poly Haven CC0 sets already in the file (wood_floor, oak_wood_planks, white_stucco, rectangular_paving,
# pavement_05, asphalt_02, leafy_grass; all <= 1K, UV-mapped at real size) stop repeating visibly: a large-scale world-space noise
# varies colour (and roughness) so no two tiles match; the lawn gets dry, yellower patches.
# Render-only: every node added here is named "T19r_..." and assar_luz.py removes them before the bake and the GLB export.
import bpy

def bsdf(m): return next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')

def sock(lista, ident): return next(s for s in lista if s.identifier == ident)  # Mix has A/B/Result per type: the colour ones

def tirar_render(nt):  # same as in assar_luz.py: drop the T19r_ nodes, reconnecting what they wrapped
    for l in [l for l in nt.links if l.from_node.name.startswith('T19r_') and not l.to_node.name.startswith('T19r_')]:
        n, src, to = l.from_node, None, l.to_socket
        while n.name.startswith('T19r_'):  # pass-through: colour A of a Mix, input 0 of a Math
            p = sock(n.inputs, 'A_Color') if n.bl_idname == 'ShaderNodeMix' else n.inputs[0]
            if not p.is_linked: src = None; break
            src = p.links[0].from_socket; n = src.node
        nt.links.remove(l)
        if src: nt.links.new(src, to)
    for n in [n for n in nt.nodes if n.name.startswith('T19r_')]: nt.nodes.remove(n)

def variar(nome, escala, forca, rug=0.0, mancha=None):
    m = bpy.data.materials[nome]; nt = m.node_tree; b = bsdf(m)
    tirar_render(nt)  # rebuild: idempotent
    def no(tipo, nome_no, x, y):
        n = nt.nodes.new(tipo); n.name = n.label = nome_no; n.location = (b.location.x - x, b.location.y - y); return n
    geo = no('ShaderNodeNewGeometry', 'T19r_geo', 900, 600)
    ru = no('ShaderNodeTexNoise', 'T19r_ruido', 700, 600)
    ru.inputs['Scale'].default_value = escala; ru.inputs['Detail'].default_value = 3; ru.inputs['Roughness'].default_value = 0.55
    nt.links.new(geo.outputs['Position'], ru.inputs['Vector'])
    rampa = no('ShaderNodeMapRange', 'T19r_faixa', 500, 600)
    rampa.inputs['From Min'].default_value, rampa.inputs['From Max'].default_value = 0.35, 0.65
    rampa.inputs['To Min'].default_value, rampa.inputs['To Max'].default_value = 1 - forca, 1 + forca
    nt.links.new(ru.outputs['Fac'], rampa.inputs['Value'])
    # colour: base x (1 +- forca); a stain colour, if any, is mixed in where the noise is low
    alvo = b.inputs['Base Color']; src = alvo.links[0].from_socket if alvo.is_linked else None
    var = no('ShaderNodeMix', 'T19r_var', 300, 350); var.data_type = 'RGBA'; var.blend_type = 'MULTIPLY'
    var.inputs['Factor'].default_value = 1
    if src: nt.links.new(src, sock(var.inputs, 'A_Color'))
    else: sock(var.inputs, 'A_Color').default_value = alvo.default_value[:]
    nt.links.new(rampa.outputs['Result'], sock(var.inputs, 'B_Color'))
    saida = sock(var.outputs, 'Result_Color')
    if mancha:
        mix = no('ShaderNodeMix', 'T19r_mancha', 150, 350); mix.data_type = 'RGBA'; mix.blend_type = 'MIX'
        fator = no('ShaderNodeMapRange', 'T19r_fmancha', 300, 700)
        fator.inputs['From Min'].default_value, fator.inputs['From Max'].default_value = 0.5, 0.3   # low noise -> stain
        fator.inputs['To Min'].default_value, fator.inputs['To Max'].default_value = 0.0, mancha[1]
        nt.links.new(ru.outputs['Fac'], fator.inputs['Value']); nt.links.new(fator.outputs['Result'], mix.inputs['Factor'])
        nt.links.new(saida, sock(mix.inputs, 'A_Color')); sock(mix.inputs, 'B_Color').default_value = (*mancha[0], 1)
        saida = sock(mix.outputs, 'Result_Color')
    nt.links.new(saida, alvo)
    if rug:  # roughness wanders with the same noise
        r = b.inputs['Roughness']; rsrc = r.links[0].from_socket if r.is_linked else None
        add = no('ShaderNodeMath', 'T19r_rug', 300, 100); add.operation = 'ADD'; add.use_clamp = True
        if rsrc: nt.links.new(rsrc, add.inputs[0])
        else: add.inputs[0].default_value = r.default_value
        sub = no('ShaderNodeMath', 'T19r_rugv', 450, 100); sub.operation = 'MULTIPLY_ADD'
        nt.links.new(rampa.outputs['Result'], sub.inputs[0]); sub.inputs[1].default_value = rug / forca; sub.inputs[2].default_value = -rug / forca
        nt.links.new(sub.outputs[0], add.inputs[1]); nt.links.new(add.outputs[0], r)

#      material         noise scale (1/m)  colour +-   roughness +-   stain (colour, max mix)
variar('piso',           0.35,  0.10, 0.08)
variar('madeira',        0.5,   0.08, 0.05)
variar('madeira_escura', 0.5,   0.08, 0.05)
variar('piso_ext',       0.25,  0.12, 0.10)
variar('calcada',        0.2,   0.12, 0.10)
variar('asfalto',        0.08,  0.15, 0.10)
variar('parede',         0.3,   0.04)
variar('muro',           0.3,   0.05)
variar('laje',           0.3,   0.03)
variar('grama',          0.12,  0.18, 0.0, ((0.30, 0.28, 0.12), 0.45))
variar('grama_longe',    0.05,  0.20, 0.0, ((0.30, 0.28, 0.12), 0.45))
print('T19 04 texture ok')
