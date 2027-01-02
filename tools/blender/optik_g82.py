"""Revisi studio dari G525. Kerjakan di Blender latar pada salinan bersih."""
import math
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

scene = bpy.context.scene
if not bpy.app.background or 'Inti gril' not in scene.objects or 'Sirip spion' in scene.objects:
    raise RuntimeError('Gunakan G82.blend dari panel_g82.py')
dest, render_width, samples = sys.argv[sys.argv.index('--') + 1:]
out = Path(dest).resolve()
out.mkdir(parents=True)


def ramp(t):
    t = min(max(t, 0), 1)
    return t*t*(3-2*t)


def stroke(name, pts, size, color):
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions = '3D'
    curve.bevel_depth = size
    curve.bevel_resolution = 2
    curve.use_fill_caps = True
    curve.materials.append(bpy.data.materials[color])
    line = curve.splines.new('POLY')
    line.points.add(len(pts)-1)
    for q, p in zip(line.points, pts):
        q.co = (*p, 1)
    ob = bpy.data.objects.new(name, curve)
    scene.collection.objects.link(ob)
    return ob


def panel(name, rows, color, level=2):
    n = len(rows[0])
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([p for row in rows for p in row], [],
                     [(i,i+n,i+n+1,i+1) for i in range(n*(len(rows)-1)) if (i+1)%n])
    mesh.materials.append(bpy.data.materials[color])
    for f in mesh.polygons:
        f.use_smooth = True
    ob = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(ob)
    sub = ob.modifiers.new('Permukaan', 'SUBSURF')
    sub.levels = sub.render_levels = level
    return ob


# Angkat bibir bagasi bersama panel yang berbatasan.
def shape(p):
    x,y,z = p
    w = abs(y)
    rear = ramp((-x-1.21)/.9)
    deck = rear*ramp((z-.44)/.37)
    shoulder = math.exp(-((x+1.32)/.58)**2)*ramp((w-.59)/.28)
    arch = shoulder*math.exp(-((z-.835)/.112)**2)
    door = ramp((x+1.13)/.63)*ramp((1.16-x)/.55)*ramp((w-.73)/.11)
    inset = .018*math.exp(-((z-.5)/.15)**2)+.008*math.exp(-((z-.776)/.046)**2)
    screen = .126*ramp((x+.73)/.64)*ramp((z-1.01)/.32)*(1-ramp((w-.718)/.093))
    return Vector((x+screen, y+math.copysign(1,y)*(.006*arch-door*inset),
                   z+.044*deck+.026*arch+.011*rear*ramp((z-.79)/.08)))


