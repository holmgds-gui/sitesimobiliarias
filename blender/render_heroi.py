# T23 hero stills: the camera "heroi" of site-sobrado/src/cameras.json (the first frame of corte.mp4), with the T23 look
# (blender/t23/visual.py: clean horizon, more dramatic sunset, warm haze).
#   blender -b sobrado.blend -P render_heroi.py -- previa     -> 960x540 + 360x640 at 64 samples, gravacoes/T23_01_heroi_previa.png inputs
#   blender -b sobrado.blend -P render_heroi.py -- final      -> public/video/heroi.jpg 2560x1440 + heroi_celular.jpg 1080x1920, 256 samples
import bpy, os, sys
AQUI = os.path.dirname(os.path.abspath(__file__))
modo = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'previa'
RA = os.path.join(AQUI, 'render_ambientes.py')
sys.argv = [sys.argv[0], '--', 'fotos', '__nenhum__']; g = {'__file__': RA, '__name__': 'ra'}
exec(compile(open(RA, encoding='utf-8').read(), RA, 'exec'), g)
sys.path.insert(0, os.path.join(AQUI, 't23')); import visual
s, t2b, mirar, cd = g['s'], g['t2b'], g['mirar'], g['cd']
H = next(c for c in g['json'].load(open(g['CAMERAS'], encoding='utf-8')) if c['id'] == 'heroi')
V = {**H, **H['retrato']}
g['andares']('casa'); g['hora']('dia'); visual.aplicar(cd)
s.view_settings.exposure += H.get('exposicao', 0)
s.cycles.denoising_use_gpu = True
final = modo == 'final'
s.cycles.samples = 256 if final else 64
pasta = os.path.join(AQUI, '..', 'site-sobrado', 'public', 'video') if final else os.path.join(AQUI, 'previas_t23')
os.makedirs(pasta, exist_ok=True)
s.render.image_settings.quality = 88
for nome, c, res in (('heroi', H, (2560, 1440) if final else (960, 540)), ('heroi_celular', V, (1080, 1920) if final else (360, 640))):
    s.render.resolution_x, s.render.resolution_y = res
    mirar(t2b(c['eye']), t2b(c['alvo']), c['fov'])
    s.render.filepath = os.path.join(pasta, nome + '.jpg'); bpy.ops.render.render(write_still=True)
    print('HEROI', nome, flush=True)
