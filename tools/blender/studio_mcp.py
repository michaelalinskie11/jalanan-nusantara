"""Bangun salinan studio MCP dari Studio.blend keluaran foto_g82.py."""
import bpy
import math
import sys
from pathlib import Path
from mathutils import Vector

s=bpy.context.scene
cam=s.camera
if not bpy.app.background or 'Bodi' not in s.objects or 'Depan' in s.objects:
    raise RuntimeError("Buka Studio.blend asli dari foto_g82.py dalam sesi latar.")
out=Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(parents=True,exist_ok=False)

# Bentuk panel dan jalur optik sebelum menyetel pencahayaan.
cam.location=(5.42,3.37,1.385)
cam.rotation_euler=(math.pi/2-.14,0,math.pi/2+.613)
cam.data.lens=55.6
from math import exp
def sat(t):return max(0,min(1,t))
def shape(v):
 x,y,z=v
 w=abs(y)
 belt=exp(-((z-.81)/.29)**2)*exp(-((x-.56)/1.55)**2)
 front=sat((x-1.74)/.39)
 corner=sat((w-.4)/.49)
 nose=front*exp(-((z-.59)/.215)**2)
 shift=.115*sat((z-.77)/.32)*exp(-((x-.7)/1.16)**2)
 return Vector((x-shift-.092*corner**2*front*sat((z-.25)/.29),
 y*(1+.041*corner*nose),z+.062*belt+.048*nose*corner+.018*nose))
# Simpan koordinat awal agar semua bagian bergerak dari dasar yang sama.
for ob in list(s.objects):
 if ob.name.startswith(('Plane','Roda','Kaliper')):continue
 if ob.type not in ('MESH','CURVE'):continue
 if ob.name.startswith(('Bodi','Lis','LED','Sudut bumper','Ujung lensa','Bingkai','Bahu','Kaca lampu','Optik','Bibir depan','Keliling gril','Dudukan emblem')):
  mesh=ob.data
  if not mesh.get('acuan_asal'):
   backup=mesh.copy()
   backup.name='Awal_'+mesh.name
   mesh['acuan_asal']=backup.name
  src=(bpy.data.meshes if ob.type=='MESH' else bpy.data.curves)[mesh['acuan_asal']]
  if ob.type=='MESH':
   for a,b in zip(mesh.vertices,src.vertices): a.co=shape(b.co)
   mesh.update()
  else:
   for line,original in zip(mesh.splines,src.splines):
    for a,b in zip(line.points,original.points):a.co=(*shape(b.co.xyz),1)
    for a in line.points:
     if a.co.x>2.22 and .51<a.co.z<.71:a.co.x+=.018
 else:
  if 'mula' not in ob:ob['mula']=list(ob.location)
  ob.location=shape(ob['mula'])
  if ob.name.startswith(('Rumah proyektor','Proyektor','Reflektor')) and ob.location.x>2:
   ob.rotation_euler.z=.30*(1 if ob.location.y>0 else -1)
   ob.location.x-=.012 if ob.name.startswith('Rumah') else .002
cam.data.lens=51.7
cam.data.shift_x=.004
cam.data.shift_y=.004
s.world.color=(.46,.48,.49)
s.view_settings.exposure=.18
for ob in s.objects:
 if ob.type=='LIGHT' and ob.location.z==5:ob.data.energy=670
 if ob.name.startswith('Dudukan pelat') and ob.location.x>0:ob.scale.z=.72
 if ob.type=='FONT' and ob.location.x>0:ob.hide_render=True
def light(n,p,w,h,energy):
 ob=bpy.data.objects.get(n)
 if ob is None:
  ob=bpy.data.objects.new(n,bpy.data.lights.new(n,'AREA'))
  s.collection.objects.link(ob)
 ob.location=p
 ob.data.shape='RECTANGLE'
 ob.data.size=w;ob.data.size_y=h
 ob.data.energy=energy
 ob.rotation_euler=(Vector((.35,0,.85))-ob.location).to_track_quat('-Z','Y').to_euler()
light('Pantul Kaca',(1.1,-3.7,4.9),4.6,.38,56)
light('Pantul Kap',(0,-1.85,4.96),3,.075,49)
light('Panel sisi',(0.4,4.3,1.85),3.7,.19,56)
light('Garis atap',(-2.1,2.3,4.1),2.5,.13,74)
p=bpy.data.materials['0d603d'].node_tree.nodes.get("Principled BSDF").inputs
p['Base Color'].default_value=(.002,.217,.131,1)
p['Roughness'].default_value=.195
def line(n,points,radius,mat):
 ob=bpy.data.objects.get(n)
 if not ob:
  curve=bpy.data.curves.new(n,'CURVE')
  ob=bpy.data.objects.new(n,curve)
  s.collection.objects.link(ob)
 c=ob.data
 c.splines.clear()
 c.dimensions='3D'
 c.bevel_depth=radius
 c.materials.clear()
 c.materials.append(bpy.data.materials[mat])
 sp=c.splines.new('POLY')
 sp.points.add(len(points)-1)
 for pt,co in zip(sp.points,points):pt.co=(*co,1)
body=bpy.data.objects['Bodi']
bpy.context.view_layer.update()
for sign in (-1,1):
 pts=[]
 for i in range(46):
  y=i*.0134
  x=2.247-.16*y**2
  ok,pt,normal,index=body.ray_cast((x,y*sign,1.3),(0,0,-1))
  if ok and pt.z>.683:pts.append((x,sign*y,pt.z+.001))
 line('Celah kap'+str(sign),pts,.003,'141a21')
