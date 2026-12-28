# T23 approach: from an almost satellite view (~300 m up, looking straight down at the house) the camera descends and
# tilts until it is the "heroi" camera of cameras.json; the last frame matches public/video/heroi.jpg (heroi_celular.jpg
# for the upright phone version, which uses the camera's "retrato" fov). Same look as the hero (blender/t23/visual.py).
#   blender -b sobrado.blend -P render_aproximacao.py -- previa                 -> 6 frames of each version, 64 samples
#   blender -b sobrado.blend -P render_aproximacao.py -- quadros h|v [--economico] [--amostras 64] -> every frame, PNG (resumes where it stopped)
#   blender -b -P render_aproximacao.py -- codificar [h] [v]                       -> site-sobrado/public/video/aproximacao*.mp4
#     h / v: quality per version, HIGH|MEDIUM|LOW|VERYLOW|LOWEST or a fixed bitrate in kbps (e.g. codificar HIGH 6000)
import bpy, math, os, sys
from mathutils import Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['previa']
modo = args[0]
N = 150  # 5 s at 30 fps
ALTURA = 300.0
SAIDA = os.path.join(AQUI, '..', 'site-sobrado', 'public', 'video')
VERSOES = {'h': ('video_quadros_aprox', (2560, 1440), 'aproximacao.mp4'), 'v': ('video_quadros_aprox_v', (1080, 1920), 'aproximacao_celular.mp4')}
PREVIA = (1, 30, 60, 150)

def suave(a, b, t):  # smoothstep of t between a and b
    k = min(1, max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k)

def pose(t, eye1, alvo):
    """Camera eye at time t (0..1): spherical path around the target, from straight above at ALTURA to the hero eye.
    The distance shrinks geometrically (constant feel of descent) and the tilt comes mostly in the second half."""
    d1 = eye1 - alvo; r1 = d1.length
    el1 = math.asin(d1.z / r1); az = math.atan2(d1.y, d1.x)
    r = ALTURA * (r1 / ALTURA) ** suave(0, 1, t)
    el = math.radians(89.5) + (el1 - math.radians(89.5)) * suave(0.2, 1, t)
    return alvo + Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el))) * r, r / r1

if modo in ('previa', 'quadros'):
    qual = ['h', 'v'] if modo == 'previa' else [args[1]]
    RA = os.path.join(AQUI, 'render_ambientes.py')
    sys.argv = [sys.argv[0], '--', 'fotos', '__nenhum__']; g = {'__file__': RA, '__name__': 'ra'}
    exec(compile(open(RA, encoding='utf-8').read(), RA, 'exec'), g)
    sys.path.insert(0, os.path.join(AQUI, 't23')); import visual
    s, cam, cd, t2b = g['s'], g['cam'], g['cd'], g['t2b']
    H = next(c for c in g['json'].load(open(g['CAMERAS'], encoding='utf-8')) if c['id'] == 'heroi')
    g['andares']('casa'); g['hora']('dia'); visual.aplicar(cd)
    s.view_settings.exposure += H.get('exposicao', 0)
    amostras = int(args[args.index('--amostras') + 1]) if '--amostras' in args else 64
    s.cycles.samples = amostras; s.cycles.denoising_use_gpu = True
    if '--economico' in args: s.cycles.texture_limit_render = '2048'   # RAM: the textures are most of it
    s.cycles.transparent_max_bounces = max(s.cycles.transparent_max_bounces, 24)
    # the T19 aerial haze and the far-grass fade are tuned for a camera ~35 m away: scale them with the distance,
    # so from 400 m the neighbourhood reads clearly instead of drowning in haze
    ms = s.world.mist_settings; m0 = (ms.start, ms.depth)
    lm = bpy.data.materials['grama_longe'].node_tree.nodes['LONGE_map']; l0 = (lm.inputs['From Min'].default_value, lm.inputs['From Max'].default_value)
    tex = visual.ent(bpy.data.materials['grama_longe'].node_tree.nodes['T23_textura'], 'Factor')   # far grass: textured from high up, flat (as in heroi.jpg) near the end
    # --economico: the high-poly interior decor (books, plants, pots...) stays out while the camera is far (it only shows
    # through the windows near the end); back from frame 121 on, so the last frame still matches the hero photo
    deco = [o for o in bpy.data.collections['Detalhes_render'].all_objects if '--economico' in args and o.type == 'MESH' and not o.hide_render
            and not o.name.startswith(('grama', 'arbusto', 'chao', 'T19_')) and len(o.data.polygons) > 500]
    eye1, alvo = t2b(H['eye']), t2b(H['alvo'])
    cam.rotation_mode = 'QUATERNION'; cd.dof.use_dof = True
    for v in qual:
        pasta, res, _ = VERSOES[v]
        fov = H['retrato']['fov'] if v == 'v' else H['fov']
        cd.lens = 12 / math.tan(math.radians(fov) / 2)
        for f in range(1, N + 1):
            t = (f - 1) / (N - 1)
            eye, k = pose(t, eye1, alvo)
            if f == N: eye, k = eye1, 1.0   # exact hero pose on the last frame
            cam.location = eye; cam.rotation_quaternion = (alvo - eye).to_track_quat('-Z', 'Y')
            cd.dof.focus_distance = (alvo - eye).length; cd.dof.aperture_fstop = 2.8
            ms.start, ms.depth = m0[0] * k, m0[1] * k
            lm.inputs['From Min'].default_value, lm.inputs['From Max'].default_value = l0[0] * k, l0[1] * k
            tex.default_value = min(1.0, max(0.0, (k - 1.5) / 3)); tex.keyframe_insert('default_value', frame=f)
            for p in ('location', 'rotation_quaternion'): cam.keyframe_insert(p, frame=f)
            for o in deco: o.hide_render = f <= 120; o.keyframe_insert('hide_render', frame=f)
            cd.dof.keyframe_insert('focus_distance', frame=f)
            ms.keyframe_insert('start', frame=f); ms.keyframe_insert('depth', frame=f)
            lm.inputs['From Min'].keyframe_insert('default_value', frame=f); lm.inputs['From Max'].keyframe_insert('default_value', frame=f)
        s.frame_start, s.frame_end = 1, N; s.render.fps = 30
        if modo == 'previa':
            pasta = os.path.join(AQUI, 'previas_t23', 'aprox_' + v); res = (960, 540) if v == 'h' else (360, 640)
        else:
            pasta = os.path.join(AQUI, pasta)
        s.render.resolution_x, s.render.resolution_y = res
        s.render.image_settings.file_format = 'PNG'; s.render.use_overwrite = False
        os.makedirs(pasta, exist_ok=True)
        if modo == 'previa':
            s.render.use_overwrite = True
            for f in PREVIA:
                s.frame_set(f); s.render.filepath = os.path.join(pasta, f'{f:04d}.png')
                bpy.ops.render.render(write_still=True); print('APROX', v, f, flush=True)
        elif '--so-quadro' in args:
            f = int(args[args.index('--so-quadro') + 1]); s.frame_set(f)
            s.render.filepath = os.path.join(pasta, f'{f:04d}.png'); bpy.ops.render.render(write_still=True)
        else:
            s.render.use_persistent_data = '--economico' not in args   # --economico: less RAM, slower
            s.render.filepath = os.path.join(pasta, '####'); bpy.ops.render.render(animation=True)
