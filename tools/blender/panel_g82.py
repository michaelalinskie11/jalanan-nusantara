"""Panel kupe dengan rangka quad longitudinal. Masukan M4-520.blend."""
import math
import sys
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

scene = bpy.context.scene
if not bpy.app.background or 'Optik520-Proyektor.0020' not in scene.objects:
    raise RuntimeError('Gunakan sesi Blender latar pada M4-520.blend')
target, width, samples = sys.argv[sys.argv.index('--')+1:]
out = Path(target).resolve()
out.mkdir(parents=True)
body = scene.objects['Bodi']
paint = bpy.data.materials['0d603d']
trim = bpy.data.materials['141a21']
bm = bmesh.new()
bm.from_mesh(body.data)
def material(f):
    return body.data.materials[f.material_index].name

# Pisahkan kulit utama dari kaca, tiang, optik, detail pintu dan trim.
islands = []
seen = set()
for face in bm.faces:
    if face in seen or material(face) != paint.name:
        continue
    part = [face]
    seen.add(face)
    for f in part:
        for e in f.edges:
            for n in e.link_faces:
                if n not in seen and material(n) == paint.name:
                    part.append(n)
                    seen.add(n)
    islands.append(part)
skin = max(islands,key=len)
assert len(skin)>6000
skin.extend(f for f in bm.faces if material(f) in ('303840','203038'))
bmesh.ops.delete(bm,geom=skin,context='FACES')
bm.to_mesh(body.data)
bm.free()
for ob in scene.objects:
    if ob.name.startswith('Celah kap'):
        ob.hide_render = ob.hide_viewport = True

def patch(name,rows,mat,level=2):
    n = len(rows[0])
    quads = [(k,k+n,k+n+1,k+1) for k in range(n*(len(rows)-1)) if (k+1)%n]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([pt for row in rows for pt in row],[],quads)
    mesh.materials.append(mat)
    for f in mesh.polygons:
        f.use_smooth = True
    ob = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(ob)
    sub = ob.modifiers.new('Catmull-Clark','SUBSURF')
    sub.levels = sub.render_levels = level
    return ob

def clamp(v):
    return max(0,min(1,v))

# x, setengah lebar, tinggi bahu, tinggi garis tengah.
stations = [
    (-2.34,.793,.806,.84),(-2.29,.827,.855,.872),(-2.18,.876,.88,.896),
    (-2.01,.912,.908,.917),(-1.84,.933,.928,.933),(-1.62,.952,.938,.938),
    (-1.42,.952,.94,.94),(-1.21,.947,.942,.943),(-1.03,.925,.94,.94),
    (-.81,.891,.937,.933),(-.54,.874,.934,.931),(-.15,.868,.932,.931),
    (.18,.87,.938,.94),(.51,.88,.951,.963),(.78,.901,.965,.981),
    (1.02,.921,.968,.983),(1.26,.936,.96,.968),(1.54,.943,.92,.93),
    (1.78,.929,.871,.887),(1.94,.905,.827,.846),(2.12,.855,.779,.792),
    (2.24,.798,.733,.755),(2.308,.746,.692,.72)]

def section(x):
    for a,b in zip(stations,stations[1:]):
        if x<=b[0]:
            t=clamp((x-a[0])/(b[0]-a[0]))
            return [u+(v-u)*t for u,v in zip(a[1:],b[1:])]
    return stations[-1][1:]

axes = (-1.429,1.553)
def row(x,base,sign):
    w,h,c = section(x)
    arch = clamp((base-.15)/.48)
    door = clamp((1.14-abs(x-.05))/.45)
    rear = clamp((-x-1.83)/.51)
    front = clamp((x-1.87)/.438)
    crown = clamp((x-.78)/.36)*clamp((2.27-x)/.44)
    def point(y,z):
        bend = (rear*.135-front*.235)*(y/w)**3
        return (x+bend,y*sign,z)
    shoulder=h-.124+.03*arch
    dist=shoulder-base
    side=[point(w-.06,base+.002),point(w-.019,base),point(w-.009,base+.007),
          point(w-.008,base+.021)]
    for a,d in [(.19,-.015),(.35,-.032),(.55,-.03),(.78,-.009),(.94,.001),(1,.002)]:
        inset = d*(1-arch)*(1+.69*door)
        side.append(point(w+inset,base+dist*a))
    side.extend([point(w-.002,h-.091),point(w-.009,h-.066),
                 point(w-.026,h-.035),point(w-.053,h-.018),
                 point(w-.084,h-.007),point(w-.126,h-.004)])
    ridge=min(.454,.402+.071*(1.5-x))
    side.extend([point(w-.181,h-.003),point(.536,c-.014),
                 point(ridge+.052,c-.009),point(ridge+.019,c+.012*crown),
                 point(ridge,c+.017*crown),point(ridge-.024,c-.008),
                 point(.253,c-.01),point(.19,c-.003),point(.074,c)])
    return side

