"""Revisi studio 520 untuk G82-MCP.blend tanpa mengubah aset game."""
import sys
import math
from pathlib import Path
import bpy
from mathutils import Vector

s=bpy.context.scene
if not bpy.app.background or "Depan" not in s.objects or "Kubah proyektor" in bpy.data.materials:
    raise RuntimeError("Gunakan G82-MCP.blend asli dari studio_mcp.py.")
out=Path(sys.argv[sys.argv.index("--")+1]).resolve()
out.mkdir(parents=True,exist_ok=False)
s.frame_set(1)
cam=s.camera
from math import exp
def falloff(t):
    t=max(0,min(1,t))
    return t*t*(3-2*t)
def panel520(p):
    x,y,z=p
    w=abs(y)
    fender=exp(-((x-1.496)/.51)**6)*falloff((w-.5)/.23)*falloff((1-z)/.4)
    prow=falloff((x-1.88)/.36)
    cheek=falloff((w-.48)/.35)*falloff((x-1.87)/.23)
    x+=.057*fender-.061*cheek
    x-=.025*prow*falloff((.31-z)/.16)
    y*=1-.012*fender-.018*prow
    z-=.017*fender*falloff((z-.39)/.25)
    z+=.021*exp(-((x-1.52)/.75)**2)*falloff((z-.57)/.21)
    z+=.02*cheek*exp(-((z-.64)/.125)**2)
    z-=.013*prow*exp(-((z-.39)/.08)**2)
    return Vector((x,y,z))
for ob in list(s.objects):
    if ob.type not in ('MESH','CURVE','FONT') or ob.name.startswith('Plane'): continue
    if ob.name.startswith(('Roda','Kaliper')):
        if ob.location.x>0:
            ob.location.x=1.553
            ob.location.y=.814 if ob.location.y>0 else -.814
            ob.rotation_euler.z=-.323
        continue
    if ob.location.length>.01 or ob.type=='FONT':
        ob.location=panel520(ob.location)
        continue
    if ob.type=='MESH':
        for v in ob.data.vertices:
            v.co=panel520(v.co)
        ob.data.update()
    else:
        for line in ob.data.splines:
            for v in line.points:
                v.co=(*panel520(v.co.xyz),1)
cam.location=(4.96,3.06,1.276)
cam.rotation_euler=(math.pi/2-.135,0,math.pi/2+.632)
cam.data.shift_x=.027
cam.data.shift_y=.003
cam.data.lens=48.3

def optical_material(n,rgb,emit,metal):
    m=bpy.data.materials.get(n) or bpy.data.materials.new(n)
    m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF').inputs
    bs['Base Color'].default_value=(*rgb,1)
    bs['Metallic'].default_value=metal
    bs['Roughness'].default_value=.125
    bs['Emission Color'].default_value=(*rgb,1)
    bs['Emission Strength'].default_value=emit
    return m
rim=optical_material('Ring optik',(.38,.45,.53),.08,.94)
glass=optical_material('Kubah proyektor',(.21,.37,.52),.35,.66)
spot=optical_material('Fokus LED',(.66,.86,1.),1.55,.18)
for ob in list(s.objects):
    if not ob.name.startswith('Proyektor.'):continue
    ob.hide_render=True
    side=1 if ob.location.y>0 else -1
    angle=side*(.56 if abs(ob.location.y)>.6 else .24)
    axis=Vector((math.cos(angle),math.sin(angle),0))
    for k,(depth,r,h,material) in enumerate([(0,.034,.029,rim),(.005,.03,.026,glass),(.013,.021,.012,spot if abs(ob.location.y)>.6 else glass)]):
        n='Optik520-'+ob.name+str(k)
        obj=bpy.data.objects.get(n)
        if not obj:
            bpy.ops.mesh.primitive_uv_sphere_add(segments=28,ring_count=14)
            obj=bpy.context.object
            obj.name=n
            obj.data.materials.append(material)
            for f in obj.data.polygons:f.use_smooth=True
        obj.data.materials[0]=material
        obj.location=ob.location+axis*depth
        obj.scale=(.012,r,h)
        obj.rotation_euler.z=angle
s.view_settings.exposure=-.04
for o in s.objects:
    if o.type=='LIGHT' and o.name.startswith('Panel sisi'):
        o.data.energy=13

for ob in s.objects:
    if ob.name.startswith('LED') and ob.type=='CURVE':
        p=ob.data.splines[0].points[0].co
        if 2.1<p.x<2.28 and .72<abs(p.y)<.82 and p.z<.29:
            ob.hide_render=True

s.frame_set(1)
s.render.resolution_x=1440
s.render.resolution_y=1080
s.cycles.samples=16
s.render.filepath='//Depan.png'
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'M4-520.blend'),compress=True)