for ob in list(scene.objects):
    if ob.hide_render or ob.type not in ('MESH','CURVE','FONT'):
        continue
    if ob.name.startswith(('Plane','Roda','Kaliper')):
        continue
    if ob.location.length>.001:
        ob.location = shape(ob.location)
    elif ob.type=='MESH':
        for v in ob.data.vertices:
            v.co = shape(v.co)
            if ob.name=='Bodi' and .43<v.co.x<.78 and abs(v.co.y)>.881 and v.co.z>.996:
                v.co.z += .052
        ob.data.update()
    elif ob.type=='CURVE':
        for line in ob.data.splines:
            for p in line.points:
                p.co = (*shape(p.co.xyz),1)
    if ob.name.startswith(('Keliling gril','Sirip gril','Inti gril')):
        for v in ob.data.vertices:
            x,w,z=v.co.x,abs(v.co.y),v.co.z
            if ob.name.startswith('Keliling gril'):
                v.co.x+=.031*ramp((x-2.19)/.12)
            elif ob.name.startswith('Sirip gril'):
                v.co.y*=.88
                v.co.x-=.009+.035*ramp((w-.19)/.137)
                v.co.z+=.009 if z>.5 else -.009
            else:
                v.co.x-=.024
        ob.data.update()
    if ob.name=='Proyektor':
        ob.hide_render=True
    if ob.name.startswith('Optik520-'):
        ob.scale.y *= 1.22
        ob.scale.z *= .88
    if ob.name.startswith('Difuser'):
        for v in ob.data.vertices:
            v.co.x-=.035-.028*ramp((abs(v.co.y)-.61)/.24)
            v.co.z+=.039*ramp((v.co.z-.19)/.16)
        ob.data.update()
    if ob.name.startswith('Lensa'):
        for v in ob.data.vertices:
            v.co.x -= .054*ramp((abs(v.co.y)-.57)/.21)
        ob.data.update()
    if ob.name.startswith('LED') and ob.type=='CURVE':
        line = ob.data.splines[0]
        mat = ob.data.materials[0].name
        if mat=='fffce9' and line.points[0].co.x>2:
            # Dua pandu cahaya lebar dengan bibir miring dan kaki pendek.
            ob.data.bevel_depth = .0105
            a,b = [p.co.xyz.copy() for p in line.points[-2:]]
            side = math.copysign(1,a.y)
            across = Vector((-.58,.81*side,0)) if a.y*side<.6 else Vector((-.8,.6*side,0))
            for delta, radius, tone in [(.008,.006,'fffce9'),(.019,.003,'b3bac2'),(-.014,.0025,'8299ad')]:
                stroke('Tepi DRL',[a+delta*across,b+delta*across],radius,tone)
            stroke('Alis DRL',[b-.014*across,b+.021*across,b+.036*across-Vector((0,0,.004))],.004,'eaf2f6')
        elif mat in ('ff4731','ff2d21','a21a16') and line.points[0].co.z>.6:
            ob.hide_render = True

# Hilangkan lapisan bumper lama di belakang bidang lengkung baru.
mesh=scene.objects['Bodi'].data
bm=bmesh.new()
bm.from_mesh(mesh)
old=[]

trim=mesh.materials.find('141d26')
assert trim>=0
# Potong satu garis ambang yang sama pada kedua segitiga tiap panel.
# Pemilihan berdasarkan pusat segitiga meninggalkan gerigi warna cat.
ambang = [f for f in bm.faces if mesh.materials[f.material_index].name=='0d603d'
          and all(-1.14<v.co.x<.75 and .71<abs(v.co.y)<.89 and
                  .85<v.co.z<1.09 for v in f.verts)]
edges = {e for f in ambang for e in f.edges}
verts = {v for e in edges for v in e.verts}
bmesh.ops.bisect_plane(bm,geom=[*ambang,*edges,*verts],dist=.00001,
                       plane_co=(0,0,.951),plane_no=(0,0,1))
for face in bm.faces:
    x,y,z=face.calc_center_median()
    # Segitiga warisan di antara ambang dan karet kaca ikut membawa
    # warna cat. Pertahankan pilar dan satukan bagian bawah dengan lis.
    if (all(-1.14<v.co.x<.75 and .71<abs(v.co.y)<.89 and
            .95098<v.co.z<1.09 for v in face.verts)
            and mesh.materials[face.material_index].name=='0d603d'):
        face.material_index=trim
    if x< -2.05 and z<.38 and mesh.materials[face.material_index].name in (
            'e4ebf0','3e444b','697681','060709'):
        old.append(face)
    if x>2 and abs(y)>.48 and .18<z<.56 and mesh.materials[face.material_index].name=='0d603d':
        old.append(face)
    elif x>2.18 and abs(y)<.35 and .18<z<.67 and mesh.materials[face.material_index].name in ('182026','30373c','080c10'):
        old.append(face)
    elif -.61<x<-.31 and .69<z<.79 and abs(y)>.835:
        old.append(face)
    elif .42<x<.8 and z>1 and abs(y)>.87 and mesh.materials[face.material_index].name=='ffae43':
        old.append(face)
bmesh.ops.delete(bm,geom=old,context='FACES')
bm.to_mesh(mesh)
bm.free()

