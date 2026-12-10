# Photos for the hybrid tour: each photo matches a 3D camera of the site exactly (same eye, target, vertical fov),
# so the site can fade from the live 3D into the photo. Cameras live in site-sobrado/src/cameras.json (three.js coords).
#   blender -b sobrado.blend -P render_ambientes.py -- previa              (4 corner candidates per room, small)
#   blender -b sobrado.blend -P render_ambientes.py -- fotos [id ...] [--amostras 192]
import bpy, json, math, os, sys, time
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def opt(name, default):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return int(v)
    return default
amostras = opt('--amostras', 192)
modo, pedidos = (args[0] if args else 'fotos'), args[1:]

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
def mirar(eye, alvo, fov):
    cam.location = eye
    cam.rotation_euler = (Vector(alvo) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler()
    cd.lens = 12 / math.tan(math.radians(fov) / 2)   # vertical fov, like THREE.PerspectiveCamera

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
    pasta = args[args.index('--saida') + 1] if '--saida' in args else os.path.join(SITE, 'public', 'ambientes'); os.makedirs(pasta, exist_ok=True)
    s.cycles.samples = amostras; s.render.resolution_x, s.render.resolution_y = 1920, 1080
    exp0 = s.view_settings.exposure
    for c in cams:
        if pedidos and c['id'] not in pedidos: continue
        t0 = time.time()
        andares(c.get('modo', 'casa'))
        s.view_settings.exposure = exp0 + c.get('exposicao', 0)
        mirar(t2b(c['eye']), t2b(c['alvo']), c['fov'])
        s.render.filepath = os.path.join(pasta, c['id'] + '.jpg')
        bpy.ops.render.render(write_still=True)
        print(f"FOTO {c['id']}: {time.time() - t0:.0f}s", flush=True)
    andares('casa'); s.view_settings.exposure = exp0
