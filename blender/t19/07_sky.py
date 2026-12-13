# T19 step 7, Sky: a dramatic pink-and-orange sunset with clouds (Poly Haven "the_sky_is_on_fire", CC0, 4K) as the world, turned
# so its sun rakes the street facade from the front-left. The previous day sky stays in the file as "ceu_dia" (fake user):
# render_ambientes.py uses it for cameras with "hora": "claro" (and the blue-hour one for "azul", as before).
import bpy, math, os
import numpy as np

AQUI = os.path.dirname(bpy.data.filepath)
HDR = os.path.join(AQUI, 'ceu_originais', 'the_sky_is_on_fire_4k.hdr')
AZ_SOL = math.radians(55)   # where the sun must be, seen from the house: 0 = +x (the street), 90 = +y

w = bpy.context.scene.world; nt = w.node_tree
env = next(n for n in nt.nodes if n.type == 'TEX_ENVIRONMENT')
if 'ceu_dia' not in bpy.data.images:
    env.image.name = 'ceu_dia'; env.image.use_fake_user = True
img = bpy.data.images.load(HDR, check_existing=True); img.name = 'ceu_por_do_sol'
env.image = img

# the HDRI's sun: brightest region (downsampled), as azimuth/elevation of Blender's equirectangular mapping
W, H = img.size
px = np.empty(W * H * 4, np.float32); img.pixels.foreach_get(px)
lum = px.reshape(H, W, 4)[::4, ::4, :3].sum(2)
v, u = np.unravel_index(np.argmax(lum), lum.shape)
u, v = (u * 4 + 2) / W, (v * 4 + 2) / H
az_img, el = (0.5 - u) * 2 * math.pi, (v - 0.5) * math.pi
del px, lum

mp = nt.nodes.get('T19_rot') or nt.nodes.new('ShaderNodeMapping'); mp.name = 'T19_rot'
tc = nt.nodes.get('T19_coord') or nt.nodes.new('ShaderNodeTexCoord'); tc.name = 'T19_coord'
nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], env.inputs['Vector'])
mp.inputs['Rotation'].default_value[2] = az_img - AZ_SOL   # lookup = Rz(r) . direction
w['t19_sol'] = [AZ_SOL, el]                                # step 8 aims the sun lamp here
print('T19 07 sky ok: sol do HDRI az %.1f el %.1f graus' % (math.degrees(az_img), math.degrees(el)))