bpy.context.view_layer.update()
graph=bpy.context.evaluated_depsgraph_get()
shell=scene.objects['Karoseri G82'].evaluated_get(graph)
for ob in list(scene.objects):
    if ob.name.startswith('Pintu'):
        for p in ob.data.splines[0].points:
            x,y,z=p.co.xyz
            side=math.copysign(1,y)
            hit,q,_,_=shell.ray_cast((x,side*1.35,z),(0,-side,0))
            if hit:
                p.co.y=q.y+.002*side
    if ob.name.startswith(('LED','Tepi DRL','Alis DRL')) and ob.type=='CURVE':
        pts=ob.data.splines[0].points
        if pts[0].co.x<1.9 or pts[0].co.z<.56:
            continue
        for p in pts:
            x,y,z=p.co.xyz
            lens=scene.objects['Kaca lampu.001' if y>0 else 'Kaca lampu'].evaluated_get(graph)
            hit,q,_,_=lens.ray_cast((3,y,z),(-1,0,0))
            if hit:
                p.co.x=q.x-.012
            else:
                p.co.x-=.025
    if ob.name.startswith('Optik520-'):
        ob.location.x-=.016 if abs(ob.location.y)<.6 else .012
    if ob.name.startswith('Reflektor'):
        ob.rotation_euler.z=math.copysign(.66 if abs(ob.location.y)>.6 else .43,ob.location.y)
        ob.location.x-=.007
        ob.scale.y*=1.23
    if ob.name.startswith('Sudut bumper'):
        ob.hide_render=True
    if ob.name.startswith('Bahu bumper'):
        ob.hide_render=True

# Sumber studio lama melewatkan proyektor pertama tanpa akhiran numerik.
for i in range(3):
    original=scene.objects['Optik520-Proyektor.002'+str(i)]
    mirror=original.copy()
    mirror.name='Optik520-Kiri'+str(i)
    mirror.location.y*=-1
    mirror.rotation_euler.z*=-1
    scene.collection.objects.link(mirror)
assert sum(o.name.startswith('Optik520-') and not o.hide_render for o in scene.objects)==12

