# T23 render-only look for the hero, the approach and the upper cut (applied at run time, never saved):
#  - horizonte(): clean horizon. The far grass (grama_longe) fades to Transparent with camera distance (LONGE_*), and
#    behind it camera rays saw the HDRI's own ground, whose specks were the white dots. Camera rays below the horizon
#    now see a uniform haze (the sky's mean color just above the horizon), so the far grass dissolves into the sunset haze (lighting keeps the HDRI);
#  - ceu(sat, val, hue): a more dramatic sunset seen by camera rays only (lighting and reflections keep the T19 sky);
#  - nevoa(): the T19 aerial haze takes the sunset's warm tone; sol(): the low sun a bit warmer.
import bpy

def ent(n, nome): return next(i for i in n.inputs if i.name == nome and i.enabled)   # Mix nodes repeat names per data type
def sai(n): return next(o for o in n.outputs if o.enabled)

def horizonte(faixa=0.03, sat=1.75, val=1.3, hue=0.485):
    w = bpy.context.scene.world.node_tree
    env = next(n for n in w.nodes if n.type == 'TEX_ENVIRONMENT'); bg = next(n for n in w.nodes if n.type == 'BACKGROUND')
    src = w.nodes['T19_rot'].inputs['Vector'].links[0].from_socket   # world direction (before the T19 turn about z)
    import numpy as np
    im = env.image; W, H = im.size; px = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(H, W, 4)
    lin = int(H * (0.5 + 0.02 / 3.14159))   # mean of the row ~1 deg above the horizon: the haze color
    cor = tuple(px[lin - 3:lin + 3, :, :3].mean(axis=(0, 1))) + (1.0,)
    sep = w.nodes.new('ShaderNodeSeparateXYZ'); mr = w.nodes.new('ShaderNodeMapRange'); lp = w.nodes.new('ShaderNodeLightPath')
    mul = w.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'
    mx = w.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; ent(mx, 'B').default_value = cor
    mr.interpolation_type = 'SMOOTHSTEP'; mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = -faixa, 0.0
    mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = 1.0, 0.0
    w.links.new(src, sep.inputs[0]); w.links.new(sep.outputs['Z'], mr.inputs['Value'])
    w.links.new(mr.outputs['Result'], mul.inputs[0]); w.links.new(lp.outputs['Is Camera Ray'], mul.inputs[1])
    w.links.new(mul.outputs[0], ent(mx, 'Factor'))
    w.links.new(bg.inputs['Color'].links[0].from_socket, ent(mx, 'A')); w.links.new(sai(mx), bg.inputs['Color'])
    print('T23 nevoa do horizonte', [round(float(c), 3) for c in cor], flush=True)
    # the far grass texture, shrunk to sub-pixel size near the horizon, reads as grain: flat mean color, matte
    nt = bpy.data.materials['grama_longe'].node_tree; p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tx = p.inputs['Base Color'].links[0].from_node if p.inputs['Base Color'].is_linked else None
    while tx and tx.type != 'TEX_IMAGE':  # walk back through the T19 variation mixes to the image
        tx = next((l.from_node for i in tx.inputs if i.is_linked for l in i.links if l.from_node.type in ('TEX_IMAGE', 'MIX')), None)
    if tx:
        g = np.empty(tx.image.size[0] * tx.image.size[1] * 4, np.float32); tx.image.pixels.foreach_get(g)
        media = tuple(g.reshape(-1, 4)[:, :3].mean(axis=0)) + (1.0,)
        # nodes['T23_textura'] factor: 0 = flat (hero), 1 = the textured grass (seen from high up, render_aproximacao)
        orig = p.inputs['Base Color'].links[0].from_socket
        mt = nt.nodes.new('ShaderNodeMix'); mt.name = 'T23_textura'; mt.data_type = 'RGBA'
        ent(mt, 'Factor').default_value = 0.0; ent(mt, 'A').default_value = media
        nt.links.new(orig, ent(mt, 'B')); nt.links.new(sai(mt), p.inputs['Base Color'])
    for nome in ('Normal', 'Roughness'):
        for l in list(p.inputs[nome].links): nt.links.remove(l)
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output)
    for l in list(out.inputs['Displacement'].links): nt.links.remove(l)
    p.inputs['Roughness'].default_value = 1.0; p.inputs['Specular IOR Level'].default_value = 0.0
    # its fade to Transparent (LONGE_*, 70-260 m) is stochastic and stays grainy even at 256 samples: fade instead to an
    # emission of exactly the haze the camera sees there (same color, strength and ceu() boost), which is deterministic
    mx = nt.nodes['LONGE_mix']; tr = nt.nodes['LONGE_tr']
    em = nt.nodes.new('ShaderNodeEmission'); hs = nt.nodes.new('ShaderNodeHueSaturation')
    hs.inputs['Hue'].default_value, hs.inputs['Saturation'].default_value, hs.inputs['Value'].default_value = hue, sat, val
    hs.inputs['Color'].default_value = cor; nt.links.new(hs.outputs['Color'], em.inputs['Color'])
    em.inputs['Strength'].default_value = bg.inputs['Strength'].default_value
    sock = next(i for i in mx.inputs if i.is_linked and i.links[0].from_node == tr)
    nt.links.new(em.outputs[0], sock)
    import colorsys   # the same boost in Python (Hue/Saturation node math), for the compositor haze color
    h, s_, v = colorsys.rgb_to_hsv(*map(float, cor[:3])); h = (h + hue - 0.5) % 1; s_ = min(1, s_ * sat); v *= val
    k = bg.inputs['Strength'].default_value
    return tuple(c * k for c in colorsys.hsv_to_rgb(h, s_, v)) + (1.0,)
def ceu(sat=1.7, val=1.25, hue=0.49):
    w = bpy.context.scene.world.node_tree
    env = next(n for n in w.nodes if n.type == 'TEX_ENVIRONMENT')
    bg = next(n for n in w.nodes if n.type == 'BACKGROUND')
    lp = w.nodes.new('ShaderNodeLightPath'); hsv = w.nodes.new('ShaderNodeHueSaturation'); mx = w.nodes.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    hsv.inputs['Hue'].default_value, hsv.inputs['Saturation'].default_value, hsv.inputs['Value'].default_value = hue, sat, val
    fonte = bg.inputs['Color'].links[0].from_socket   # after horizonte(): the env color with the haze below the horizon
    w.links.new(fonte, hsv.inputs['Color'])
    w.links.new(lp.outputs['Is Camera Ray'], ent(mx, 'Factor'))
    w.links.new(fonte, ent(mx, 'A')); w.links.new(hsv.outputs['Color'], ent(mx, 'B'))
    w.links.new(sai(mx), bg.inputs['Color'])
    return hsv

def nevoa(cor=(0.95, 0.68, 0.58, 1.0)):
    n = bpy.context.scene.compositing_node_group.nodes['T19c_mix']; ent(n, 'B').default_value = cor

def sol(fator=1.1, cor=(1.0, 0.62, 0.38)):
    s = bpy.data.objects.get('Sol')
    if s: s.data.energy *= fator; s.data.color = cor

def aplicar(cam_data):
    neb = horizonte(sat=1.75, val=1.3, hue=0.485); sol(); hsv = ceu(1.75, 1.3, 0.485)
    nevoa(neb)   # the T19 aerial haze takes the horizon's color, so near and far haze agree
    cam_data.clip_end = 30000
    return hsv
