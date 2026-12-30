"""Studio foto untuk salinan eksterior M4 Jelajah, Blender 4.5."""
import sys
from math import radians, sin, cos, pi, exp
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
for obj in scene.objects:
    if obj.name.startswith(("Roda","Kaliper")):
        obj.location.y *= 1.035
        obj.location.z = .351
        obj.scale = (1.07,1,1.07)

def pelek(bm,mesh):
    # Sepuluh jari bercabang dengan alur hitam dan tepi bubut.
    old = [f for f in bm.faces if mesh.materials[f.material_index].name in
           ('212730','414954','b3bac2')]
    bmesh.ops.delete(bm,geom=old,context='FACES')
    dark = mesh.materials.find('212730')
    alloy = mesh.materials.find('b3bac2')
    for side in (-1,1):
        for i in range(10):
            for branch in (-1,1):
                prev = None
                for r,a,w,d in [(.042,.19,.011,.125),(.086,.092,.009,.114),
                                (.121,.042,.007,.117),(.166,.126,.007,.124),
                                (.203,.161,.009,.121),(.223,.19,.012,.117)]:
                    angle = i*pi/5 + branch*a
                    row=[]
                    for offset,depth in [(-w,d-.02),(-w,d-.003),(-w+.002,d),
                                         (-w+.005,d),(w-.002,d),(w,d-.003),(w,d-.02)]:
                        x=r*cos(angle)-offset*sin(angle)
                        z=r*sin(angle)+offset*cos(angle)
                        row.append(bm.verts.new((x,side*depth,z)))
                    if prev:
                        for j in range(len(row)):
                            f=bm.faces.new((prev[j-1],prev[j],row[j],row[j-1]))
                            f.material_index = alloy if j==3 else dark
                    prev=row

for mesh in bpy.data.meshes:
    bm = bmesh.new()
    bm.from_mesh(mesh)
    if mesh.name == "Roda":
        pelek(bm,mesh)
    if mesh.name == "Bodi":
        # Buang serat lama, reflektor kotak dan lis krom atas lampu depan.
        remove = []
        for f in bm.faces:
            x,y,z = f.calc_center_median()
            mat = mesh.materials[f.material_index].name
            if ((x < -1.8 and mat in ('ff2d21','ff4731','5f2425','c53727','c23425','a21a16','35151d','36111b'))
                    or (x>2.29 and z>.63 and mat=='-00001')
                    or (x>2.2 and mat=='30373c' and min(abs(z-.52),abs(z-.32))>.013)
                    or (x > 1.8 and mat in ('c1cbd4','fffce9','ffb33e','101a26','34424d',
                                           '252d36','273443','152438','52647c','91a8c0','749cde'))
                    or (x > 2.31 and abs(y)<.32 and .34<z<.49 and mat in ('141d26','-00001'))):
                remove.append(f)
        bmesh.ops.delete(bm,geom=remove,context='FACES')
        for v in bm.verts:
            x,y,z = v.co
            if (x>2.29 and abs(y)<.041 and .632<z<.714 and
                    any(mesh.materials[f.material_index].name in ('afbac3','141d26','2385ce','eaf2f6')
                        for f in v.link_faces)):
                # Emblem dan alasnya mengikuti kemiringan muka kap.
                v.co.x += .052-.72*(z-.673)
                v.co.z += .035-.31*(z-.673)
                continue
            if .92<x<2.265 and z>.698 and abs(y)<.64:
                # Lipatan kap meruncing ke arah gril.
                t=(x-.92)/1.345
                d=abs(y)-(.405-.102*t)
                v.co.z += sin(pi*t)*(.028*exp(-(d/.073)**2)-.012*exp(-((d+.09)/.05)**2))
            if .74 < abs(y) and abs(abs(x)-1.43)<.47 and z<.82:
                v.co.y += .018*(1 if y>0 else -1)*max(0,1-abs(abs(x)-1.43)/.47)
            if x > 1.86:
                if x>2.22 and abs(y)>.42 and .51<z<.67:
                    v.co.y += (z-.58)*.27*(1 if y>0 else -1)
                # Lebarkan kisi secara bertahap tanpa celah ke panel sebelah.
                fade = min(1,(x-1.86)/.43)*max(0,min(1,(.82-z)/.18))
                v.co.y += y*.14*fade*max(0,min(1,(.8-abs(y))/.46))
                if abs(y)>.42 and z<.53:
                    v.co.x -= .036*fade*min(1,(abs(y)-.42)/.38)
                    v.co.z -= .035*fade*exp(-((z-.42)/.095)**2)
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
    elif m.name in ('212730','b3bac2'):
        p["Base Color"].default_value = (.5,.53,.55,1) if m.name=='b3bac2' else (.007,.009,.012,1)
        p["Metallic"].default_value = .87
        p["Roughness"].default_value = .21
    elif m.name in ('91979a','707b88','bcc3ce','a2a9b2','e2e7ea','777f8a'):
        p["Base Color"].default_value = (.042,.046,.052,1)
        p["Metallic"].default_value = .95
        p["Roughness"].default_value = .19
    elif m.name in ("16304a","101a26","152438"):
        p["Base Color"].default_value = (.006,.011,.013,1)
        p["Roughness"].default_value = .08
        p["Coat Weight"].default_value = .85
        if m.name == "16304a":
            nodes=m.node_tree.nodes
            mix=nodes.new("ShaderNodeMixShader")
            glass=nodes.new("ShaderNodeBsdfTransparent")
            glass.inputs[0].default_value=(.49,.61,.60,1)
            mix.inputs[0].default_value=.56
            links=m.node_tree.links
            links.new(bs.outputs[0],mix.inputs[1])
            links.new(glass.outputs[0],mix.inputs[2])
            links.new(mix.outputs[0],nodes.get("Material Output").inputs[0])
            p["IOR"].default_value = 1.44
            p["Coat Weight"].default_value = .16
            p["Roughness"].default_value = .035
    elif m.name in ("30373c","182026"):
        p["Base Color"].default_value = (.022,.024,.028,1)
        p["Metallic"].default_value = .66
        p["Roughness"].default_value = .16
    elif m.name in ("080c10","10151c","394148"):
        p["Base Color"].default_value = (.001,.001,.001,1)
        p["Specular IOR Level"].default_value = .085
        p["Roughness"].default_value = .55
    elif m.name in ("-00001","141a21","141d26"):
        p["Base Color"].default_value = (.004,.005,.006,1)
        p["Roughness"].default_value = .19
    elif m.name in ("697681","3e444b","e4ebf0","abb1b8"):
        p["Base Color"].default_value = (.074,.082,.09,1)
        p["Metallic"].default_value = .87
        p["Roughness"].default_value = .25
    elif m.name in ("b7bcc4","c1cbd4","75787b"):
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

