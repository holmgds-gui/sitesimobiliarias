# T19 step 12, Realism: photographic finish. AgX at medium (base) contrast; after the aerial haze of step 9 the compositor adds a
# very light lens dispersion (chromatic aberration at the edges) and a soft vignette. Depth of field lives in render_ambientes.py
# (focus on the camera's target, f/5.6 indoors, f/2.8 for the far exterior views). The lenses stay as they are: every photo
# must match its 3D camera on the site exactly (same vertical fov), so the focal length is not ours to change.
import bpy

s = bpy.context.scene
s.view_settings.view_transform = 'AgX'
try: s.view_settings.look = 'AgX - Base Contrast'
except TypeError as e: print('T19 12 aviso: look', e)

g = s.compositing_node_group
assert g and g.name == 'T19_comp', 'step 9 builds the compositor'
for n in [n for n in g.nodes if n.name.startswith('T19c_r_')]: g.nodes.remove(n)
sock = lambda l, i: next(x for x in l if x.identifier == i)
mix = g.nodes['T19c_mix']; out = g.nodes['T19c_out']
def no(tipo, nome, x, y=0):
    n = g.nodes.new(tipo); n.name = n.label = 'T19c_r_' + nome; n.location = (x, y); return n
ca = no('CompositorNodeLensdist', 'ca', 250); ca.inputs['Dispersion'].default_value = 0.006
g.links.new(sock(mix.outputs, 'Result_Color'), ca.inputs['Image'])
el = no('CompositorNodeEllipseMask', 'elipse', 250, -300)
el.inputs['Size'].default_value = (1.25, 1.35); el.inputs['Value'].default_value = 1.0
bl = no('CompositorNodeBlur', 'blur', 450, -300); bl.inputs['Size'].default_value = (420, 420)   # px at 1920 wide
g.links.new(el.outputs['Mask'], bl.inputs['Image'])
mr = no('ShaderNodeMapRange', 'faixa', 600, -300)
mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = 0.80, 1.0   # corners lose ~20 %
g.links.new(bl.outputs['Image'], mr.inputs['Value'])
vg = no('ShaderNodeMix', 'vinheta', 750); vg.data_type = 'RGBA'; vg.blend_type = 'MULTIPLY'; vg.inputs['Factor'].default_value = 1
g.links.new(ca.outputs['Image'], sock(vg.inputs, 'A_Color'))
g.links.new(mr.outputs['Result'], sock(vg.inputs, 'B_Color'))  # value -> grey
g.links.new(sock(vg.outputs, 'Result_Color'), out.inputs[0])
print('T19 12 realism ok:', s.view_settings.look)
