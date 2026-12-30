"""Studio foto untuk salinan eksterior M4 Jelajah, Blender 4.5."""
import sys
from math import radians, sin, pi
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

if not bpy.app.background:
    raise RuntimeError("Gunakan sesi Blender latar.")
folder, width, samples = sys.argv[sys.argv.index("--")+1:]
out = Path(folder).resolve()
out.mkdir(parents=True, exist_ok=False)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = int(samples)
scene.cycles.max_bounces = 4
scene.cycles.use_denoising = True
scene.render.resolution_x = int(width)
scene.render.resolution_y = int(width)*3//4
scene.render.resolution_percentage = 100
scene.world = bpy.data.worlds.new("Langit studio")
scene.world.color = (.32,.35,.39)
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'

for mesh in bpy.data.meshes:
    bm = bmesh.new()
    bm.from_mesh(mesh)
    if mesh.name == "Bodi":
        # Buang serat lama, reflektor kotak dan lis krom atas lampu depan.
        remove = []
        for f in bm.faces:
            x,y,z = f.calc_center_median()
            mat = mesh.materials[f.material_index].name
            if ((x < -1.8 and mat in ('ff2d21','ff4731','5f2425','c53727','c23425','a21a16','35151d','36111b'))
                    or (x>2.2 and mat=='30373c' and min(abs(z-.52),abs(z-.32))>.013)
                    or (x > 1.8 and mat == 'c1cbd4')):
                remove.append(f)
        bmesh.ops.delete(bm,geom=remove,context='FACES')
        for v in bm.verts:
            x,y,z = v.co
            if x > 1.86:
                if x>2.22 and abs(y)>.42 and .51<z<.67:
                    v.co.y += (z-.58)*.27*(1 if y>0 else -1)
                # Lebarkan kisi secara bertahap tanpa celah ke panel sebelah.
                fade = min(1,(x-1.86)/.43)*max(0,min(1,(.82-z)/.18))
                v.co.y += y*.21*fade*max(0,min(1,(.8-abs(y))/.46))
                v.co.z += .047*fade*max(0,1-abs(y)/.53)*min(1,max(0,(z-.35)/.28))
            if x < -2.24 and abs(y)<.32 and .33<z<.58:
                v.co.z += .076
                v.co.x -= .045
            elif x < -1.88 and z < .47:
                v.co.x += .08*min(1,(-x-1.88)/.35)*min(1,(.47-z)/.16)
                if .32 < abs(y) < .62 and z < .32:
                    v.co.y *= .91
            if x < -1.86 and .52 < z < .79:
                v.co.z += .038*(1-min(1,abs(y)/.95))
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    for face in bm.faces:
        face.smooth = True
    for edge in bm.edges:
        edge.smooth = edge.calc_face_angle(3.14) < radians(38)
    bm.to_mesh(mesh)
    bm.free()

for m in bpy.data.materials:
    m.use_nodes = True
    bs = m.node_tree.nodes.get("Principled BSDF")
    if not bs:
        continue
    p = bs.inputs
    p["Base Color"].default_value = m.diffuse_color
    p["Roughness"].default_value = .32
    if m.name == "0d603d":
        p["Base Color"].default_value = (.003,.193,.123,1)
        p["Metallic"].default_value = .69
        p["Roughness"].default_value = .23
        p["Coat Weight"].default_value = 1
        p["Coat Roughness"].default_value = .085
    elif m.name in ('91979a','707b88','bcc3ce','a2a9b2','e2e7ea','b3bac2','777f8a'):
        p["Base Color"].default_value = (.042,.046,.052,1)
        p["Metallic"].default_value = .95
        p["Roughness"].default_value = .19
    elif m.name in ("16304a","101a26","152438"):
        p["Base Color"].default_value = (.006,.011,.013,1)
        p["Roughness"].default_value = .08
        p["Coat Weight"].default_value = .85
    elif m.name in ("30373c","182026"):
        p["Base Color"].default_value = (.022,.024,.028,1)
        p["Metallic"].default_value = .66
        p["Roughness"].default_value = .16
    elif m.name in ("-00001","080c10","10151c","141a21","394148","141d26"):
        p["Base Color"].default_value = (.004,.005,.006,1)
        p["Roughness"].default_value = .19
    elif m.name in ("b7bcc4","c1cbd4","abb1b8","75787b"):
        p["Metallic"].default_value = .92
        p["Roughness"].default_value = .21

def aim(obj, target):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()

def panel(loc, w, h, power):
    bpy.ops.object.light_add(type='AREA', location=loc)
    light = bpy.context.object
    light.data.shape = 'RECTANGLE'
    light.data.size, light.data.size_y = w,h
    light.data.energy = power
    aim(light,(0,0,.65))