xs=[(x,.157) for x,_,_,_ in stations if min(abs(x-u) for u in axes)>.44]
for u in axes:
    for s in (-1,1):
        xs.extend([(u+s*.424,.157),(u+s*.392,.157),(u+s*.385,.185),
                   (u+s*.384,.288)])
    for j in range(19):
        angle=math.pi*j/18
        xs.append((u+.383*math.cos(angle),.35+.384*math.sin(angle)))
xs.sort()
rows=[]
for x,b in xs:
    left=row(x,b,1)
    right=row(x,b,-1)
    rows.append(left+[(x,0,section(x)[2])]+right[::-1])
shell=patch('Karoseri G82',rows,paint)
for end in [rows[0],rows[-1]]:
    lip=end[13:-13]
    patch('Penutup ujung',[lip,[(x,y,z-.026) for x,y,z in lip],
          [(x*.992,y,.59) for x,y,z in lip],
          [(x*.954,y,.312 if x<0 else .159) for x,y,z in lip]],paint)

# Titik sumbu berasal dari gambar dimensi G82. Pertahankan lingkar ban.
def remap_x(x):
    if x<axes[0]:
        return -1.32+(x-axes[0])*1.077/(2.435+axes[0])
    if x>axes[1]:
        return 1.537+(x-axes[1])*.86/(2.426-axes[1])
    return -1.32+(x-axes[0])*2.857/(axes[1]-axes[0])

def reposition(pt):
    x,y,z=pt
    y*=.991-.044*clamp((abs(y)-.96)/.102)
    return (remap_x(x),y,z-.001*clamp((z-.94)/.43))

for ob in list(scene.objects):
    if ob.type not in ('MESH','FONT','CURVE') or ob.name.startswith('Plane') or ob.hide_render:
        continue
    if ob.name.startswith(('Roda','Kaliper')):
        front=ob.location.x>0
        ob.location.x=1.537 if front else -1.32
        ob.location.y=math.copysign(.8085 if front else .8025,ob.location.y)
        continue
    if ob.location.length>.001 or ob.type=='FONT':
        ob.location=reposition(ob.location)
    elif ob.type=='MESH':
        for v in ob.data.vertices:
            v.co=reposition(v.co)
        ob.data.update()
    else:
        for spline in ob.data.splines:
            for v in spline.points:
                v.co=(*reposition(v.co.xyz),1)

def seam(name,points,radius):
    curve=bpy.data.curves.new(name,'CURVE')
    curve.dimensions='3D'
    curve.bevel_depth=radius
    curve.materials.append(trim)
    line=curve.splines.new('POLY')
    line.points.add(len(points)-1)
    for v,p in zip(line.points,points):
        v.co=(*p,1)
    ob=bpy.data.objects.new(name,curve)
    scene.collection.objects.link(ob)

bpy.context.view_layer.update()
surface=shell.evaluated_get(bpy.context.evaluated_depsgraph_get())
def cast(origin,direction):
    ok,pt,_,_=surface.ray_cast(origin,direction)
    if not ok:
        raise ValueError(origin)
    return pt-Vector(direction)*.001

