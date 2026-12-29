# Photos for the hybrid tour: each photo matches a 3D camera of the site exactly (same eye, target, vertical fov),
# so the site can fade from the live 3D into the photo. Cameras live in site-sobrado/src/cameras.json (three.js coords).
#   blender -b sobrado.blend -P render_ambientes.py -- previa              (4 corner candidates per room, small)
#   blender -b sobrado.blend -P render_ambientes.py -- fotos [id ...] [--amostras 192]
#   blender -b sobrado.blend -P render_ambientes.py -- retrato [id ...] [--amostras 192]
#   blender -b sobrado.blend -P render_ambientes.py -- pano [id ...] [--amostras 128]
# A camera with "hora": "azul" (the tour's last stop, 'noite') renders at night: blue-hour sky, lights on.
import bpy, json, math, os, shutil, subprocess, sys, time
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def opt(name, default):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return int(v)
    return default
amostras = opt('--amostras', None)
largura = opt('--largura', 1920)  # landscape width (16:9); T23 hero: 2560
modo, pedidos = (args[0] if args else 'fotos'), args[1:]
if amostras is None:
    amostras = 128 if modo == 'pano' else 192

AQUI = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.join(AQUI, '..', 'site-sobrado')
CAMERAS = os.path.join(SITE, 'src', 'cameras.json')

s = bpy.context.scene
s.render.engine = 'CYCLES'
cp = bpy.context.preferences.addons['cycles'].preferences
cp.compute_device_type = 'HIP'; cp.get_devices()
for d in cp.devices: d.use = d.type == 'HIP'
s.cycles.device = 'GPU'; s.cycles.use_denoising = True; s.cycles.use_adaptive_sampling = True
s.cycles.denoising_use_gpu = False  # the GPU is shared with ComfyUI: GPU OIDN runs out of memory
s.render.resolution_percentage = 100
s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = 85

def b2t(v): return [round(v[0] - 15, 3), round(v[2], 3), round(7.5 - v[1], 3)]   # blender -> three
def t2b(v): return Vector((v[0] + 15, 7.5 - v[2], v[1]))