for side in (-1,1):
    # Pegangan pintu sewarna bodi dengan cekungan hitam di bawahnya.
    for tone,h,r in [('141a21',.814,.035),('0d603d',.821,.022)]:
        rows=[]
        for t,scale in [(-1,.05),(-.93,.74),(-.76,1),(-.37,1.04),(.61,1),(.91,.84),(1,.15)]:
            row=[]
            for j in range(13):
                angle=math.pi*2*j/12
                lift=.858 if tone=='141a21' else .876+.011*(1-t*t)
                row.append((-.47+.093*t,side*(lift+.019*scale*math.cos(angle)),
                            h-.006*t+r*scale*math.sin(angle)))
            rows.append(row)
        panel('Pegangan',rows if side<0 else rows[::-1],tone,1)
    stroke('Sensor pintu',[(-.506,side*.905,.824),(-.468,side*.906,.823)],.0024,'141a21')
    # Dua bilah horizontal pendek pada ventilasi di belakang roda depan.
    for z in (.593,.647):
        panel('Bilah ventilasi',[[(x,side*(w+d),z+h) for d,h in
              [(0,-.011),(.012,-.009),(.014,.002),(.008,.007),(-.005,.009)]]
              for x,w in [(.858,.879),(.869,.886),(.91,.892),(.937,.891)]],'30373c')
    stroke('Bibir ventilasi',[(x,w*side,h) for x,w,h in
           [(.865,.889,.51),(.853,.892,.616),(.847,.896,.708),
            (.854,.9,.755),(.87,.903,.761),(.953,.909,.768)]],.004,'141a21')
    for k,tone in enumerate(('63ccef','29419c','e13439')):
        x=.878+.009*k
        stroke('Aksen ventilasi',[(x,side*.905,.727),(x+.006,side*.905,.741)],.004,tone)
    # Rel vertikal berada di belakang bilah gril, dengan sudut melandai.
    # Kisi radiator lebih gelap dan terletak di belakang bilah utama.
    for h,width in [(.207,.225),(.273,.269),(.352,.293),(.478,.294),(.562,.273),(.631,.233)]:
        rows=[]
        for t in (0,.04,.33,.67,.96,1):
            w=.036+t*(width-.036)
            x=2.329-.026*ramp((w-.17)/.14)
            rows.append([(x+dx,side*w,h+dz) for dx,dz in
                         [(-.018,-.009),(.005,-.008),(.009,.003),(.003,.008),(-.018,.009)]])
        panel('Kisi dalam',rows if side>0 else rows[::-1],'141a21',1)
    for w in (.091,.258):
        stroke('Rel gril',[(x,w*side,z) for x,z in
               [(2.315,.202),(2.33,.316),(2.335,.487),(2.327,.623)]],.007,'182026')
    # Dudukan bilah samping mengikuti lengkungan sepatbor.
    panel('Sisi bumper', [[(x+dx,side*(w+dy),h) for dx,dy in
          [(-.065,-.034),(-.012,-.006),(.008,.004),(.044,-.009),(.083,-.046)]]
          for x,w,h in [(1.954,.838,.177),(1.938,.871,.206),(1.936,.887,.298),
                        (1.94,.89,.403),(1.929,.889,.511),(1.912,.878,.618),
                        (1.88,.858,.681)]],'0d603d')
    # Satu panel utuh mengitari lubang masuk udara. Jaga lipatan di sisi luar.
    cheek=[]
    for w,x,z,h,drop in [(.298,2.272,.605,.406,.0),(.321,2.281,.6,.406,.0),
                         (.35,2.284,.578,.405,.0),(.392,2.283,.568,.404,.0),
                         (.435,2.279,.559,.402,.0),(.485,2.27,.555,.401,.0),(.536,2.256,.559,.399,.0),
                         (.586,2.238,.561,.396,.0),(.616,2.213,.57,.39,.0),
                         (.635,2.2,.575,.379,.0),(.66,2.18,.581,.313,.0),(.691,2.15,.59,.225,.006),
                         (.71,2.127,.599,.214,.018),(.748,2.093,.61,.211,.036),
                         (.779,2.054,.625,.212,.051),(.801,2.027,.632,.211,.072),
                         (.829,1.987,.647,.209,.085),(.854,1.965,.652,.21,.092),
                         (.872,1.934,.658,.209,.027),(.88,1.923,.662,.209,-.019)]:
        # Lipatan diagonal dari bawah lensa ke sirip luar. Dua rusuk
        # berdekatan menjaga batas cekungan saat Catmull-Clark diterapkan.
        k=ramp((w-.365)/.36)*(1-ramp((w-.76)/.12))
        garis=z-.052-.074*k
        cheek.append([(u,w*side,b) for u,b in [
            (x-.075,z+.043),(x-.013,z+.023),(x+.016,z-.025),
            (x+.032,garis+.018),(x+.039,garis),(x+.036,garis-.009),
            (x+.017+.32*drop,h+(garis-h)*.41),(x+.047+drop,h+.018),
            (x+.046+drop,h+.002),(x+.032+drop,h-.004),(x-.048+drop,h-.013)]])
    for row in cheek:
        for j,(u,w,z) in enumerate(row):
            weight=ramp((abs(w)-.63)/.17)*ramp((.61-z)/.16)
            row[j]=(u+.009*weight,w+side*.014*weight,z)
    panel('Sudut halus',cheek if side<0 else cheek[::-1],'0d603d')
    # Rongga masuk udara. Bagian bawah mengikuti kelengkungan splitter.
    duct=[]
    for w,top,x in [(.316,.397,2.299),(.352,.398,2.297),(.48,.393,2.276),
                    (.582,.39,2.245),(.616,.386,2.224),(.636,.367,2.21),
                    (.674,.262,2.18),(.683,.219,2.17)]:
        duct.append([(u,side*w,h) for u,h in [
            (x,top+.013),(x-.008,top),(x-.058,top-.021),
            (x-.093,.21),(x-.088,.196),(x-.024,.188),(x+.002,.19)]])
    panel('Terowongan udara',duct if side<0 else duct[::-1],'080c10',1)
    # Penyangga miring di dalam bukaan dan lipatan hitam pada sudut bawah.
    panel('Sirip intake', [[(x+dx,side*(w+dw),h) for dx,dw in
          [(-.052,.003),(-.01,.005),(0,.004),(0,-.006),(-.048,-.006)]]
          for x,w,h in [(2.243,.521,.19),(2.245,.522,.204),
                        (2.252,.584,.378),(2.253,.588,.397)]],'141a21',1)
    panel('Splitter samping', [[(x+dx,side*w,z) for dx,z in
          [(-.08,.196),(-.005,.186),(.01,.176),(.008,.156),(-.026,.153),(-.12,.157)]]
          for w,x in [(.63,2.197),(.685,2.186),(.757,2.155),(.819,2.114),
                      (.87,2.047),(.886,1.983),(.887,1.935)]],'141a21')
    # Bagian atas lampu menyatu dengan ujung kap.
    nose=[]
    for w,x,z,h in [(.197,2.345,.663,.717),(.235,2.335,.656,.716),
                    (.273,2.317,.632,.719),(.31,2.308,.59,.721),
                    (.349,2.304,.598,.724),(.403,2.284,.63,.73),
                    (.49,2.245,.665,.744),(.567,2.201,.692,.754),
                    (.64,2.149,.719,.762),(.692,2.105,.742,.767)]:
        nose.append([(u,w*side,b) for u,b in [
            (x-.068,z-.018),(x,z),(x+.005,z+.012),
            (x-.011,h-.021),(x-.046,h-.006),(x-.117,h-.002)]])
    panel('Hidung kap',nose if side<0 else nose[::-1],'0d603d')
    # Bilah hitam yang mengikuti sisi intake.
    panel('Celah udara',[[(x+dx,side*(w+dw),z) for dx,dw in
         [(-.016,-.012),(.006,-.01),(.008,.011),(-.014,.013)]]
         for x,w,z in [(2.127,.805,.208),(2.13,.802,.235),(2.138,.777,.371),
                       (2.145,.749,.486),(2.136,.746,.5)]],'080c10')
    # Batas dua bahan pada bumper belakang dan bibir bawah di atas knalpot.
    panel('Lis difuser',[[(-u,side*w,z) for u,z in
          [(x-.087,h+.025),(x-.012,h+.006),(x,h),(x+.006,h-.019),
           (x-.003,h-.032),(x-.025,h-.048),(x-.085,h-.066)]]
          for w,x,h in [(0,2.329,.368),(.18,2.329,.369),(.47,2.32,.367),
                        (.61,2.309,.361),(.72,2.292,.338),(.774,2.275,.277),
                        (.801,2.254,.26),(.856,2.193,.237),(.867,2.12,.226)]],'141a21')
    panel('Bak knalpot',[[(-u,side*w,z) for u,z in
          [(2.237,.318),(2.244,.286),(2.238,.177),(2.215,.154),(2.035,.151)]]
          for w in (0,.3,.57,.646)],'080c10')
    for w in (.155,.64):
        panel('Sirip difuser', [[(-x,side*(w+t),z) for t,z in
              [(-.007,.269),(-.006,h),(.006,h),(.007,.269)]]
              for x,h in [(2.045,.139),(2.182,.135),(2.291,.16),(2.304,.221)]],'141a21')
    # Punggung lampu tersambung ke bidang bagasi dan sisi sepatbor.
    upper,lower=[],[]
    for w,x,h,b,edge in [
        (.235,2.311,.777,.763,2.272),(.265,2.318,.781,.751,2.27),
        (.36,2.317,.789,.724,2.263),(.44,2.314,.791,.702,2.25),
        (.55,2.301,.793,.68,2.227),(.64,2.296,.795,.668,2.202),
        (.72,2.3,.793,.656,2.155),(.76,2.28,.789,.655,2.14),
        (.8,2.243,.784,.656,2.112),(.83,2.202,.78,.657,2.079),
        (.85,2.164,.775,.662,2.034),(.87,2.122,.77,.669,1.98),
        (.89,2.071,.762,.68,1.91),(.91,2.014,.749,.702,1.82),
        (.92,1.973,.739,.719,1.77),(.923,1.915,.733,.727,1.74)]:
        upper.append([(-u,side*w,z) for u,z in [
            (x-.045,h-.047),(x-.002,h-.012),(x,h-.001),
            (x-.003,h+.009),(x-.012,h+.019),
            (edge+.028,.87-.075*ramp((w-.69)/.22)),(edge-.08,.903-.055*ramp((w-.69)/.22))]])
        lower.append([(-u,side*w,z) for u,z in [
            (x-.038,b+.052),(x-.005,b+.012),(x,b),
            (x-.008,b-.012),(x-.028,b-.026),
            (2.26-.25*ramp((w-.805)/.123),.542+.076*ramp((w-.34)/.39)),
            (2.212-.26*ramp((w-.805)/.123),.469)]])
    for row in upper[-4:]+lower[-4:]:
        for j,(u,w,z) in enumerate(row):
            row[j]=(u,w*(1-.063*ramp((j-3)/3)),z)
    # Tepi luar kembali masuk ke panel sayap, tanpa ujung terbuka.
    for loop in [upper,lower]:
        for k,row in enumerate(loop[-3:]):
            for j,(x,w,z) in enumerate(row):
                lipat=ramp((k+.52)/2.5)
                row[j]=(x+(0 if j<3 else .038),w*(.99-.057*lipat),
                        z+(.728-z)*lipat*.72)
        loop.append([(x+.035,w*.971,z) for x,w,z in loop[-1]])
    panel('Bahu bagasi',upper if side<0 else upper[::-1],'0d603d')
    panel('Bawah lampu',lower if side>0 else lower[::-1],'0d603d')
    # Kulit utama sudah menutup sayap belakang. Biarkan ujung lensa
    # bertemu langsung dengan bahu mobil tanpa lapisan sepatbor kedua.
    # Penampang berputar, dari mantel baja ke bibir gulung dan rongga.
    for w in (.366,.491):
        def ring(x,r):
            return [(x,side*(w+r*math.cos(t)),.224+r*math.sin(t))
                    for t in (math.tau*k/16 for k in range(17))]
        for name,tone,profil in [
                ('Mantel pipa','3e444b',[(-2.208,.055),(-2.32,.056),(-2.35,.056)]),
                ('Bibir pipa','e4ebf0',[(-2.35,.056),(-2.36,.056),(-2.364,.053),
                                        (-2.364,.049),(-2.36,.046)]),
                ('Rongga pipa','060709',[(-2.36,.046),(-2.29,.045),(-2.26,.034),(-2.25,.001)])]:
            panel(name,[ring(x,r) for x,r in profil],tone,1)
    bpy.context.view_layer.update()
    lens=scene.objects['Lensa.001' if side>0 else 'Lensa'].evaluated_get(
        bpy.context.evaluated_depsgraph_get())
    def seat(w,z):
        hit,p,_,_=lens.ray_cast((-3,side*w,z),(1,0,0))
        if not hit:
            raise ValueError((w,z))
        return p-Vector((.006,0,0))
    main=[]
    for i in range(65):
        w=.282+.616*i/64
        main.append(seat(w,.764-.032*ramp((w-.65)/.26)))
    stroke('LED',main,.008,'ff4731')
    stroke('Pita bawah',[v+Vector((0,0,-.012)) for v in main[5:]],.004,'a21a16')
    for k in range(3):
        pts=[]
        for j in range(33):
            t=j/32
            w=.627+k*.05+(.892-.627-k*.05)*t
            pts.append(seat(w,.751-.022*t-(.064-k*.007)*math.sin(t*math.pi)))
        stroke('LED',pts,.0042,'ff2d21')
    stroke('Pemisah bagasi',[seat(.541,.694+i*.006)+Vector((-.006,0,0))
           for i in range(16)],.0038,'141a21')
    # Cangkang hitam, lekukan di sisi dalam dan lampu sein pada spion.
    rows=[]
    for w,dx,z,r in [(.79,.026,1.11,.12),(.805,.021,1.12,.27),(.86,.012,1.121,.62),
                     (.945,0,1.117,1), (1.014,-.012,1.116,1), (1.046,-.025,1.12,.79),
                     (1.057,-.034,1.127,.27),(1.059,-.036,1.127,.02)]:
        rows.append([(.58+dx+r*x,w*side,z+r*h) for x,h in
                     [(-.083,-.039),(-.056,-.057),(.043,-.054),(.095,-.021),
                      (.104,.009),(.089,.032),(.037,.056),(-.072,.052),(-.085,.041)]])
    panel('Sirip spion',rows if side>0 else rows[::-1],'141a21')
    stroke('Sein spion',[(x,w*side,h) for x,w,h in
            [(.682,.921,1.121),(.681,.947,1.121),(.672,.998,1.12),
             (.662,1.019,1.12),(.635,1.04,1.12)]],.004,'8299ad')
    stroke('Kaki spion',[(.592,.809*side,.981),(.588,.846*side,1.026),
                         (.582,.907*side,1.079)],.025,'141a21')

    # Sambungan di atas bagasi mengikuti permukaan yang sudah disubdivisi.
    bpy.context.view_layer.update()
    shell = scene.objects['Karoseri G82'].evaluated_get(bpy.context.evaluated_depsgraph_get())
    path=[]
    for i in range(32):
        t=i/31
        hit,p,_,_=shell.ray_cast((-1.62-.638*t,side*(.649-.095*t),1.6),(0,0,-1))
        if hit:
            path.append(p+Vector((0,0,.0015)))
    stroke('Garis bagasi',path,.003,'141a21')

