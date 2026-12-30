"""Blender 4.5 — profil dan jalur LED Jelajah, dengan pratinjau mesh WebGL."""
import json
import sys
from pathlib import Path
import bpy

root = Path(__file__).resolve().parents[2]
target, *preview = sys.argv[sys.argv.index("--")+1:]
target = Path(target).resolve()
if target.exists():
    raise FileExistsError(target)
js = root / "docs/sirkuit.js"

# Urutan x, tinggi, lebar, kecuali bahu memakai x, lebar, tinggi.
profil = {
    "bahu": [(-2.11,.784,.752),(-2.04,.838,.785),(-1.85,.892,.837),
             (-1.51,.921,.869),(-1.29,.924,.88),(-1.03,.902,.865),
             (-.71,.867,.836),(-.22,.851,.818),(.48,.858,.804),
             (.91,.886,.801),(1.26,.914,.822),(1.48,.916,.818),
             (1.76,.89,.78),(1.97,.84,.73),(2.065,.801,.706),(2.11,.765,.683)],
    "atap": [(-1.85,.843,0),(-1.7,.918,0),(-1.45,1.07,0),(-1.16,1.238,0),
             (-.96,1.323,0),(-.8,1.366,0),(-.61,1.391,0),(-.33,1.406,0),
             (0,1.399,0),(.29,1.35,0),(.46,1.277,0),(.6,1.186,0),
             (.79,1.022,0),(.91,.919,0),(1.055,.813,0)],
    "panah": [(2.17,.626,.528),(2.174,.591,.515),(2.174,.547,.504),
              (2.174,.545,.487),(2.17,.555,.45)],
    "pita": [(-2.177,.646,.211),(-2.177,.652,.43),(-2.177,.659,.61),
             (-2.177,.664,.725),(-2.109,.66,.833),(-2.04,.657,.867),
             (-1.976,.654,.892),(-1.84,.646,.912)],
    "laser": [(-2.178,.632,.295),(-2.178,.621,.357),(-2.178,.591,.428),
              (-2.178,.556,.49),(-2.178,.543,.543),(-2.178,.548,.594),
              (-2.178,.569,.653),(-2.178,.608,.705),(-2.178,.651,.739)]
}


def controls():
    group = bpy.data.collections.new("Profil sebelum panelM4")
    bpy.context.scene.collection.children.link(group)
    for name, points in profil.items():
        curve = bpy.data.curves.new(name, 'CURVE')
        curve.dimensions = '3D'
        curve.bevel_depth = .004
        line = curve.splines.new('POLY')
        line.points.add(len(points)-1)
        for p, (x,y,z) in zip(line.points, points):
            p.co = (x,-y,z,1) if name == "bahu" else (x,-z,y,1)
        group.objects.link(bpy.data.objects.new(name, curve))
    group.hide_viewport = group.hide_render = True


def export():
    data = {}
    for name in profil:
        points = bpy.data.objects[name].data.splines[0].points
        rows = []
        for p in points:
            x,y,z = p.co.xyz
            row = (x,-y,z) if name == "bahu" else (x,z,-y)
            rows.append([round(v,5) or 0 for v in row])
        if len(rows) < 2 or (name in ("bahu","atap") and
                             any(a[0] >= b[0] for a,b in zip(rows,rows[1:]))):
            raise ValueError(f"Periksa titik kontrol {name}")
        data[name] = rows
    src = js.read_text(encoding="utf8")
    start = src.index("    // BEGIN BLENDER G82")
    end = src.index("    // END BLENDER G82", start)
    block = "    // BEGIN BLENDER G82\n    const g82={\n"
    for key, rows in data.items():
        block += "      "+key+":"+json.dumps(rows,separators=(",",":"))+",\n"
    js.write_bytes((src[:start]+block+"    };\n"+src[end:]).encode())


def model(path):
    mats = {}
    for name, data in json.loads(Path(path).read_text()).items():
        mesh = bpy.data.meshes.new(name)
        indices, vertices, faces, colors = {}, [], [], []
        for start in range(0,len(data),18):
            face = []
            color = int(data[start+3])
            for i in (start,start+6,start+12):
                x,y,z = data[i:i+3]
                key = (color,round(x,6),round(y,6),round(z,6))
                if key not in indices:
                    indices[key] = len(vertices)
                    vertices.append((x,-z,y))
                face.append(indices[key])
            if len(set(face)) == 3:
                faces.append(face)
                colors.append(color)
        mesh.from_pydata(vertices,[],faces)
        slots = {}
        for poly, color in zip(mesh.polygons,colors):
            c = int(color)
            if c == 0xff762e:
                c = 0x0d603d
            if c not in mats:
                mat = bpy.data.materials.new(f"{c:06x}")
                mat.diffuse_color = [(((c>>i)&255)/255)**2.2 for i in (16,8,0)]+[1.]
                mat.metallic = .53 if c == 0x0d603d else .15
                mat.roughness = .22
                if c in (0xfffce9,0xff4731,0xff2d21,0xffffcf):
                    mat.use_nodes = True
                    bsdf = mat.node_tree.nodes.get("Principled BSDF")
                    bsdf.inputs["Base Color"].default_value = mat.diffuse_color
                    bsdf.inputs["Emission Color"].default_value = mat.diffuse_color
                    bsdf.inputs["Emission Strength"].default_value = 3
                mats[c] = mat
            if c not in slots:
                slots[c] = len(mesh.materials)
                mesh.materials.append(mats[c])
            poly.material_index = slots[c]
        mesh.validate()
        mesh.update()
        positions = [(0,0,0)] if name in ("Bodi","Lis") else [
            (x,y,.34) for x in (-1.4285,1.4285) for y in (-.795,.795)]
        for pos in positions:
            ob = bpy.data.objects.new(name,mesh)
            ob.location = pos
            bpy.context.scene.collection.objects.link(ob)
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            area.spaces.active.shading.color_type = 'MATERIAL'
            area.spaces.active.region_3d.view_distance = 6


if not bpy.data.filepath:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    controls()
if preview:
    model(preview[0])
export()
bpy.ops.wm.save_as_mainfile(filepath=str(target), compress=True)
