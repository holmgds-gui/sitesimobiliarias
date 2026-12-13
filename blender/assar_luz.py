# Bakes the Cycles lighting of the photos into lightmaps for the site's 3D and exports the GLB. Nothing is saved to the .blend.
#   F:\Blender\blender.exe -b sobrado.blend -P assar_luz.py -- [--amostras 128] [--passes 4] [--tam 2048] [--sem-noite] [--leve] [> log.txt]
# GPU (HIP) only, with ComfyUI closed: the CPU overheats on long Cycles jobs. Max 128 samples; 2 min of rest between bakes.
# Output (site-sobrado/public): sobrado.glb (UV "luz" = TEXCOORD_1), luz/dia.webp, luz/noite.webp (+ *_1k.webp for phones), luz/luz.json,
#   and the same for the neighbourhood (objects under "Entorno") in its own atlas: luz/entorno_dia.webp, luz/entorno_noite.webp
#   dia   = sky + lamps (direct and bounced) + the sun's bounce. The sun's direct light stays real-time on the site (sharp shadows,
#           other times of day), so it is left out of the map; luz.json gives the site the same sun the bake used.
#   noite = blue-hour sky + lamps, no sun.
# The maps hold irradiance/pi (Cycles DIFFUSE pass without colour) divided by `escala`, sRGB-encoded: the site sets
# lightMapIntensity = pi * escala.
import bpy, json, math, os, sys, time
import numpy as np
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def opt(nome, padrao):
    return int(args[args.index(nome) + 1]) if nome in args else padrao
