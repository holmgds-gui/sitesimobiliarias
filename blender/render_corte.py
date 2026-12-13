# T21: the house "opens" (as in the wearebrand reel): from a 3/4 aerial view the camera glides to the planta-terreo camera while
# the roof and the upper floor rise ~4 m and fade out. The last frame matches public/ambientes/planta-terreo.jpg.
#   blender -b sobrado.blend -P render_corte.py -- previa [--amostras 64]        -> 6 frames, 960x540, in blender/video_quadros_corte_previa
#   blender -b sobrado.blend -P render_corte.py -- quadros [--celular]           -> every frame, PNG (resumes where it stopped)
#   blender -b -P render_corte.py -- codificar                                    -> site-sobrado/public/video/corte*.mp4 + corte.jpg
# Nothing is saved to the .blend: the fade nodes and the animation exist only in this run.
import bpy, math, os, sys
from mathutils import Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['previa']
modo, celular = args[0], '--celular' in args
amostras = int(args[args.index('--amostras') + 1]) if '--amostras' in args else (64 if modo == 'previa' else 48)
N = 120  # 4 s at 30 fps
PASTA = os.path.join(AQUI, 'video_quadros_corte' + ('_previa' if modo == 'previa' else '_celular' if celular else ''))
SAIDA = os.path.join(AQUI, '..', 'site-sobrado', 'public', 'video')
INICIO = dict(eye=[30, 11, 15], alvo=[0, 1, -0.5], fov=35)   # three.js coords, like cameras.json: front-right 3/4 view

def suave(a, b, t):  # smoothstep of t between a and b
    k = min(1, max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k)

if modo in ('previa', 'quadros'):
    RA = os.path.join(AQUI, 'render_ambientes.py')
    sys.argv = [sys.argv[0], '--', 'fotos', '__nenhum__']; g = {'__file__': RA, '__name__': 'ra'}
    exec(compile(open(RA, encoding='utf-8').read(), RA, 'exec'), g)   # same GPU setup, sky, camera rig as the photos
    s, cam, cd, t2b, tree = g['s'], g['cam'], g['cd'], g['t2b'], g['tree']
    g['andares']('casa'); g['hora']('dia')
    FIM = next(c for c in g['json'].load(open(g['CAMERAS'], encoding='utf-8')) if c['id'] == 'planta-terreo')
    s.view_settings.exposure += FIM.get('exposicao', 0)
    s.cycles.samples = amostras; s.cycles.denoising_use_gpu = True
    s.cycles.transparent_max_bounces = max(s.cycles.transparent_max_bounces, 32)

    # what opens: the roof and the upper floor with everything parented to them
    topo = [bpy.data.objects['Telhado'], bpy.data.objects['Superior']]
    some = {o for r in topo for o in tree(r)}
    # fade by object alpha: every material of those objects mixes towards Transparent with Object Info > Alpha
    mats = {m for o in some if o.type == 'MESH' for m in o.data.materials if m and m.node_tree}
    for m in mats:
        nt = m.node_tree; out = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output), None)
        if not out or not out.inputs['Surface'].is_linked: continue
        src = out.inputs['Surface'].links[0].from_socket
        oi = nt.nodes.new('ShaderNodeObjectInfo'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader')
        nt.links.new(oi.outputs['Alpha'], mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(src, mx.inputs[2])
        nt.links.new(mx.outputs[0], out.inputs['Surface'])
    for o in some:
        if o.type == 'LIGHT': o.data = o.data.copy()
    sobe = {}  # world rise per root: the roof goes a bit higher than the floor, so the two layers separate
    for r, h in zip(topo, (5.5, 4.0)):
        sobe[r] = h - (sobe.get(r.parent, 0) if r.parent in topo else 0)

    eye0, alvo0, eye1, alvo1 = t2b(INICIO['eye']), t2b(INICIO['alvo']), t2b(FIM['eye']), t2b(FIM['alvo'])
    fov0, fov1 = INICIO['fov'], FIM['fov']
    if celular:  # upright 720x1280: the same path, wider vertical fov so the house still fits across
        fov0, fov1 = g['fov_retrato'](fov0), g['fov_retrato'](fov1)
    cam.rotation_mode = 'QUATERNION'
    for f in range(1, N + 1):
        t = (f - 1) / (N - 1); k = suave(0, 1, t)
        eye = eye0.lerp(eye1, k); eye.z += math.sin(math.pi * k) * 3   # a slight arc up, like a drone
        alvo = alvo0.lerp(alvo1, k)
        cam.location = eye; cam.rotation_quaternion = (alvo - eye).to_track_quat('-Z', 'Y')
        cd.lens = 12 / math.tan(math.radians(fov0 + (fov1 - fov0) * k) / 2)
        cd.dof.focus_distance = (alvo - eye).length; cd.dof.aperture_fstop = 2.8
        for p in ('location', 'rotation_quaternion'): cam.keyframe_insert(p, frame=f)
        cd.keyframe_insert('lens', frame=f); cd.dof.keyframe_insert('focus_distance', frame=f)
        h = suave(0.10, 0.70, t); a = 1 - suave(0.30, 0.82, t)
        for r, dz in sobe.items():
            r.delta_location = (0, 0, dz * h); r.keyframe_insert('delta_location', frame=f)
        for o in some:
            if o.type == 'LIGHT':
                o.data['e0'] = o.data.get('e0', o.data.energy); o.data.energy = o.data['e0'] * a; o.data.keyframe_insert('energy', frame=f)
            elif o.type in ('MESH', 'CURVE'):
                o.color[3] = a; o.keyframe_insert('color', index=3, frame=f)
    s.frame_start, s.frame_end = 1, N
    s.render.fps = 30
    if celular: s.render.resolution_x, s.render.resolution_y = 720, 1280
    else: s.render.resolution_x, s.render.resolution_y = (960, 540) if modo == 'previa' else (1280, 720)
    s.render.image_settings.file_format = 'PNG'; s.render.use_overwrite = False
    os.makedirs(PASTA, exist_ok=True)
    if modo == 'previa':
        for f in (1, 24, 48, 72, 96, 120):
            s.frame_set(f); s.render.filepath = os.path.join(PASTA, f'{f:04d}.png')
            bpy.ops.render.render(write_still=True); print('CORTE quadro', f, flush=True)
    else:
        s.render.use_persistent_data = True
        s.render.filepath = os.path.join(PASTA, '####'); bpy.ops.render.render(animation=True)
else:  # codificar: H.264, a keyframe every 2 frames so the site can scrub it with the scroll
    for nome, pasta, (w, h) in (('corte.mp4', 'video_quadros_corte', (1280, 720)), ('corte_celular.mp4', 'video_quadros_corte_celular', (720, 1280))):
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
        ff = s.render.ffmpeg; ff.format = 'MPEG4'; ff.codec = 'H264'; ff.constant_rate_factor = 'MEDIUM'
        ff.ffmpeg_preset = 'GOOD'; ff.gopsize = 2; ff.max_b_frames = 0; ff.audio_codec = 'NONE'
        s.render.filepath = os.path.join(SAIDA, nome); s.render.use_file_extension = False
        with bpy.context.temp_override(scene=s):
            bpy.ops.render.render(animation=True, scene=s.name)
        print('VIDEO', nome, os.path.getsize(os.path.join(SAIDA, nome)) // 1024, 'KB', flush=True)
