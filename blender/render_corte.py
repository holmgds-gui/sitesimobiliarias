# T21: the house "opens" (as in the wearebrand reel): from a 3/4 aerial view the camera glides to the planta-terreo camera while
# the roof and the upper floor rise ~4 m and fade out. The last frame matches public/ambientes/planta-terreo.jpg.
#   blender -b sobrado.blend -P render_corte.py -- previa [--amostras 64]        -> 6 frames, 960x540, in blender/video_quadros_corte_previa
#   blender -b sobrado.blend -P render_corte.py -- quadros [--amostras 64]       -> every frame, 1920x1080 PNG (resumes where it stopped)
#   blender -b -P render_corte.py -- codificar                                    -> site-sobrado/public/video/corte*.mp4 + corte.jpg
# T23: add --superior to any mode for corte_superior*.mp4 (from the 'heroi' camera, only the roof opens, ends on planta-superior)
# Nothing is saved to the .blend: the fade nodes and the animation exist only in this run.
import bpy, math, os, sys
from mathutils import Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['previa']
modo = args[0]
SUP = '--superior' in args   # T23: from the 'heroi' camera only the roof rises and fades, ending on planta-superior
amostras = int(args[args.index('--amostras') + 1]) if '--amostras' in args else 64
N = 120  # 4 s at 30 fps
PASTA = os.path.join(AQUI, 'video_quadros_corte' + ('_sup' if SUP else '') + ('_previa' if modo == 'previa' else ''))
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
    CAMS = {c['id']: c for c in g['json'].load(open(g['CAMERAS'], encoding='utf-8'))}
    FIM = CAMS['planta-superior' if SUP else 'planta-terreo']
    if SUP: INICIO = CAMS['heroi']
    s.view_settings.exposure += FIM.get('exposicao', 0)
    s.cycles.samples = amostras; s.cycles.denoising_use_gpu = True
    if '--economico' in args: s.cycles.texture_limit_render = '2048'; s.render.use_persistent_data = False   # T23: less RAM
    s.cycles.transparent_max_bounces = max(s.cycles.transparent_max_bounces, 32)

    # what opens: the roof and the upper floor with everything parented to them
    topo = [bpy.data.objects['Telhado']] + ([] if SUP else [bpy.data.objects['Superior']])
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
    for r, h in zip(topo, (4.5,) if SUP else (5.5, 4.0)):
        sobe[r] = h - (sobe.get(r.parent, 0) if r.parent in topo else 0)

    eye0, alvo0, eye1, alvo1 = t2b(INICIO['eye']), t2b(INICIO['alvo']), t2b(FIM['eye']), t2b(FIM['alvo'])
    fov0, fov1 = INICIO['fov'], FIM['fov']
    # the T23 look (as in heroi.jpg) at frame 1; its warmer sun and haze tone ease back to the file's, so the last frame matches the plan photo
    sys.path.insert(0, os.path.join(AQUI, 't23')); import visual
    nev = visual.ent(s.compositing_node_group.nodes['T19c_mix'], 'B'); nev0 = tuple(nev.default_value)
    sol = bpy.data.objects.get('Sol'); sol0 = (sol.data.energy, tuple(sol.data.color)) if sol else None
    visual.aplicar(cd); sol1 = (sol.data.energy, tuple(sol.data.color)) if sol else None; nev1 = tuple(nev.default_value)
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
        if sol:
            sol.data.energy = sol1[0] + (sol0[0] - sol1[0]) * k; sol.data.color = [a1 + (a0 - a1) * k for a0, a1 in zip(sol0[1], sol1[1])]
            sol.data.keyframe_insert('energy', frame=f); sol.data.keyframe_insert('color', frame=f)
        nev.default_value = [a1 + (a0 - a1) * k for a0, a1 in zip(nev0, nev1)]; nev.keyframe_insert('default_value', frame=f)
        h = suave(0.08, 0.55, t); a = 1 - suave(0.40, 0.85, t)   # rise first (~3 m by the time it starts fading), then vanish
        for r, dz in sobe.items():
            r.delta_location = (0, 0, dz * h); r.keyframe_insert('delta_location', frame=f)
        for o in some:
            if o.type == 'LIGHT':
                o.data['e0'] = o.data.get('e0', o.data.energy); o.data.energy = o.data['e0'] * a; o.data.keyframe_insert('energy', frame=f)
            elif o.type in ('MESH', 'CURVE'):
                o.color[3] = a; o.keyframe_insert('color', index=3, frame=f)
    s.frame_start, s.frame_end = 1, N
    s.render.fps = 30
    s.render.resolution_x, s.render.resolution_y = (960, 540) if modo == 'previa' else (1920, 1080)
    s.render.image_settings.file_format = 'PNG'; s.render.use_overwrite = False
    os.makedirs(PASTA, exist_ok=True)
    if modo == 'previa':
        for f in (1, 24, 48, 72, 96, 120):
            s.frame_set(f); s.render.filepath = os.path.join(PASTA, f'{f:04d}.png')
            bpy.ops.render.render(write_still=True); print('CORTE quadro', f, flush=True)
    elif '--so-quadro' in args:
        f = int(args[args.index('--so-quadro') + 1]); s.frame_set(f)
        s.render.filepath = os.path.join(PASTA, f'{f:04d}.png'); bpy.ops.render.render(write_still=True)
    else:
        s.render.use_persistent_data = '--economico' not in args
        s.render.filepath = os.path.join(PASTA, '####'); bpy.ops.render.render(animation=True)