for sign in (-1,1):
    door=[]
    for i in range(41):
        t=i/40
        door.append((.8-.105*t**2,.925-.68*t))
    door.extend([(.674,.226),(.64,.219)])
    door.extend([(.64-i*.058,.219) for i in range(1,21)])
    door.extend([(-.56,.229),(-.572,.25)])
    for i in range(41):
        t=i/40
        door.append((-.574-.064*t*t,.26+.653*t))
    seam('Pintu',[cast((x,sign*1.3,z),(0,-sign,0)) for x,z in door],.0034)
    hood=[(2.215-.09*(i/36)**2,.584*i/36) for i in range(37)]
    hood.extend([(2.125-1.22*i/60,.584+.158*i/60) for i in range(1,61)])
    seam('Kap',[cast((x,sign*y,1.6),(0,0,-1)) for x,y in hood],.003)
    # Ambang menutup peralihan kaca ke bahu sepatbor di pangkal spion.
    sill=[]
    for x,w,z in [(-1.39,.774,.978),(-1.21,.802,.953),(-.97,.811,.943),
                  (-.48,.804,.938),(.11,.802,.945),(.50,.801,.96),
                  (.71,.798,.969),(.86,.77,.976)]:
        p=cast((x,sign*w,1.6),(0,0,-1))
        sill.append([(x,sign*(w-.063),z+.006),(x,sign*w,z+.003),
                     (x,sign*(w+.012),p.z+.005),(x,sign*(w+.018),p.z-.018)])
    patch('Ambang kaca',sill,trim)

# Tutup rongga di belakang bezel dari sudut tiga perempat. Bilah mengikuti
# lengkungan hidung agar ujungnya tidak menembus pipi bumper.
for ob in list(scene.objects):
    if ob.name.startswith('Bilah'):
        ob.hide_render = True
    if ob.type == 'FONT' and abs(ob.location.x)>2.2:
        front = ob.location.x>0
        plate = next(p for p in scene.objects if p.name.startswith('Dudukan pelat')
                     and (p.location.x>0)==front)
        ob.hide_render = ob.hide_viewport = False
        ob.location = (math.copysign(2.401,ob.location.x),0,plate.location.z)
        ob.data.size = .064 if front else .076
for sign in (-1,1):
    def grille(z,lo,hi,depth):
        pts=[]
        for t in (0,.03,.25,.5,.75,.97,1):
            w=lo+(hi-lo)*t
            pts.append((2.345-.049*clamp((w-.246)/.134)+depth,w*sign,z))
        return pts if sign<0 else pts[::-1]
    ring=[(.181,.074,.269),(.185,.052,.284),(.216,.033,.316),
          (.33,.031,.368),(.442,.031,.377),(.558,.031,.354),
          (.627,.035,.322),(.654,.053,.3),(.664,.083,.266)]
    patch('Inti gril',[grille(z,a,b,0) for z,a,b in ring],bpy.data.materials['080c10'])
    for z,w in [(.244,.326),(.321,.358),(.519,.354),(.593,.33)]:
        patch('Sirip gril',[grille(z+h,.038,w,d) for h,d in
              [(-.013,-.004),(-.012,.023),(-.007,.029),(.008,.029),(.011,.021),(.012,-.004)]],
              bpy.data.materials['30373c'])

def validate_profile():
    wheels=[o for o in scene.objects if o.name.startswith('Roda')]
    assert len(wheels)==4
    axles=[]
    for front,track in [(False,1.605),(True,1.617)]:
        pair=[o.location for o in wheels if (o.location.x>0)==front]
        assert len(pair)==2 and abs(abs(pair[0].y-pair[1].y)-track)<.001
        axles.append(pair[0].x)
    assert abs(axles[1]-axles[0]-2.857)<.001
    assert abs(shell.dimensions.y-1.887)<.001
    assert all(len(f.vertices)==4 for f in shell.data.polygons)
    assert all(math.isfinite(c) for v in shell.data.vertices for c in v.co)

bpy.context.view_layer.update()
validate_profile()

scene.objects['Depan'].data.shift_x=.008

scene.render.resolution_x=int(width)
scene.render.resolution_y=int(width)*3//4
scene.cycles.samples=int(samples)
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'G82.blend'),compress=True)
if not int(samples):
    sys.exit(0)
for i in (1,2,3):
    scene.frame_set(i)
    scene.render.filepath=str(out/(scene.camera.name+'.png'))
    bpy.ops.render.render(write_still=True)
