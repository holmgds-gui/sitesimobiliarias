# T19 step 3, Color: one warm palette with physical albedos (linear). No pure white: the whites sit at 0.70-0.80 with a warm cast;
# woods stay in three tones (light oak furniture, mid floor, dark walnut), frames graphite, outdoor paving a warm stone.
import bpy

def bsdf(m): return next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
def cor(nome, rgb, rug=None):
    b = bsdf(bpy.data.materials[nome])
    b.inputs['Base Color'].default_value = (*rgb, 1)
    if rug is not None: b.inputs['Roughness'].default_value = rug

def sock(lista, ident): return next(s for s in lista if s.identifier == ident)  # Mix has A/B/Result per type: pick the colour ones

def tom(nome, rgb):  # textured base colour: multiply the texture by a tint (one node, reused on later runs)
    m = bpy.data.materials[nome]; nt = m.node_tree; b = bsdf(m)
    n = nt.nodes.get('T19_tom')
    if n: src = next(l.from_socket for s in n.inputs for l in s.links)
    else:
        src = b.inputs['Base Color'].links[0].from_socket
        n = nt.nodes.new('ShaderNodeMix'); n.name = 'T19_tom'
    n.data_type = 'RGBA'; n.blend_type = 'MULTIPLY'; n.inputs['Factor'].default_value = 1
    for s in n.inputs:
        for l in list(s.links): nt.links.remove(l)
    nt.links.new(src, sock(n.inputs, 'A_Color')); nt.links.new(sock(n.outputs, 'Result_Color'), b.inputs['Base Color'])
    sock(n.inputs, 'B_Color').default_value = (*rgb, 1)

# whites, warm, albedo ~0.75 (they were 0.82-0.95)
cor('laje', (0.78, 0.76, 0.72))          # slabs, ceilings, mouldings
cor('laca', (0.74, 0.72, 0.68))          # white lacquer joinery
cor('quartzo', (0.76, 0.75, 0.72))       # worktops
cor('loucas', (0.80, 0.80, 0.78))        # sanitaryware
cor('eletro', (0.76, 0.76, 0.75))
cor('cupula', (0.80, 0.76, 0.68))        # lamp shades
cor('faixa', (0.72, 0.72, 0.68))         # road markings
cor('toalha', (0.72, 0.68, 0.60))
tom('parede', (1.06, 1.02, 0.95))        # white stucco: linear ~0.72 / 0.69 / 0.64, warm
# metals: the house's dark metal follows the frames' graphite
for m in ('metal', 'metal_aro'): cor(m, (0.045, 0.045, 0.05), 0.35)
print('T19 03 color ok')
