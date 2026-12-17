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

def cidade(raio=950, semente=23):
    """Fill the surroundings up to ~raio m with linked copies (collection instances) of the modelled neighbour block,
    never the Aurora house or its lot: copies mirrored along the street at random, with varied heights and roof tones,
    plus cross streets between the rows of blocks. Instances share the meshes, so memory barely grows."""
    import random; rnd = random.Random(semente)
    LOTE = (-1, -1, 27, 16)   # the Aurora lot (blender x0, y0, x1, y1): its trees and shrubs stay out of the copies
    PX, PY, CY = 100.0, 175.0, 7.5   # block period along x and y (the street runs along y, x 32.5-41.5); mirror line y
    bloco = bpy.data.collections.new('T23_quarteirao')
    for o in bpy.data.objects:
        n = o.name
        if o.type not in ('MESH', 'CURVE') or o.hide_render: continue
        if n.startswith('Entorno_grama'): continue   # the ground stays chao_longe / the original block's own
        if not n.startswith(('Entorno_', 'T13_', 'arvore_')): continue   # the geometry-node shrubs stay out: heavy, and invisible from up high
        p = o.matrix_world.translation
        if n.startswith(('arvore_', 'arbusto_', 'T13_arbusto')) and LOTE[0] <= p.x <= LOTE[2] and LOTE[1] <= p.y <= LOTE[3]: continue
        bloco.objects.link(o)
    # per-copy roof/wall tone: the instancer's custom properties (0 on the original objects, which keep their look)
    for m in ('viz_a', 'viz_b', 'viz_grafite'):
        mt = bpy.data.materials.get(m)
        if not mt: continue
        nt = mt.node_tree; p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_type = 'INSTANCER'; at.attribute_name = 't23_tom'
        hs = nt.nodes.new('ShaderNodeHueSaturation'); mh = nt.nodes.new('ShaderNodeMath'); mv = nt.nodes.new('ShaderNodeMath')
        mh.operation = 'MULTIPLY_ADD'; mh.inputs[1].default_value, mh.inputs[2].default_value = 0.06, 0.5    # hue 0.5 +- 0.03
        mv.operation = 'MULTIPLY_ADD'; mv.inputs[1].default_value, mv.inputs[2].default_value = 0.6, 1.0     # value 1 +- 0.3
        nt.links.new(at.outputs['Fac'], mh.inputs[0]); nt.links.new(at.outputs['Fac'], mv.inputs[0])
        nt.links.new(mh.outputs[0], hs.inputs['Hue']); nt.links.new(mv.outputs[0], hs.inputs['Value'])
        if p.inputs['Base Color'].is_linked: nt.links.new(p.inputs['Base Color'].links[0].from_socket, hs.inputs['Color'])
        else: hs.inputs['Color'].default_value = p.inputs['Base Color'].default_value
        nt.links.new(hs.outputs['Color'], p.inputs['Base Color'])
    raiz = bpy.context.scene.collection; n = 0
    ni, nj = int(raio // PX), int(raio // PY)
    for i in range(-ni, ni + 1):
        for j in range(-nj, nj + 1):
            if i == 0 and j == 0: continue
            e = bpy.data.objects.new(f'T23_q_{i}_{j}', None); e.instance_type = 'COLLECTION'; e.instance_collection = bloco
            inv = rnd.random() < 0.5
            e.location = (i * PX, j * PY + (2 * CY if inv else 0), 0)
            e.scale = (1, -1 if inv else 1, rnd.uniform(0.85, 1.3))
            e['t23_tom'] = rnd.uniform(-0.5, 0.5)
            raiz.objects.link(e); n += 1
    # cross streets in the gaps between block rows (houses span y -73..88, so the gap is centred on y = 95 + k*175)
    asf = bpy.data.materials['asfalto']
    import bmesh
    me = bpy.data.meshes.new('T23_ruas'); bm = bmesh.new()
    for j in range(-nj - 1, nj + 1):
        y = 95 + j * PY
        v = [bm.verts.new(c) for c in ((-ni * PX - 50, y - 4.5, 0.02), (ni * PX + 90, y - 4.5, 0.02), (ni * PX + 90, y + 4.5, 0.02), (-ni * PX - 50, y + 4.5, 0.02))]
        bm.faces.new(v)
    bm.to_mesh(me); bm.free(); me.materials.append(asf)
    ruas = bpy.data.objects.new('T23_ruas', me); raiz.objects.link(ruas)
    print('T23 cidade:', n, 'copias do quarteirao com', len(bloco.objects), 'objetos', flush=True)

def grama_igual():
    """The far grass (chao_longe) takes the same texture settings as the block's grass, so no lighter rectangle."""
    a, b = bpy.data.materials['grama'].node_tree, bpy.data.materials['grama_longe'].node_tree
    for n in a.nodes:
        m = b.nodes.get(n.name)
        if not m or m.type != n.type or n.type in ('OUTPUT_MATERIAL',): continue
        for i, j in zip(n.inputs, m.inputs):
            if not i.is_linked and not j.is_linked and hasattr(i, 'default_value'):
                try: j.default_value = i.default_value
                except (TypeError, AttributeError): pass

def aplicar(cam_data):
    grama_igual()
    import os
    if os.environ.get('T23_SEM_CIDADE') != '1': cidade()
    neb = horizonte(sat=1.75, val=1.3, hue=0.485); sol(); hsv = ceu(1.75, 1.3, 0.485)
    nevoa(neb)   # the T19 aerial haze takes the horizon's color, so near and far haze agree
    cam_data.clip_end = 30000
    return hsv
