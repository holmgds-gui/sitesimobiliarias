# Drone video for the site's opening, in two background steps:
#   blender -b sobrado.blend -P render_video.py -- quadros [--amostras 48]   -> blender/video_quadros/0001.png ...
#   blender -b -P render_video.py -- codificar                               -> site-sobrado/public/video/drone*.mp4
# The encode uses a keyframe every 2 frames so the site can scrub the video smoothly with the scroll.
import bpy, os, sys

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['quadros']
amostras = int(args[args.index('--amostras') + 1]) if '--amostras' in args else 48
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # raiz do repo (vale em qualquer worktree)
QUADROS = os.path.join(BASE, 'blender', args[args.index('--pasta') + 1] if '--pasta' in args else 'video_quadros')  # --pasta video_quadros_ia for the AI frames
SAIDA = os.path.join(BASE, 'site-sobrado', 'public', 'video')

if args[0] == 'quadros':
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    cp = bpy.context.preferences.addons['cycles'].preferences
    cp.compute_device_type = 'HIP'; cp.get_devices()
    for d in cp.devices: d.use = d.type == 'HIP'
    s.cycles.device = 'GPU'; s.cycles.samples = amostras
    s.cycles.use_denoising = True; s.cycles.use_adaptive_sampling = True
    s.render.use_persistent_data = True
    nevoa = s.compositing_node_group.nodes.get('T19c_forca') if s.compositing_node_group else None
    if nevoa: nevoa.inputs[1].default_value = 0.2  # T19 aerial haze: the drone is >60 m from everything, full strength washes it out
    s.camera = bpy.data.objects['DroneCam']
    s.frame_start, s.frame_end = 1, 120
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = 1280, 720, 100
    s.render.image_settings.file_format = 'PNG'
    s.render.filepath = os.path.join(QUADROS, '####')
    s.render.use_overwrite = False  # resume where it stopped
    bpy.ops.render.render(animation=True)
else:
    os.makedirs(SAIDA, exist_ok=True)
    quadros = sorted(f for f in os.listdir(QUADROS) if f.endswith('.png'))
    for nome, (w, h), crf in (('drone.mp4', (1280, 720), 'MEDIUM'), ('drone_celular.mp4', (854, 480), 'MEDIUM')):
        s = bpy.data.scenes.new('cod_' + nome)
        s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
        s.render.fps = 30
        s.frame_start, s.frame_end = 1, len(quadros)
        ed = s.sequence_editor_create()
        strips = ed.strips if hasattr(ed, 'strips') else ed.sequences
        st = strips.new_image('q', os.path.join(QUADROS, quadros[0]), 1, 1, fit_method='FIT')  # reduz para caber (celular 854x480), sem recortar
        for f in quadros[1:]: st.elements.append(f)
        st.frame_final_duration = len(quadros)
        try: st.transform.filter = 'BILINEAR'
        except Exception: pass
        st.use_proxy = False
        if hasattr(s.render.image_settings, 'media_type'): s.render.image_settings.media_type = 'VIDEO'  # Blender 5
        s.render.image_settings.file_format = 'FFMPEG'
        ff = s.render.ffmpeg
        ff.format = 'MPEG4'; ff.codec = 'H264'; ff.constant_rate_factor = crf
        ff.ffmpeg_preset = 'GOOD'; ff.gopsize = 2; ff.use_max_b_frames = True; ff.max_b_frames = 0
        ff.audio_codec = 'NONE'
        s.render.filepath = os.path.join(SAIDA, nome)
        s.render.use_file_extension = False
        bpy.context.window_manager  # noqa
        with bpy.context.temp_override(scene=s):
            bpy.ops.render.render(animation=True, scene=s.name)
        print('VIDEO', nome, os.path.getsize(os.path.join(SAIDA, nome)) // 1024, 'KB', flush=True)