def pad(name,pos,dimensions,mat,radius,tilt=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos)
    obj=bpy.context.object
    obj.name=name
    obj.dimensions=dimensions
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    obj.rotation_euler.y=tilt
    obj.data.materials.append(bpy.data.materials[mat])
    mod=obj.modifiers.new("Tepi","BEVEL")
    mod.width=radius
    mod.segments=5
    obj.modifiers.new("Normal","WEIGHTED_NORMAL")
    return obj

clear=bpy.data.materials.new("Kaca bening")
clear.use_nodes=True
tree=clear.node_tree
transparent=tree.nodes.new('ShaderNodeBsdfTransparent')
reflect=tree.nodes.get('Principled BSDF')
reflect.inputs["Base Color"].default_value=(.018,.022,.028,1)
reflect.inputs["Roughness"].default_value=.04
mix=tree.nodes.new('ShaderNodeMixShader')
mix.inputs[0].default_value=.79
tree.links.new(reflect.outputs[0],mix.inputs[1])
tree.links.new(transparent.outputs[0],mix.inputs[2])
tree.links.new(mix.outputs[0],tree.nodes.get("Material Output").inputs[0])
strip("Dudukan emblem",[
    [(x,b,z-abs(b)*.17) for b in (-.118,-.068,0,.068,.118)]
    for x,z in [(2.258,.716),(2.315,.739),(2.348,.717),(2.377,.681),(2.381,.649)]
],"0d603d")
pad("Dasbor",(.62,0,.725),(.58,1.49,.188),"141d26",.074)
pad("Spion tengah",(.325,0,1.217),(.059,.232,.065),"141a21",.025)
for s,z in [(1,.415),(-1,.61)]:
    pad("Dudukan pelat",(s*2.416,0,z),(.032,.493,.115),"141a21",.009)
    bpy.ops.object.text_add(location=(s*2.434,0,z),rotation=(pi/2,0,s*pi/2))
    text=bpy.context.object.data
    text.body="B  26  JN"
    text.align_x=text.align_y='CENTER'
    text.size=.076
    text.extrude=.0012
    text.materials.append(bpy.data.materials["eaf2f6"])