# Pemandu merah mengikuti lengkung kaca dekat pertemuan dengan atap.
# Warna diam tetap gelap. Ekspor mengaktifkan strip ini dengan kedua rem.
glass=scene.objects['Bodi'].evaluated_get(bpy.context.evaluated_depsgraph_get())
strip=[]
for i in range(25):
    w=(i-12)*.014
    hit,p,_,_=glass.ray_cast((-1.042+.34*w*w,w,1.6),(0,0,-1))
    if not hit or p.z<1.18:
        raise ValueError('Posisi kaca belakang berubah')
    strip.append(p+Vector((-.002,0,.002)))
stroke('Bingkai rem tengah',strip,.011,'141a21')
stroke('Rem tengah',[p+Vector((-.004,0,.007)) for p in strip[1:-1]],.006,'751c1a')

front=scene.objects['Depan']
front.location=(4.316,2.765,1.189)
front.rotation_euler=(math.pi/2-.1082,0,math.pi/2+.6328)
front.data.lens=41.445
front.data.shift_x,front.data.shift_y=-.03,-.035
scene.render.resolution_x = int(render_width)
scene.render.resolution_y = int(render_width)*3//4
scene.cycles.samples = max(1,int(samples))
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'G82.blend'),compress=True)
if int(samples):
    for i in (1,2,3):
        scene.frame_set(i)
        scene.render.filepath=str(out/(scene.camera.name+'.png'))
        bpy.ops.render.render(write_still=True)
