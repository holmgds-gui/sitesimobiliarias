# T19 step 9, Air: aerial perspective in the compositor. The mist pass (60 m to 260 m from the camera) blends geometry towards a
# cool haze, so distant neighbours read lighter and bluer; the sky (depth ~infinite) is left alone. Interiors are nearer than
# 60 m and don't change. Blender 5 compositor: a node group set as scene.compositing_node_group (nodes named T19c_).
import bpy

s = bpy.context.scene
ms = s.world.mist_settings; ms.start, ms.depth, ms.falloff = 60.0, 200.0, 'LINEAR'  # the drone camera is ~50 m from the house: only what lies beyond hazes
for vl in s.view_layers: vl.use_pass_mist = True; vl.use_pass_z = True
NEVOA, FORCA = (0.62, 0.68, 0.82, 1), 0.5

antigo = s.compositing_node_group
if antigo and not antigo.name.startswith('T19'): print('T19 09 aviso: compositor anterior', antigo.name, 'substituido')
g = bpy.data.node_groups.get('T19_comp') or bpy.data.node_groups.new('T19_comp', 'CompositorNodeTree')
g.nodes.clear()
if not any(i.in_out == 'OUTPUT' for i in g.interface.items_tree):
    g.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
def no(tipo, nome, x):
    n = g.nodes.new(tipo); n.name = n.label = 'T19c_' + nome; n.location = (x, 0); return n
rl = no('CompositorNodeRLayers', 'rl', -800)
ceu = no('ShaderNodeMath', 'nao_ceu', -550); ceu.operation = 'LESS_THAN'; ceu.inputs[1].default_value = 5000
g.links.new(rl.outputs['Depth'], ceu.inputs[0])
f1 = no('ShaderNodeMath', 'mist', -350); f1.operation = 'MULTIPLY'
g.links.new(rl.outputs['Mist'], f1.inputs[0]); g.links.new(ceu.outputs[0], f1.inputs[1])
f2 = no('ShaderNodeMath', 'forca', -150); f2.operation = 'MULTIPLY'; f2.inputs[1].default_value = FORCA
g.links.new(f1.outputs[0], f2.inputs[0])
mx = no('ShaderNodeMix', 'mix', 50); mx.data_type = 'RGBA'; mx.blend_type = 'MIX'
sock = lambda l, i: next(x for x in l if x.identifier == i)
g.links.new(f2.outputs[0], mx.inputs['Factor']); g.links.new(rl.outputs['Image'], sock(mx.inputs, 'A_Color'))
sock(mx.inputs, 'B_Color').default_value = NEVOA
out = no('NodeGroupOutput', 'out', 600)
g.links.new(sock(mx.outputs, 'Result_Color'), out.inputs[0])
s.compositing_node_group = g
s.render.use_compositing = True
print('T19 09 air ok')