bpy.ops.mesh.primitive_torus_add(location=(.293,-.39,.822),rotation=(0,1.16,0),
                                major_radius=.166,minor_radius=.018)
bpy.context.object.data.materials.append(bpy.data.materials["141a21"])
for sign in [-1,1]:
    pad("Jok",(-.325,.39*sign,.719),(.22,.512,.743),"141a21",.105,-.22)
    pad("Sandaran",(-.43,.39*sign,1.121),(.174,.295,.239),"141a21",.075,-.15)
    # Lensa cembung dengan tepi gelap dan dua pandu cahaya.
    def optik(y,z):
        return (2.326-.155*(y-.39)-max(0,y-.775)**2*16,sign*y,z)
    outline=[(.39,.588,.576),(.422,.605,.548),(.488,.618,.531),(.616,.65,.525),
             (.747,.673,.544),(.804,.678,.576),(.854,.665,.624),(.874,.653,.651)]
    strip("Optik",[[optik(y,z) for z in (upper,lower)] for y,upper,lower in outline],"101a26")
    # Tutup rongga antara tepi bawah kaca dan saluran udara.
    shoulder=[]
    for y,upper,low in outline:
        x,b,h=optik(y,low)
        corner=max(0,(y-.64)/.234)
        bottom=.372+.036*corner
        shoulder.append([(x-.044,b,h+.024),(x+.011,b,h),(x+.027,b,h-.026),
                         (x+.033-.065*corner,b,bottom+.043),(x+.02-.083*corner,b,bottom),
                         (x-.065-.079*corner,b,bottom-.01)])
    strip("Bahu bumper",shoulder,"0d603d")
    # Bingkai melingkar dari bibir kisi menuju permukaan bumper.
    contour=[(.036,.403),(.036,.605),(.046,.662),(.095,.69),
             (.26,.684),(.308,.664),(.355,.581),(.379,.448),
             (.366,.326),(.316,.207),(.27,.183),(.077,.183),
             (.044,.211),(.036,.284)]
    bezel=[]
    for y,z in contour[-2:]+contour+contour[:2]:
        basis=Vector((y-.19,z-.434)).normalized()
        inset=.06*max(0,(y-.25)/.14)
        bezel.append([(x-inset,sign*max(0,y+t*basis.x),z+t*basis.y-.022*max(0,(z-.56)/.13))
                      for x,t in [(2.317,-.004),(2.388,0),(2.395,.011),
                                  (2.39,.023),(2.363,.044),(2.298,.067)]])
    strip("Keliling gril",bezel,"0d603d")
    # Pipi bumper membulat di luar lubang pendingin rem.
    rows=[]
    for y,x,h,b in [(.546,2.336,.475,.371),(.622,2.316,.485,.37),
                    (.697,2.29,.486,.225),(.73,2.26,.496,.203),
                    (.788,2.212,.521,.211),(.833,2.155,.555,.231),
                    (.879,2.065,.585,.235),(.908,1.967,.611,.22),(.912,1.856,.64,.196)]:
        rows.append([(x-.07,sign*y,h+.045),(x,sign*y,h),
                     (x+.012,sign*y,h-.022),(x+.016,sign*y,b+.04),
                     (x,sign*y,b),(x-.08,sign*y,b-.008)])
    strip("Sudut bumper",rows,"0d603d")
    led([(2.235,.776*sign,.239),(2.245,.763*sign,.414),
         (2.248,.758*sign,.452)],.006,"080c10")
    strip("Kaca lampu",[
        [(optik(y,z)[0]+.038,sign*y,z) for z in (upper,(upper+low)/2,low)]
        for y,upper,low in outline],"Kaca bening")
    strip("Bibir depan",[
        [(x,sign*y,z) for x,z in [(d-.076,.201),(d,.197),(d+.008,.175),(d-.06,.155)]]
        for y,d in [(0,2.39),(.3,2.385),(.47,2.35),(.735,2.274),(.8,2.215),(.844,2.106)]
    ],"0d603d")
    for y in (.545,.69):
        pad("Rumah proyektor",(optik(y,.59)[0]-.026,sign*y,.592),(.085,.158,.099),
            "101a26",.023)
    for edge in (1,2):
        rim=[]
        for row in outline:
            x,b,h=optik(row[0],row[edge])
            rim.append([(x+.019,b,h),(x+.018,b,h+.005),(x-.074,b,h+.007)])
        strip("Bingkai lensa",rim,"141a21")
    strip("Ujung lensa",[[optik(y,z) for z in (top,low)] for y,top,low in
          [(.762,.674,.552),(.795,.681,.566),(.844,.673,.587),(.89,.653,.639)]],"152438")
    led([(2.269,sign*.787,.629),(2.245,sign*.827,.64)],.004,"ffae43")
    for y,z in [(.548,.564),(.701,.578)]:
        x=optik(y,z)[0]+.014
        pad("Reflektor",(x,y*sign,z+.021),(.014,.086,.061),"152438",.006)
        pad("Proyektor",(x+.009,sign*(y-.013),z+.024),(.013,.041,.026),"91a8c0",.006)
        led([(x+.012-.13*dy,sign*(y+dy),z+dz) for dy,dz in
             [(-.012,-.008),(.012,-.009),(.023,-.005),(.05,.07)]],.008,"fffce9")
        led([(x+.009,sign*(y+.02),z+.061),(x+.006,sign*(y+.067),z+.071)],.003,"749cde")
    for z in (.337,.521):
        pad("Bilah",(2.377,.206*sign,z),(.037,.348,.022),"30373c",.009)
    pad("Kisi samping",(2.309,sign*.522,.292),
        (.044,.021,.155),"182026",.008).rotation_euler.x=-sign*.46
    led([(2.033,sign*.894,.258),(2.007,sign*.895,.43)],.005,"ffae43")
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
        return (-2.37+.062*y*y+max(0,y-.71)**2*6.5,sign*y,z)
    rear=[]
    for y,top,base in [(.248,.741,.725),(.36,.75,.689),(.64,.754,.638),
                       (.8,.75,.617),(.885,.737,.622),(.928,.715,.681)]:
        x,b,h=lens(y,top)
        rear.append([(x+.11,b*.91,h),(x,b,h),(x-.003,b,h-.012),
                     (x-.003,b,base+.012),(x,b,base),(x+.11,b*.91,base)])
    strip("Lensa",rear,"35151d")
    def fiber(y,z):
        x,b,h = lens(y,z)
        return (x-.012,b+sign*.004,h)
    led([fiber(.279+i*.0155,.726-.022*(i/40)**4) for i in range(41)],.006,"ff4731")
    led([fiber(.456+i*.013,.686-.031*sin(pi*i/32)) for i in range(33)],.005,"a21a16")
    for k in range(3):
        led([fiber(.657+k*.042+(.238-k*.042)*i/24,
                  .711-(.064-.007*k)*sin(pi*i/24)) for i in range(25)],.0035,"ff2d21")
    led([(-2.329,sign*.811,.36),(-2.344,sign*.796,.502)],.008,"a21a16")

