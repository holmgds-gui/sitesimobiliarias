# T19 step 5, Materials: clear glass (IOR 1.5, reflections; shadow rays pass so the sun gets in), pool water with absorption and
# ripples, sheen on fabrics, and displacement as bump only (true displacement on low-poly faces caused the pits of T17).
# Render-only, like step 4: nodes named "T19r_..." and the BSDF values kept in m['t19_glb'] are undone by assar_luz.py
# before the bake and the GLB, so the site's 3D stays as it is (opaque frosted glass there).
import bpy

def bsdf(m): return next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
def saida(m): return next(n for n in m.node_tree.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output)

def valores(m, **v):  # set BSDF inputs, remembering the GLB's values the first time
    b = bsdf(m); glb = dict(m.get('t19_glb', {}))
    for k, x in v.items():
        k = k.replace('_', ' ')
        if k not in glb:
            d = b.inputs[k].default_value
            glb[k] = list(d) if hasattr(d, '__len__') else d
        b.inputs[k].default_value = x
    m['t19_glb'] = glb

def limpar(m):  # remove this step's render-only nodes, keeping BSDF -> output
    nt = m.node_tree
    for n in [n for n in nt.nodes if n.name.startswith('T19r_m')]: nt.nodes.remove(n)
    nt.links.new(bsdf(m).outputs[0], saida(m).inputs['Surface'])

def no(m, tipo, nome, x, y):
    n = m.node_tree.nodes.new(tipo); n.name = n.label = 'T19r_m' + nome; b = bsdf(m); n.location = (b.location.x + x, b.location.y + y); return n

def sombra_passa(m, cor):  # shading = the BSDF, shadow rays = a tinted Transparent: daylight crosses the glass without caustics
    nt = m.node_tree
    lp = no(m, 'ShaderNodeLightPath', 'lp', 150, 300); tr = no(m, 'ShaderNodeBsdfTransparent', 'tr', 150, -250)
    tr.inputs['Color'].default_value = (*cor, 1)
    mx = no(m, 'ShaderNodeMixShader', 'mix', 350, 0)
    nt.links.new(lp.outputs['Is Shadow Ray'], mx.inputs[0]); nt.links.new(bsdf(m).outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], saida(m).inputs['Surface'])

# glass: it was opaque and rough (0.8) so the empty rooms of the early site didn't show; the photos want real glass
v = bpy.data.materials['vidro']; limpar(v)
valores(v, Base_Color=(0.92, 0.96, 0.96, 1), Roughness=0.0, IOR=1.5, Transmission_Weight=1.0, Alpha=1.0)
sombra_passa(v, (0.85, 0.9, 0.9))
for nome in ('janela',):  # neighbours' windows: dark reflective glass, no interiors behind them
    valores(bpy.data.materials[nome], Roughness=0.03)

# pool water: refractive, light absorption gives the turquoise with depth, a gentle ripple
a = bpy.data.materials['agua']; limpar(a)
valores(a, Base_Color=(0.85, 0.97, 1.0, 1), Roughness=0.02, IOR=1.33, Transmission_Weight=1.0)
sombra_passa(a, (0.55, 0.85, 0.9))
vol = no(a, 'ShaderNodeVolumeAbsorption', 'vol', 350, -300); vol.inputs['Color'].default_value = (0.35, 0.82, 0.88, 1); vol.inputs['Density'].default_value = 0.35
a.node_tree.links.new(vol.outputs[0], saida(a).inputs['Volume'])
ru = no(a, 'ShaderNodeTexNoise', 'ondas', -500, -400); ru.inputs['Scale'].default_value = 1.5; ru.inputs['Detail'].default_value = 4
bump = no(a, 'ShaderNodeBump', 'bump', -250, -400); bump.inputs['Strength'].default_value = 0.15; bump.inputs['Distance'].default_value = 0.02
a.node_tree.links.new(ru.outputs['Fac'], bump.inputs['Height']); a.node_tree.links.new(bump.outputs['Normal'], bsdf(a).inputs['Normal'])

# fabrics: sheen catches the light on the fibres
for m in bpy.data.materials:
    if m.name in ('tecido', 'almofada', 'tapete', 'toalha', 'taupe') or m.name.startswith('roupa_'):
        valores(m, Sheen_Weight=0.6, Sheen_Roughness=0.45)

# displacement as bump everywhere, at bump strength (true displacement pitted the low-poly faces, T17)
for m in bpy.data.materials:
    if not m.node_tree: continue
    d = [n for n in m.node_tree.nodes if n.type == 'DISPLACEMENT' and n.outputs[0].is_linked]
    if not d: continue
    m.displacement_method = 'BUMP'
    for n in d:
        if not n.inputs['Scale'].is_linked: n.inputs['Scale'].default_value = min(n.inputs['Scale'].default_value, 0.02)
print('T19 05 materials ok')