AMOSTRAS, TAM, PASSES = min(128, opt('--amostras', 128)), opt('--tam', 2048), opt('--passes', 4)
NOITE = '--sem-noite' not in args
MARGEM = max(4, TAM // 512)  # px; 2 px in the phone version: enough for bilinear (no mipmaps), and the 2 px blur can't cross it

AQUI = os.path.dirname(os.path.abspath(__file__))
PUB = os.path.join(AQUI, '..', 'site-sobrado', 'public')
LUZ = os.path.join(PUB, 'luz'); os.makedirs(LUZ, exist_ok=True)
t_ini = time.time()
def log(*a): print('[luz]', f'{time.time() - t_ini:6.0f}s', *a, file=sys.__stderr__, flush=True)

s = bpy.context.scene
s.render.engine = 'CYCLES'
cp = bpy.context.preferences.addons['cycles'].preferences
cp.compute_device_type = 'HIP'; cp.get_devices()
for d in cp.devices: d.use = d.type == 'HIP'
assert any(d.use for d in cp.devices), 'no HIP GPU: never bake on the CPU'
s.cycles.device = 'GPU'
s.cycles.samples = AMOSTRAS
s.cycles.use_denoising = False
s.render.use_simplify = True; s.cycles.texture_limit_render = '512'  # albedo only feeds the bounces: small textures do, and RAM is shared
s.cycles.max_bounces = 6
s.render.bake.margin = MARGEM
s.render.bake.margin_type = 'EXTEND'

def tree(o):
    yield o
    for c in o.children: yield from tree(c)
def raiz(o):
    while o.parent: o = o.parent
    return o

# --- what the site gets: same hiding as the GLB export (PROXIMA-SESSAO, "Exportar o GLB") -----------------------------------
esconder = [o for o in bpy.data.collections['Detalhes_render'].all_objects if o.type != 'LIGHT']
for nome in ('DroneCam', 'DroneAlvo', 'hanging_picture_frame_01'):
    if nome in bpy.data.objects: esconder += list(tree(bpy.data.objects[nome]))
for o in set(esconder): bpy.data.objects.remove(o)  # not on the site; removing (not just hiding) also frees RAM shared with other jobs
if '--leve' in args:  # test bake when RAM is short: only the house lights the house (neighbours, shrubs, books neither cast nor bounce)
    for o in [o for o in bpy.data.objects if o.type not in ('LIGHT', 'EMPTY') and raiz(o).name not in ('Terreo', 'Superior', 'Telhado', 'Terreno')]:
        o.hide_render = True  # still exported, only left out of the bake
def tirar_render(nt):  # T19: nodes named "T19r_..." are render-only (tile variation, clear glass): drop them, reconnecting what they wrapped
    sock = lambda n: (next(s for s in n.inputs if s.identifier == 'A_Color') if n.bl_idname == 'ShaderNodeMix'
                      else n.inputs[1] if n.bl_idname == 'ShaderNodeMixShader' else n.inputs[0])
    for l in [l for l in nt.links if l.from_node.name.startswith('T19r_') and not l.to_node.name.startswith('T19r_')]:
        n, src, to = l.from_node, None, l.to_socket
        while n.name.startswith('T19r_'):
            p = sock(n)
            if not p.is_linked: src = None; break
            src = p.links[0].from_socket; n = src.node
        nt.links.remove(l)
        if src: nt.links.new(src, to)
    for n in [n for n in nt.nodes if n.name.startswith('T19r_')]: nt.nodes.remove(n)
for m in bpy.data.materials:
    if m.node_tree: tirar_render(m.node_tree)
    if 't19_glb' in m:  # BSDF values the photos change (glass, water, sheen): the site keeps the earlier ones
        b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        for k, v in m['t19_glb'].items(): b.inputs[k].default_value = v
bpy.ops.outliner.orphans_purge(do_recursive=True)
for o in bpy.data.objects:
    for m in getattr(o, 'modifiers', []):
        if m.name == 'sub' and m.type == 'SUBSURF': m.levels = 0  # clothes: as light as on the site
        if m.type == 'SUBSURF': m.render_levels = 0  # RAM: bake the flat mesh the site shows
    try: o.cycles.use_adaptive_subdivision = False
    except AttributeError: pass
if hasattr(s.cycles, 'feature_set'): s.cycles.feature_set = 'SUPPORTED'  # no adaptive subdivision (gone in Blender 5.x)
for m in bpy.data.materials: m.displacement_method = 'BUMP'
for me in bpy.data.meshes:  # old AO UV off every mesh: the site gives a lightmap to whatever has a second UV
    if 'ao' in me.uv_layers: me.uv_layers.remove(me.uv_layers['ao'])
for m in bpy.data.materials:
    if m.node_tree:
        for n in [n for n in m.node_tree.nodes if n.name.startswith('AO_')]: m.node_tree.nodes.remove(n)
salas = [o for o in bpy.data.objects if o.name.startswith('room_')]
for o in salas: o.hide_render = True  # invisible click targets on the site, never occluders

FORA = {'vidro', 'agua', 'luz', 'arvore_card', 'espelho', 'sala', 'grass_medium_01', 'potted_plant_02_leaves',
        'pachira_aquatica_01_leaves', 'shrub_02', 'shrub_04', 'arbusto_card', 'hanging_picture_frame_01_glass', 'modern_ceiling_lamp_01_glass'}
# two atlases: the house, and the neighbourhood (neighbours, street, cars) in its own map so it never takes texels from the house.
# `longe`: objects seen only from far, at a fraction of the density
GRUPOS = {'casa': dict(raizes=('Terreo', 'Superior', 'Telhado', 'Terreno'), prefixo='',
                       longe=lambda o: 0.25 if raiz(o).name in ('Terreno', 'Telhado') else 1),
          'entorno': dict(raizes=('Entorno',), prefixo='entorno_',
                          longe=lambda o: 0.08 if 'grama' in o.name else 0.4 if any(k in o.name for k in ('asfalto', 'calcada', 'faixa')) else 1)}
for nome, g in GRUPOS.items():
    g['alvos'] = [o for o in bpy.data.objects
                  if o.type == 'MESH' and o.visible_get() and raiz(o).name in g['raizes']
                  and not o.name.startswith('dining_chair_02')  # its unwrap gives islands that cover half the atlas each: real-time light only
                  and len(o.data.polygons) and o.data.materials and not any(m is None or m.name in FORA for m in o.data.materials)]
    log(nome, len(g['alvos']), 'objetos no atlas')
alvos = [o for g in GRUPOS.values() for o in g['alvos']]

# --- UV "luz": one atlas per group, same texel density everywhere except the far surfaces ---------------------------------------
for o in alvos:
    if o.data.users > 1: o.data = o.data.copy()  # linked duplicates would share one island
    sc = o.scale.copy()
    if any(abs(v - 1) > 1e-6 for v in sc):  # bake the scale into the mesh so island sizes follow real areas
        S = Matrix.Diagonal((*sc, 1))
        o.data.transform(S); o.scale = (1, 1, 1)
        if S.determinant() < 0: o.data.flip_normals()  # a mirrored object would otherwise turn inside out
        for c in o.children: c.matrix_parent_inverse = S @ c.matrix_parent_inverse
    uv = o.data.uv_layers
    if not len(uv): uv.new(name='UVMap')
    uv.active = uv.new(name='luz')
    uv.active_index = len(uv) - 1
def editar(objs, *ops):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    for op in ops: op()
    bpy.ops.object.mode_set(mode='OBJECT')
def densidade(objs):  # cm per texel, real area / atlas area over all islands
    import bmesh
    area3, area2 = 0.0, 0.0
    for o in objs:
        bm = bmesh.new(); bm.from_mesh(o.data); lay = bm.loops.layers.uv['luz']
        for f in bm.faces:
            area3 += f.calc_area()
            p = [l[lay].uv for l in f.loops]
            area2 += abs(sum(p[i].x * p[i - 1].y - p[i - 1].x * p[i].y for i in range(len(p)))) / 2
        bm.free()
    return 100 * math.sqrt(area3 / max(area2, 1e-9)) / TAM
for nome, g in GRUPOS.items():
    editar(g['alvos'], lambda: bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0, area_weight=0, scale_to_bounds=False),
           bpy.ops.uv.average_islands_scale)
    for o in g['alvos']:
        f = g['longe'](o)
        if f != 1:
            d = o.data.uv_layers['luz'].data; a = np.empty(len(d) * 2, np.float32); d.foreach_get('uv', a); d.foreach_set('uv', a * f)
    editar(g['alvos'], lambda: bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=MARGEM / TAM, shape_method='AABB'))
    log(nome, 'atlas pronto', f'{densidade(g["alvos"]):.1f} cm/texel (media, as superficies longe ficam maiores)')