panel((1,-3,5),5,1.35,520)
panel((1.2,-2.4,5.5),1.75,.32,90)
panel((-.85,-2.1,4.6),2.1,.28,1)
panel((-.15,-2.45,4.8),1.6,.11,1)
panel((2,-1,5.6),1.1,.11,52)
panel((0,-2,2.8),4,.22,105)
panel((3.1,3.6,2.35),1.4,.16,125)
panel((0,3,4),5,.55,190)
panel((4,1,3),3,.55,270)
panel((-4,-1,3),3,.35,105)
panel((.3,-1.1,5.2),2.2,.25,80)
for obj in scene.objects:
    if obj.type=='LIGHT' and obj.location.y < 0 and (obj.location.z < 4.5 or obj.data.size>=5):
        obj.visible_glossy=False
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
bpy.ops.mesh.primitive_plane_add(size=50,location=(0,-6,6),rotation=(radians(90),0,0))
bpy.context.object.data.materials.append(floor)
bpy.ops.object.camera_add()
scene.camera = cam = bpy.context.object
for name, x in [('Depan',4.22),('Belakang',-6.2),('Samping',0)]:
    cam.data.lens = 38 if x>0 else 51
    cam.location = (x,2.65 if x>0 else 4.3,1.21 if x>0 else 1.02)
    aim(cam,(.834 if x>0 else x*.121,0,.574 if x>0 else .645))
    if name=='Samping':
        cam.location=(0,10,.765)
        cam.data.lens=65
        aim(cam,(0,0,.68))
    if x<0:
        for obj in scene.objects:
            if obj.type == 'LIGHT' and obj.location.z >= 4:
                obj.visible_glossy = False
    scene.render.filepath = str(out/(name+".png"))
    if name == 'Depan':
        bpy.ops.wm.save_as_mainfile(filepath=str(out/"Studio.blend"),compress=True)
    bpy.ops.render.render(write_still=True)
