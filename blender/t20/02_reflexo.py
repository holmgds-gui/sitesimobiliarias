# T20 item 2: the bright trapezoid in the living-room glass was the 2.5 x 2.0 m fill light "luz_teto_estar" (render only) seen
# in the mezzanine railing and the high windows. The luz_teto_* area lights are fills with no visible fixture: off for reflections.
import bpy
n = 0
for o in bpy.data.objects:
    if o.type == 'LIGHT' and o.name.startswith('luz_teto_') and o.data.type == 'AREA':
        o.visible_glossy = False; n += 1
print('T20 02 reflexo ok:', n, 'luzes de teto fora dos reflexos')
