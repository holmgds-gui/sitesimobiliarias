# T19 runner: applies step scripts to the open .blend, saves it, then renders the step preview (3 fixed cameras).
#   blender -b sobrado.blend -P t19/rodar.py -- [NN | script.py ...] [--previa <pasta> <prefixo>] [--cams id,id] [--sem-salvar]
# Each step script blender/t19/NN_*.py is idempotent: running 01..12 in order on sobrado_antes_T19.blend gives the final .blend.
import bpy, glob, os, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
previa = None
if '--previa' in args:
    i = args.index('--previa'); previa = args[i + 1:i + 3]; del args[i:i + 3]
camlist = ('vista-fachada', 'sala-de-estar', 'vista-aerea')
if '--cams' in args:
    i = args.index('--cams'); camlist = args[i + 1].split(','); del args[i:i + 2]
salvar = '--sem-salvar' not in args
etapas = [a for a in args if not a.startswith('--')]

for nn in etapas:
    arq = nn if nn.endswith('.py') else glob.glob(os.path.join(AQUI, nn + '_*.py'))[0]  # a step number or a script path
    print('T19 ETAPA', os.path.basename(arq), flush=True)
    exec(compile(open(arq, encoding='utf-8').read(), arq, 'exec'), {'__file__': arq, '__name__': 't19'})
if etapas and salvar:
    bpy.ops.wm.save_mainfile()
    print('T19 SALVO', flush=True)

if previa:  # quick look: Cycles GPU, 64 samples, 960 px; the cameras and floors exactly as the site's photos
    pasta, prefixo = previa
    RA = os.path.join(AQUI, '..', 'render_ambientes.py')
    sys.argv = [sys.argv[0], '--', 'fotos', '__nenhum__']
    g = {'__file__': RA, '__name__': 'ra'}
    exec(compile(open(RA, encoding='utf-8').read(), RA, 'exec'), g)
    s = g['s']; s.cycles.samples = 64; exp0 = s.view_settings.exposure
    s.render.resolution_x, s.render.resolution_y = 960, 540
    cams = {c['id']: c for c in g['json'].load(open(g['CAMERAS'], encoding='utf-8'))}
    os.makedirs(pasta, exist_ok=True)
    for cid in camlist:
        c = cams[cid]
        g['andares'](c.get('modo', 'casa')); g['hora'](c.get('hora', 'dia'))
        s.view_settings.exposure = exp0 + c.get('exposicao', 0)
        g['mirar'](g['t2b'](c['eye']), g['t2b'](c['alvo']), c['fov'])
        s.render.filepath = os.path.join(pasta, f'{prefixo}_{cid}.jpg')
        bpy.ops.render.render(write_still=True)
        print('T19 PREVIA', cid, flush=True)
