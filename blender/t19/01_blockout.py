# T19 step 1, Blockout: real proportions, nothing floating or sunk. Idempotent: every fix sets an absolute height.
# Measured and already right: ceilings 2.80 (double height 5.80), slabs 0.20, glass railings 1.10, counters 0.94, bar 1.04,
# bathroom door 2.07. Stairs: 15 risers of 20 cm x 22 cm treads in a 3.30 m run between the garage wall and the upper office;
# 17.6 x 28 cm needs a 4.8 m run (an L stair), a plan change left to the owner.
import bpy
from mathutils import Vector

def zmin(o): return min((o.matrix_world @ Vector(v)).z for v in o.bound_box)
def zmax(o): return max((o.matrix_world @ Vector(v)).z for v in o.bound_box)
def pousar(o, z):  # move o so its lowest point is at z
    o.matrix_world.translation.z += z - zmin(o)
    bpy.context.view_layer.update()

# beds: base 0.30 -> 0.23 so the mattress top is at 0.45 (it was 0.52); the upper floor's furniture floated 8 cm over the slab
for cama, piso in (('master', 3.0), ('s01', 3.0), ('s02', 3.0), ('s03', 0.0)):
    ob = bpy.data.objects
    base = ob[f'cama_{cama}_base']
    h = zmax(base) - zmin(base)
    if abs(h - 0.23) > 1e-4: base.scale.z *= 0.23 / h; bpy.context.view_layer.update()
    pousar(base, piso)
    pousar(ob[f'cama_{cama}_colchao'], piso + 0.23); topo = zmax(ob[f'cama_{cama}_colchao'])
    pousar(ob[f'cama_{cama}_manta'], topo - 0.01)
    for t in ('trav0', 'trav1'): pousar(ob[f'cama_{cama}_{t}'], topo - 0.02)
    pousar(ob[f'cama_{cama}_trav_deco'], topo - 0.05)
    pousar(ob[f'cama_{cama}_cabeceira'], piso)
    for m, a in (('-1', '-1'), ('1', 'a1')):  # bedside table and its lamp, each side
        mesa = ob[f'cama_{cama}_mesa{m}.3']
        pousar(mesa, piso)
        pousar(ob[f'{cama}_abajur_base_{a}.3'], zmax(mesa))
        pousar(ob[f'{cama}_abajur_cupula_{a}.3'], zmax(mesa) + 0.27)

# office: desk, chair and lamp on the slab
ob = bpy.data.objects
pousar(ob['escrit_pe'], 3.0); pousar(ob['escrit_cadeira'], 3.0)
pousar(ob['escrit_mesa'], zmax(ob['escrit_pe']) - 0.01); mesa = zmax(ob['escrit_mesa'])
pousar(ob['of_lum_base'], mesa); pousar(ob['of_lum_haste'], mesa + 0.01); pousar(ob['of_lum_cupula'], mesa + 0.39)

# suite 03: rug and bench were 5 cm under the floor
pousar(ob['s03_tapete'], 0.002); pousar(ob['s03_banqueta'], zmax(ob['s03_tapete']) - 0.005)

# leftovers of the Poly Haven book set: 51 hidden books standing at the world origin (deck corner)
for o in [o for o in bpy.data.objects if o.name.startswith(('book_', 'catalogue_', 'magazine_')) and o.hide_render
          and abs(o.matrix_world.translation.y) < 0.3 and o.matrix_world.translation.x < 3]:
    bpy.data.objects.remove(o)
print('T19 01 blockout ok')