# --- bake setup: per group a float image; one image node, active, in every material of the atlas objects -----------------------
for g in GRUPOS.values():
    g['img'] = bpy.data.images.new('luz_bake', TAM, TAM, float_buffer=True, alpha=True)
    g['img'].colorspace_settings.name = 'Non-Color'
    g['mats'] = {m for o in g['alvos'] for m in o.data.materials}
nos = {}
for m in {m for g in GRUPOS.values() for m in g['mats']}:
    nt = m.node_tree
    n = nt.nodes.new('ShaderNodeTexImage'); nt.nodes.active = n; nos[m] = (nt, n)
if 'ao_casa' in bpy.data.images: bpy.data.images.remove(bpy.data.images['ao_casa'])

sol = bpy.data.objects['Sol']
lampadas = [o for o in bpy.data.objects if o.type == 'LIGHT' and o is not sol]
fundo = next(n for n in s.world.node_tree.nodes if n.type == 'BACKGROUND')
ambiente = next(n for n in s.world.node_tree.nodes if n.type == 'TEX_ENVIRONMENT')
forca_ceu, img_ceu = fundo.inputs['Strength'].default_value, ambiente.image

primeiro = [True]
# Cycles bakes object by object with a fixed cost each (~4 s x 505 objects per pass), so each group bakes as ONE joined copy
# (modifiers applied, same UVs and materials); while a group bakes, its originals are hidden from render, so nothing is doubled
dg = bpy.context.evaluated_depsgraph_get()
for nome, g in GRUPOS.items():
    copias = []
    for o in g['alvos']:
        c = bpy.data.objects.new('_bake_' + o.name, bpy.data.meshes.new_from_object(o.evaluated_get(dg)))
        c.matrix_world = o.matrix_world.copy()
        uv = c.data.uv_layers  # join merges UV layers by slot: give every copy the same two, or "luz" gets other UVs
        for l in [l for l in uv if l.name != 'luz' and l != uv[0]]: uv.remove(l)
        if uv[0].name != 'luz': uv[0].name = 'UVMap'
        s.collection.objects.link(c); copias.append(c)
    bpy.ops.object.select_all(action='DESELECT')
    for c in copias: c.select_set(True)
    bpy.context.view_layer.objects.active = copias[0]
    bpy.ops.object.join()
    g['junto'] = copias[0]; g['junto'].hide_render = True
    log(nome, 'copia unida:', len(g['junto'].data.polygons), 'faces')