cd = bpy.data.cameras.new('AmbCam'); cam = bpy.data.objects.new('AmbCam', cd); s.collection.objects.link(cam)
cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 24; cd.clip_start = 0.05
s.camera = cam
def mirar(eye, alvo, fov, pano=False):
    cam.location = eye
    cam.rotation_euler = (Vector(alvo) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler()
    if pano:
        cd.type = 'PANO'
        cd.panorama_type = 'EQUIRECTANGULAR'
        cd.dof.use_dof = False
    else:
        cd.type = 'PERSP'
        cd.lens = 12 / math.tan(math.radians(fov) / 2)   # vertical fov, like THREE.PerspectiveCamera
        # T19: a photographic depth of field, focused on the target; far exterior views get a wider aperture (soft background)
        foco = (Vector(alvo) - Vector(eye)).length
        cd.dof.use_dof = True; cd.dof.focus_distance = foco; cd.dof.aperture_fstop = 2.8 if foco > 12 else 5.6

def tree(o):
    yield o
    for c in o.children: yield from tree(c)
def andares(m):  # same cutaway as the site: 'terreo' hides roof + upper floor, 'superior' hides the roof
    for nome, fora in (('Telhado', m != 'casa'), ('Superior', m == 'terreo')):
        for o in tree(bpy.data.objects[nome]): o.hide_render = fora
    for o in bpy.data.collections['Detalhes_render'].all_objects:  # render-only props follow their floor
        if o.type == 'LIGHT' or o.name.startswith(('pendente', 'vaso', 'grama', 'arbusto', 'chao')): continue

def salas():
    out = []
    for o in bpy.data.objects:
        if not o.name.startswith('room_'): continue
        c = [o.matrix_world @ Vector(v) for v in o.bound_box]
        a = [min(p[i] for p in c) for i in range(3)]; b = [max(p[i] for p in c) for i in range(3)]
        f = 3.0 if o['andar'] == 'Superior' else 0.0
        out.append((o['nome'], a[0], a[1], b[0], b[1], f))
    return sorted(out)

def slug(n):
    import unicodedata
    return ''.join(c for c in unicodedata.normalize('NFD', n.lower()) if unicodedata.category(c) != 'Mn').replace(' ', '-')

# night: the blue-hour HDR (the same sky as the site's "Noite") and no sun; the ceiling lights and lamps of
# Detalhes_render are always on, so at night they light the rooms and the windows glow
env = next(n for n in s.world.node_tree.nodes if n.type == 'TEX_ENVIRONMENT'); ceu_dia = env.image
sol = bpy.data.objects.get('Sol'); sol_dia = sol.data.energy if sol else 0
fundo = next(n for n in s.world.node_tree.nodes if n.type == 'BACKGROUND').inputs['Strength']; fundo_dia = fundo.default_value
CEU_NOITE = 0.35  # sky strength at night, as a fraction of the day's; with the noite camera's exposicao it matches the 3D Noite's brightness
rot = s.world.node_tree.nodes.get('T19_rot'); rot_dia = rot.inputs['Rotation'].default_value[2] if rot else 0
nevoa = s.compositing_node_group.nodes.get('T19c_forca') if s.compositing_node_group else None
nevoa_dia = nevoa.inputs[1].default_value if nevoa else 0
def hora(h):  # 'dia' (default): the file's sky (the T19 sunset); 'claro': the earlier day sky; 'azul': blue hour
    noite = h == 'azul'
    fundo.default_value = fundo_dia * (CEU_NOITE if noite else 1)
    claro = h == 'claro' and 'ceu_dia' in bpy.data.images
    if rot: rot.inputs['Rotation'].default_value[2] = 0 if (noite or claro) else rot_dia
    if nevoa: nevoa.inputs[1].default_value = 0 if noite else nevoa_dia  # T19 aerial haze: daylight only
    env.image = (bpy.data.images.load(os.path.join(os.path.dirname(bpy.data.filepath), 'ceu_originais', 'hora_azul.hdr'), check_existing=True)
                 if noite else bpy.data.images['ceu_dia'] if claro else ceu_dia)
    if sol: sol.data.energy = 0 if noite else sol_dia

def fov_retrato(fov):
    return min(80.0, 2 * math.degrees(math.atan(math.tan(math.radians(fov) / 2) * 16 / 9)))

if modo == 'previa':
    pasta = os.path.join(AQUI, 'previas'); os.makedirs(pasta, exist_ok=True)
    s.cycles.samples = 12; s.render.resolution_x, s.render.resolution_y = 400, 225
    s.view_settings.exposure += 0.6
    for nome, x0, y0, x1, y1, f in salas():
        i = 0.35
        cantos = [(x0 + i, y0 + i), (x1 - i, y0 + i), (x1 - i, y1 - i), (x0 + i, y1 - i)]
        for k, (cx, cy) in enumerate(cantos):
            ox, oy = cantos[(k + 2) % 4]
            mirar((cx, cy, f + 1.45), (ox, oy, f + 1.3), 60)
            s.render.filepath = os.path.join(pasta, f'{slug(nome)}_{k}.jpg')
            bpy.ops.render.render(write_still=True)
        print('PREVIA', nome, flush=True)
else:
    cams = json.load(open(CAMERAS, encoding='utf-8'))
    retrato = modo == 'retrato'
    pano = modo == 'pano'
    default_pasta = os.path.join(SITE, 'public', 'ambientes', 'pano' if pano else 'retrato' if retrato else '')
    pasta = args[args.index('--saida') + 1] if '--saida' in args else default_pasta; os.makedirs(pasta, exist_ok=True)
    pasta_m = os.path.join(pasta, 'm') if pano else None
    if pasta_m: os.makedirs(pasta_m, exist_ok=True)
    orig = os.path.join(AQUI, 'renders_originais', 'retrato') if retrato else None
    if orig: os.makedirs(orig, exist_ok=True)
    s.cycles.samples = amostras
    s.render.image_settings.quality = 82 if pano else 85
    s.render.resolution_x, s.render.resolution_y = (4096, 2048) if pano else (1080, 1920) if retrato else (largura, largura * 9 // 16)
    exp0 = s.view_settings.exposure
    VENV_PY = r'F:\Projetos\Ferramentas\ComfyUI\venv\Scripts\python.exe'
    if pano:
        salas_box = {slug(nome): (x0, y0, x1, y1, f) for nome, x0, y0, x1, y1, f in salas()}
        dirs16 = [Vector((math.cos(2 * math.pi * i / 16), math.sin(2 * math.pi * i / 16), 0)) for i in range(16)]
        panos_meta = []
        def pos_pano(cid, eye_orig_b, depsgraph):
            if cid in salas_box:
                x0, y0, x1, y1, f = salas_box[cid]
                cx, cy, cz = (x0 + x1) / 2, (y0 + y1) / 2, f + 1.55
                pts = []
                nx, ny = int((x1 - x0) / 0.25) + 1, int((y1 - y0) / 0.25) + 1
                for ix in range(-nx, nx + 1):
                    for iy in range(-ny, ny + 1):
                        x, y = cx + ix * 0.25, cy + iy * 0.25
                        if x0 <= x <= x1 and y0 <= y <= y1:
                            pts.append(((x - cx) ** 2 + (y - cy) ** 2, x, y))
                pts.sort()
                for _, x, y in pts:
                    p = Vector((x, y, cz))
                    ok_dn, loc_dn, _, _, _, _ = s.ray_cast(depsgraph, p, Vector((0, 0, -1)))
                    if not ok_dn or loc_dn.z > f + 0.20 or loc_dn.z < f - 0.10: continue
                    min_h = min(((s.ray_cast(depsgraph, p, d)[1] - p).length if s.ray_cast(depsgraph, p, d)[0] else 999.0) for d in dirs16)
                    if min_h >= 0.8:
                        return p, min_h
                eye = Vector((cx, cy, cz))
            else:
                eye = eye_orig_b.copy()
            for _ in range(10):
                push = Vector((0, 0, 0)); best_d = -1; best_dir = dirs16[0]
                for d in dirs16:
                    hit, loc, _, _, _, _ = s.ray_cast(depsgraph, eye, d)
                    dist = (loc - eye).length if hit else 999.0
                    if dist > best_d: best_d = dist; best_dir = d
                    if hit and dist < 0.8:
                        push += -d * (0.8 - dist)
                hit_dn, loc_dn, _, _, _, _ = s.ray_cast(depsgraph, eye, Vector((0, 0, -1)))
                moved = False
                if push.length > 1e-4:
                    eye += Vector((push.x, push.y, 0)); moved = True
                if hit_dn and (eye - loc_dn).length < 1.25:
                    eye += best_dir * 0.5; moved = True
                if not moved: break
            min_h = min(((s.ray_cast(depsgraph, eye, d)[1] - eye).length if s.ray_cast(depsgraph, eye, d)[0] else 999.0) for d in dirs16)
            return eye, min_h
    for c in cams:
        cid = c['id']
        if pedidos and cid not in pedidos: continue
        if retrato and (cid.startswith('planta-') or cid == 'suite-master-andar'): continue
        if pano and (cid.startswith(('planta-', 'vista-')) or cid in ('heroi', 'suite-master-andar', 'noite')): continue
        if retrato: c = {**c, **c.get('retrato', {})}  # an upright photo may frame its own view (same keys as the camera)
        t0 = time.time()
        andares(c.get('modo', 'casa')); hora(c.get('hora', 'dia'))
        s.view_settings.exposure = exp0 + c.get('exposicao', 0)
        fov = fov_retrato(c['fov']) if retrato else c['fov']
        if pano:
            depsgraph = bpy.context.evaluated_depsgraph_get()
            eye_b, min_h = pos_pano(cid, t2b(c['eye']), depsgraph)
            eye_three = b2t(eye_b)
            alvo_three = [c['alvo'][0], eye_three[1], c['alvo'][2]]
            yaw = round(math.atan2(-(alvo_three[0] - eye_three[0]), -(alvo_three[2] - eye_three[2])), 4)
            panos_meta.append({'id': cid, 'eye': eye_three, 'yaw': yaw})
            mirar(eye_b, t2b(alvo_three), fov, pano=True)
        else:
            mirar(t2b(c['eye']), t2b(c['alvo']), fov, pano=False)
        destino = os.path.join(pasta, cid + '.jpg')
        s.render.filepath = destino
        bpy.ops.render.render(write_still=True)
        if orig: shutil.copy2(destino, os.path.join(orig, cid + '.jpg'))
        if pasta_m:
            dest_m = os.path.join(pasta_m, cid + '.jpg')
            subprocess.run([VENV_PY, '-c',
                "from PIL import Image; import sys; "
                "Image.open(sys.argv[1]).resize((2048, 1024), Image.Resampling.LANCZOS).save(sys.argv[2], quality=80, optimize=True)",
                destino, dest_m], check=True)
        extra = f" (eye={eye_three}, min_h={min_h:.2f}m)" if pano else ""
        print(f"{'PANO' if pano else 'FOTO'} {cid}: {time.time() - t0:.0f}s{extra}", flush=True)
    if pano and panos_meta:
        panos_path = os.path.join(SITE, 'src', 'panos.json')
        if pedidos and os.path.isfile(panos_path):
            atual = json.load(open(panos_path, encoding='utf-8'))
            por_id = {p['id']: p for p in panos_meta}
            panos_out = [por_id.get(p['id'], p) for p in atual]
        else:
            panos_out = panos_meta
        with open(panos_path, 'w', encoding='utf-8') as f:
            json.dump(panos_out, f, indent=2, ensure_ascii=False)
    andares('casa'); hora('dia'); s.view_settings.exposure = exp0