else:  # codificar: H.264, GOP 24 for quality/size
    base, q = ('corte_superior', 'video_quadros_corte_sup') if SUP else ('corte', 'video_quadros_corte')
    for nome, pasta, (w, h) in ((base + '.mp4', q, (1920, 1080)), (base + '_celular.mp4', q, (1280, 720))):  # phones show the plan in 16:9 too: same frames, smaller
        pasta = os.path.join(AQUI, pasta)
        if not os.path.isdir(pasta): continue
        quadros = sorted(f for f in os.listdir(pasta) if f.endswith('.png'))
        s = bpy.data.scenes.new('cod_' + nome); s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
        s.render.fps = 30; s.frame_start, s.frame_end = 1, len(quadros)
        s.view_settings.view_transform = 'Standard'   # the PNGs are already tone-mapped
        ed = s.sequence_editor_create(); strips = ed.strips if hasattr(ed, 'strips') else ed.sequences
        st = strips.new_image('q', os.path.join(pasta, quadros[0]), 1, 1, fit_method='FIT')   # scale, not crop, for the smaller phone size
        for f in quadros[1:]: st.elements.append(f)
        st.frame_final_duration = len(quadros)
        if hasattr(s.render.image_settings, 'media_type'): s.render.image_settings.media_type = 'VIDEO'
        s.render.image_settings.file_format = 'FFMPEG'
        ff = s.render.ffmpeg; ff.format = 'MPEG4'; ff.codec = 'H264'; ff.constant_rate_factor = next((a for a in args if a in ('HIGH', 'MEDIUM', 'LOW', 'VERYLOW', 'LOWEST')), 'HIGH')
        ff.ffmpeg_preset = 'GOOD'; ff.gopsize = 24; ff.audio_codec = 'NONE'
        s.render.filepath = os.path.join(SAIDA, nome); s.render.use_file_extension = False
        with bpy.context.temp_override(scene=s):
            bpy.ops.render.render(animation=True, scene=s.name)
        print('VIDEO', nome, os.path.getsize(os.path.join(SAIDA, nome)) // 1024, 'KB', flush=True)
    if not SUP and os.path.isdir(os.path.join(AQUI, q)):
        quadros = sorted(f for f in os.listdir(os.path.join(AQUI, q)) if f.endswith('.png'))
        if quadros:
            import subprocess
            subprocess.run([r'F:\Projetos\Ferramentas\ComfyUI\venv\Scripts\python.exe', '-c',
                "from PIL import Image; import sys; Image.open(sys.argv[1]).convert('RGB').save(sys.argv[2], quality=85)",
                os.path.join(AQUI, q, quadros[0]), os.path.join(SAIDA, 'corte.jpg')], check=True)
            print('THUMB corte.jpg', os.path.getsize(os.path.join(SAIDA, 'corte.jpg')) // 1024, 'KB', flush=True)
