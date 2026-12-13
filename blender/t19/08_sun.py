# T19 step 8, Sun: the sun lamp on the HDRI sun's azimuth (step 7), at golden hour: 12 degrees up (the HDRI's own sun sits at
# ~2 degrees, which would leave the facade in the neighbours' shadow), warm (~3000 K), 0.75 degree disc for slightly soft shadows.
import bpy, math
from mathutils import Vector

az, el_hdri = bpy.context.scene.world['t19_sol']
el = max(el_hdri, math.radians(12))
sol = bpy.data.objects['Sol']
d = Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)))  # towards the sun
sol.rotation_mode = 'XYZ'
sol.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
sol.data.angle = math.radians(0.75)
sol.data.color = (1.0, 0.70, 0.45)       # ~3000 K
sol.data.energy = 4.0
print('T19 08 sun ok: az %.0f el %.0f' % (math.degrees(az), math.degrees(el)))