def strip(name, rows, material):
    n = len(rows[0])
    faces = [(i,i+1,i+n+1,i+n) for i in range(n*(len(rows)-1)) if (i+1)%n]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([v for row in rows for v in row],[],faces)
    mesh.materials.append(bpy.data.materials[material])
    for f in mesh.polygons:
        f.use_smooth = True
    obj = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    sub = obj.modifiers.new("Lengkung","SUBSURF")
    sub.levels = sub.render_levels = 2

def led(points, radius, material):
    path = bpy.data.curves.new("Serat","CURVE")
    path.dimensions = '3D'
    path.bevel_depth = radius
    path.materials.append(bpy.data.materials[material])
    line = path.splines.new('POLY')
    line.points.add(len(points)-1)
    for p, xyz in zip(line.points,points):
        p.co = (*xyz,1)
    scene.collection.objects.link(bpy.data.objects.new("LED",path))

for sign in [-1,1]:
    rows = []
    for y,d in [(0,0),(.28,0),(.42,.008),(.68,.025),(.79,.043),(.88,.095),(.93,.22),(.931,.4),(.895,.53)]:
        lift = min(1,y/.65)**2
        rows.append([(-x+d,sign*y,z) for x,z in
                     [(2.24,.49+.14*lift),(2.36,.474+.108*lift),(2.388,.45+.061*lift),(2.397,.425),
                      (2.375,.365),(2.35,.335),(2.312,.295),(2.22,.21)]])
    strip("Bumper",rows,"0d603d")
    strip("Difuser",[[(-x+d,sign*y,z) for x,z in
                       [(2.29,.359),(2.31,.328),(2.247,.224),(2.22,.172),(2.19,.159)]]
                      for y,d in [(0,0),(.31,0),(.61,.009),(.76,.025),(.84,.087),(.88,.19)]],"141a21")
    def lens(y,z):
        return (-2.392+.065*y*y+max(0,y-.73)**2*6,sign*y,z)
    strip("Lensa",[[lens(y,z) for z in (top,base)] for y,top,base in
                  [(.23,.75,.731),(.36,.75,.686),(.64,.754,.618),
                   (.8,.75,.606),(.885,.737,.628),(.935,.715,.693)]],"35151d")
    def fiber(y,z):
        x,b,h = lens(y,z)
        return (x-.012,b+sign*.004,h)
    led([fiber(.264+i*.016,.732-.018*(i/40)**4) for i in range(41)],.007,"ff4731")
    for k in range(3):
        led([fiber(.60+k*.04+(.287-k*.04)*i/24,
                  .725-(.083-.009*k)*sin(pi*i/24)) for i in range(25)],.004,"ff2d21")
    led([(-2.329,sign*.811,.36),(-2.344,sign*.796,.502)],.008,"a21a16")

panel((1,-3,5),5,1.35,375)
panel((0,3,4),5,.55,190)
panel((4,1,3),3,.55,270)
panel((-4,-1,3),3,.35,105)
panel((.3,-1.1,5.2),2.2,.25,80)
floor = bpy.data.materials.new("Beton")
floor.use_nodes = True
bs = floor.node_tree.nodes.get("Principled BSDF")
bs.inputs["Base Color"].default_value = (.46,.46,.425,1)
bs.inputs["Roughness"].default_value = .34
bpy.ops.mesh.primitive_plane_add(size=60,location=(0,0,-.003))
bpy.context.object.data.materials.append(floor)
bpy.ops.mesh.primitive_plane_add(size=50,location=(-7,0,6),rotation=(0,radians(90),0))
bpy.context.object.data.materials.append(floor)
bpy.ops.mesh.primitive_plane_add(size=50,location=(7,0,6),rotation=(0,radians(90),0))
bpy.context.object.data.materials.append(floor)
bpy.ops.object.camera_add()
scene.camera = cam = bpy.context.object
for name, x in [('Depan',4.22),('Belakang',-6.2)]:
    cam.data.lens = 37 if x>0 else 51
    cam.location = (x,2.39 if x>0 else 4.3,1.08 if x>0 else 1.02)
    aim(cam,(.823 if x>0 else x*.121,0,.555 if x>0 else .645))
    if x<0:
        for obj in scene.objects:
            if obj.type == 'LIGHT' and obj.location.z > 4:
                obj.visible_glossy = False
    scene.render.filepath = str(out/(name+".png"))
    if name == 'Depan':
        bpy.ops.wm.save_as_mainfile(filepath=str(out/"Studio.blend"),compress=True)
    bpy.ops.render.render(write_still=True)
