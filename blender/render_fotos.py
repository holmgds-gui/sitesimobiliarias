# Renders the site's photos with Cycles, in background:
#   blender -b sobrado.blend -P render_fotos.py -- capa aerea fachada piscina interior terreo superior [--amostras 256] [--escala 100]
import bpy, os, sys, time
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def opt(name, default):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return int(v)
    return default
amostras = opt('--amostras', 256)
escala = opt('--escala', 100)
pedidos = args or ['capa', 'aerea', 'fachada', 'piscina', 'interior', 'terreo', 'superior']

SITE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "site-sobrado", "public")
s = bpy.context.scene
s.render.engine = 'CYCLES'
cp = bpy.context.preferences.addons['cycles'].preferences
cp.compute_device_type = 'HIP'; cp.get_devices()
for d in cp.devices: d.use = d.type == 'HIP'
s.cycles.device = 'GPU'
s.cycles.samples = amostras
s.cycles.use_denoising = True
s.cycles.use_adaptive_sampling = True
s.render.resolution_percentage = escala
s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = 84

FOTOS = {  # name: (eye, target, lens, shift_x, (w, h))
    'capa': ((49, -1, 8.5), (17, 9.5, 3.6), 30, -0.17, (1920, 1080)),
    'aerea': ((59, -10.5, 36), (15, 8.5, 0), 32, 0, (1600, 900)),
    'fachada': ((46, 6.5, 3.2), (21, 11, 3.8), 32, 0, (1600, 900)),
    'piscina': ((-0.5, -10.5, 20.5), (5.5, 4.5, 0.5), 32, 0, (1600, 900)),
    'interior': ((9.3, 3.6, 1.5), (14, 10, 1.2), 20, 0, (1600, 900)),
}

def tree(o):
    yield o
    for c in o.children: yield from tree(c)
def hide(name, v):
    for o in tree(bpy.data.objects[name]): o.hide_render = v
def hide_pendentes(v):
    for o in bpy.data.collections['Detalhes_render'].objects:
        if o.name.startswith('pendente'): o.hide_render = v

cam = s.camera
for k in pedidos:
    t0 = time.time()
    if k in FOTOS:
        e, t, lens, shift, (w, h) = FOTOS[k]
        exp0 = s.view_settings.exposure
        if k == 'interior': s.view_settings.exposure = exp0 + 0.8  # indoors is darker than the street
        s.camera = cam
        cam.location = e; cam.rotation_euler = (Vector(t) - Vector(e)).to_track_quat('-Z', 'Y').to_euler()
        cam.data.lens = lens; cam.data.shift_x = shift
        s.render.resolution_x, s.render.resolution_y = w, h
        s.render.filepath = os.path.join(SITE, 'galeria', k + '.jpg')
        bpy.ops.render.render(write_still=True)
        s.view_settings.exposure = exp0
    else:  # floor plans, orthographic from above
        cd = bpy.data.cameras.new('PlantaCam'); cd.type = 'ORTHO'; cd.ortho_scale = 30
        pc = bpy.data.objects.new('PlantaCam', cd); s.collection.objects.link(pc); pc.location = (15, 7.5, 40)
        s.camera = pc; s.render.resolution_x, s.render.resolution_y = 2000, 1000
        exp = s.view_settings.exposure; s.view_settings.exposure = 0.1
        hide('Entorno', True); hide('Telhado', True); hide_pendentes(True)
        if k == 'terreo': hide('Superior', True)
        s.render.filepath = os.path.join(SITE, 'plantas', k + '.jpg')
        bpy.ops.render.render(write_still=True)
        hide('Entorno', False); hide('Telhado', False); hide('Superior', False); hide_pendentes(False)
        s.view_settings.exposure = exp
        bpy.data.objects.remove(pc); bpy.data.cameras.remove(cd)
    print(f'FOTO {k}: {time.time() - t0:.0f}s', flush=True)