for ob in s.objects:
 if ob.name.startswith(('Roda','Kaliper')) and ob.location.x>0:
  ob.rotation_euler.z=-.145
for ob in s.objects:
 if ob.name.startswith('Plane'):
  ob.data.materials[0].node_tree.nodes.get("Principled BSDF").inputs['Base Color'].default_value=(.57,.59,.54,1)
cam.data.shift_y=-.007
s.view_settings.exposure=-.09
s.world.color=(.33,.355,.37)
p=bpy.data.materials['0d603d'].node_tree.nodes.get("Principled BSDF").inputs
p['Base Color'].default_value=(.001,.19,.112,1)
s.render.resolution_x=1440
s.render.resolution_y=1080
s.cycles.samples=24
cam.name='Depan'
for idx,(name,pos,lens,aim) in enumerate([('Depan',None,None,None),('Belakang',(-6.2,4.3,1.02),51,(-.744,0,.645)),('Samping',(0,10,.765),65,(0,0,.68))]):
 c=cam
 if pos:
  c=bpy.data.objects.new(name,bpy.data.cameras.new(name))
  s.collection.objects.link(c)
  c.location=pos
  c.rotation_euler=(Vector(aim)-c.location).to_track_quat('-Z','Y').to_euler()
  c.data.lens=lens
 marker=s.timeline_markers.new(name,frame=idx+1)
 marker.camera=c
s.frame_start=1
s.frame_end=3
s.frame_set(1)
s.camera=cam
s.render.filepath='//Depan.png'

# Sesuaikan sudut depan dan jarak roda khusus foto studio.
s.render.threads_mode='FIXED'
s.render.threads=5
s.frame_set(1)
cam=bpy.data.objects['Depan']
s.camera=cam
cam.data.shift_x=.014
cam.data.shift_y=.002
cam.location=(5.18,3.02,1.275)
cam.rotation_euler=(math.pi/2-.128,0,math.pi/2+.596)
cam.data.lens=49.9
from math import exp
def clamp(t):return min(1,max(0,t))
def revise(p):
 x,y,z=p
 a=abs(y)
 outer=clamp((a-.42)/.47)
 hood=clamp((x-1.79)/.41)
 arch=exp(-((x-1.42)/.44)**4)
 dx=arch*.067*clamp((a-.59)/.22)
 dx-=hood*(.007+.153*outer**2*clamp((z-.39)/.25))
 dx-=.085*exp(-((x-.63)/.56)**2)*clamp((z-.69)/.19)
 h=.068*exp(-((x-.53)/.77)**2)*clamp((z-.6)/.24)
 h-=.046*hood*max(0,1-a/.65)*clamp((z-.49)/.22)
 h-=.039*hood*exp(-((z-.38)/.125)**2)*outer
 return Vector((x+dx,y*(1+.022*outer*hood-.178*hood*clamp((.69-a)/.32)),z+h))
for ob in list(s.objects):
 if ob.type not in ('MESH','CURVE','FONT') or ob.name.startswith('Plane'):continue
 if ob.name.startswith(('Roda','Kaliper')):
  if ob.location.x>0:
   ob.location.x=1.496
   ob.rotation_euler.z=-.285
  continue
 if 'awal519' not in ob:ob['awal519']=list(ob.location)
 pos=Vector(ob['awal519'])
 if pos.length>.01 or ob.type=='FONT':
  ob.location=revise(pos)
  continue
 data=ob.data
 if 'ref519' not in data:
  orig=data.copy()
  orig.name='ref519_'+data.name
  data['ref519']=orig.name
 orig=(bpy.data.meshes if ob.type=='MESH' else bpy.data.curves)[data['ref519']]
 if ob.type=='MESH':
  for v,u in zip(data.vertices,orig.vertices):v.co=revise(u.co)
  data.update()
 else:
  for l,src in zip(data.splines,orig.splines):
   for v,u in zip(l.points,src.points):v.co=(*revise(u.co.xyz),1)

for ob in s.objects:
 if ob.type=="LIGHT" and ob.location.y>1:
  if "start_watts" not in ob:ob["start_watts"]=ob.data.energy
  ob.data.energy=ob["start_watts"]*.64
 if ob.name.startswith("Plane"):
  ob.data.materials[0].node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.37,.395,.36,1)

for ob in s.objects:
 if ob.name.startswith('Bilah'):ob.scale.y=.864
 if ob.name.startswith('Dudukan pelat') and ob.location.x>0:ob.scale.y=.84

s.view_settings.exposure=-.1
for ob in s.objects:
 if ob.type=='LIGHT' and ob.location.y>1:
  ob.data.energy=ob['start_watts']*.42
 if ob.name.startswith('Bilah'):ob.scale.y=.8
for ob in s.objects:
 if ob.name.startswith('Rumah proyektor') or ob.name.startswith('Reflektor'):
  ob.location.x-=.01
s.render.resolution_x=1440
s.render.resolution_y=1080
s.cycles.samples=16

# Hindari pantulan panel studio yang menutupi kaca pada kamera belakang.
for obj in s.objects:
    if obj.type=='LIGHT' and obj.location.z>=4 and obj.visible_glossy:
        for frame,visible in [(1,True),(2,False),(3,True)]:
            obj.visible_glossy=visible
            obj.keyframe_insert(data_path='visible_glossy',frame=frame)
s.frame_set(1)
s.render.filepath='//Final.png'
bpy.ops.wm.save_as_mainfile(filepath=str(out/'G82-MCP.blend'),compress=True)