def assar(filtro, nome):
    if not primeiro[0]: log('pausa de 2 min (calor)'); time.sleep(120)
    primeiro[0] = False
    out = {}
    for gn, g in GRUPOS.items():
        t = time.time()
        for o in g['alvos']: o.hide_render = True
        g['junto'].hide_render = False
        for m in g['mats']: nos[m][1].image = g['img']
        bpy.ops.object.select_all(action='DESELECT'); g['junto'].select_set(True); bpy.context.view_layer.objects.active = g['junto']
        tot = np.zeros(TAM * TAM * 4, np.float32)
        for k in range(PASSES):  # bakes don't denoise: average PASSES bakes with different seeds (128 samples each at most)
            s.cycles.seed = k
            g['img'].pixels.foreach_set(np.zeros(TAM * TAM * 4, np.float32))
            bpy.ops.object.bake(type='DIFFUSE', pass_filter=filtro, uv_layer='luz', margin=0, use_clear=False)
            px = np.empty(TAM * TAM * 4, np.float32); g['img'].pixels.foreach_get(px); tot += px
        for o in g['alvos']: o.hide_render = False
        g['junto'].hide_render = True
        out[gn] = (tot / PASSES).reshape(TAM, TAM, 4)
        log(f'bake {nome} ({gn}): {time.time() - t:.0f}s')
    return out

def margem(x, m):  # EXTEND-like margin: grow islands MARGEM px into empty texels
    x, m = x.copy(), m.copy()
    for _ in range(MARGEM):
        soma, n = np.zeros_like(x), np.zeros(m.shape, np.float32)
        for eixo, d in ((0, 1), (0, -1), (1, 1), (1, -1)):
            soma += np.roll(x * m[..., None], d, eixo); n += np.roll(m, d, eixo)
        novo = ~m & (n > 0)
        x[novo] = soma[novo] / n[novo][:, None]; m |= novo
    return x

def luzes(sol_on, lamp_on, ceu):
    sol.hide_render = not sol_on
    for o in lampadas: o.hide_render = not lamp_on
    fundo.inputs['Strength'].default_value = ceu

luzes(True, False, 0.0); a = assar({'INDIRECT'}, 'sol rebatido')
luzes(False, True, forca_ceu); b = assar({'DIRECT', 'INDIRECT'}, 'ceu + lampadas')
for gn, g in GRUPOS.items():
    g['mapas'] = {'dia': a[gn][..., :3] + b[gn][..., :3]}
    g['cobre'] = b[gn][..., 3] > 0  # texels inside islands or their margin
if NOITE:
    ambiente.image = bpy.data.images.load(os.path.join(PUB, 'ceu', 'hora_azul_luz.hdr'))
    luzes(False, True, forca_ceu * 0.32)  # same day/night sky ratio as the site (TIMES env 0.5 -> 0.16)
    n = assar({'DIRECT', 'INDIRECT'}, 'noite')
    for gn, g in GRUPOS.items(): g['mapas']['noite'] = n[gn][..., :3]
    ambiente.image = img_ceu
luzes(True, True, forca_ceu)
for g in GRUPOS.values():
    bpy.data.objects.remove(g['junto'])
    log('cobertura do atlas', f'{g["cobre"].mean():.1%}')