else:  # codificar: H.264, GOP 24 for quality/size
    for i, (v, (pasta, (w, h), nome)) in enumerate(VERSOES.items()):
        crf = args[1 + i] if len(args) > 1 + i else args[1] if len(args) > 1 else 'HIGH'
        pasta = os.path.join(AQUI, pasta)
        if not os.path.isdir(pasta): continue
        quadros = sorted(f for f in os.listdir(pasta) if f.endswith('.png'))
        s = bpy.data.scenes.new('cod_' + nome); s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
        s.render.fps = 30; s.frame_start, s.frame_end = 1, len(quadros)
        s.view_settings.view_transform = 'Standard'   # the PNGs are already tone-mapped
        ed = s.sequence_editor_create(); strips = ed.strips if hasattr(ed, 'strips') else ed.sequences
        st = strips.new_image('q', os.path.join(pasta, quadros[0]), 1, 1)
        for f in quadros[1:]: st.elements.append(f)
        st.frame_final_duration = len(quadros)
        if hasattr(s.render.image_settings, 'media_type'): s.render.image_settings.media_type = 'VIDEO'
        s.render.image_settings.file_format = 'FFMPEG'
        ff = s.render.ffmpeg; ff.format = 'MPEG4'; ff.codec = 'H264'; ff.constant_rate_factor = 'NONE' if crf.isdigit() else crf
        if crf.isdigit(): ff.video_bitrate = ff.minrate = int(crf); ff.maxrate = int(crf) * 3 // 2; ff.buffersize = 2 * int(crf)
        ff.ffmpeg_preset = 'GOOD'; ff.gopsize = 24; ff.audio_codec = 'NONE'
        s.render.filepath = os.path.join(SAIDA, nome); s.render.use_file_extension = False
        with bpy.context.temp_override(scene=s):
            bpy.ops.render.render(animation=True, scene=s.name)
        print('VIDEO', nome, os.path.getsize(os.path.join(SAIDA, nome)) // 1024, 'KB', flush=True)
        if quadros:
            import subprocess
            thumb = 'inicio.jpg' if v == 'h' else 'inicio_celular.jpg'
            subprocess.run([r'F:\Projetos\Ferramentas\ComfyUI\venv\Scripts\python.exe', '-c',
                "from PIL import Image; import sys; Image.open(sys.argv[1]).convert('RGB').save(sys.argv[2], quality=88)",
                os.path.join(pasta, quadros[0]), os.path.join(SAIDA, thumb)], check=True)
            print('THUMB', thumb, os.path.getsize(os.path.join(SAIDA, thumb)) // 1024, 'KB', flush=True)