# --- denoise lightly inside islands (normalised blur, so empty atlas space never bleeds in), encode, save ---------------------
def borrar(x, m, r=2):
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / (r / 2)) ** 2); k /= k.sum()
    def conv(v):
        for eixo in (0, 1): v = sum(np.roll(v, i - r, axis=eixo) * k[i] for i in range(2 * r + 1))
        return v
    w = m.astype(np.float32)
    return conv(x * w[..., None]) / np.maximum(conv(w), 1e-6)[..., None]

def srgb(v):
    return np.where(v <= 0.0031308, v * 12.92, 1.055 * np.power(np.maximum(v, 0.0031308), 1 / 2.4) - 0.055)

def salvar(rgb, caminho):
    h = rgb.shape[0]
    im = bpy.data.images.new(os.path.basename(caminho), h, h, alpha=False)
    im.colorspace_settings.name = 'Non-Color'  # bytes written as given: no view transform, no exposure
    px = np.ones((h, h, 4), np.float32); px[..., :3] = rgb
    im.pixels.foreach_set(px.ravel())
    im.filepath_raw = caminho; im.file_format = 'WEBP'
    s.render.image_settings.quality = 90
    im.save(filepath=caminho, quality=90)
    bpy.data.images.remove(im)

info = {'tamanho': TAM, 'amostras': AMOSTRAS * PASSES}
for gn, g in GRUPOS.items():
    cobre = g['cobre']
    for nome, lin in g['mapas'].items():
        lin = margem(borrar(np.maximum(lin, 0), cobre), cobre)
        lum = (lin @ np.array([0.2126, 0.7152, 0.0722], np.float32))[cobre]
        escala = float(np.percentile(lum, 99.7)) * 1.15  # a few hot spots (lamp shades) may clip
        arq = g['prefixo'] + nome
        salvar(srgb(np.clip(lin / escala, 0, 1)), os.path.join(LUZ, f'{arq}.webp'))
        salvar(srgb(np.clip((lin.reshape(TAM // 2, 2, TAM // 2, 2, 3).mean((1, 3))) / escala, 0, 1)), os.path.join(LUZ, f'{arq}_1k.webp'))
        info[arq] = {'escala': escala, 'ceu': float(np.percentile(lum, 97))}  # 'ceu': irradiance of an open, sky-lit surface
        log(arq, f'escala {escala:.4f}', 'ceu', round(info[arq]['ceu'], 4))

# the real-time sun the site must use for "dia": the one left out of the bake
d = sol.matrix_world.to_quaternion() @ Vector((0, 0, -1))  # light travel direction (blender)
c = sol.data.color
info['sol'] = {'pos': [round(-d.x * 60, 2), round(-d.z * 60, 2), round(d.y * 60, 2)],  # three coords, 60 m away
               'cor': '#%02x%02x%02x' % tuple(round(255 * srgb(np.float32(v)).item()) for v in c), 'forca': sol.data.energy}
json.dump(info, open(os.path.join(LUZ, 'luz.json'), 'w'), indent=1)

# --- GLB: no bake nodes left behind --------------------------------------------------------------------------------------------
for nt, n in nos.values(): nt.nodes.remove(n)
for g in GRUPOS.values(): bpy.data.images.remove(g['img'])
bpy.ops.object.select_all(action='DESELECT')
for o in salas: o.hide_render = False
for o in alvos: o.data.uv_layers.active_index = 0  # textures keep TEXCOORD_0; "luz" goes out as TEXCOORD_1
bpy.ops.export_scene.gltf(filepath=os.path.join(PUB, 'sobrado.glb'), export_format='GLB', use_visible=True, export_extras=True,
                          export_apply=True, export_cameras=False, export_lights=False, export_image_format='WEBP',
                          export_image_quality=80, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
                          export_draco_texcoord_quantization=14)
log('GLB exportado', os.path.getsize(os.path.join(PUB, 'sobrado.glb')) // 1024, 'KB')
