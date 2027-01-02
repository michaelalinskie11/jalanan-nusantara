"""Ekspor mesh G82 dari adegan panel_g82 untuk WebGL 1 tanpa pemuat eksternal."""
import base64
import json
from pathlib import Path
import struct
import sys

import bmesh
import bpy
from mathutils import Matrix


def encoded(data):
    return base64.b64encode(data).decode('ascii')


class Batch:
    """XYZ dalam 0,1 mm, normal bertanda, indeks bahan, indeks segitiga uint16."""
    def __init__(self):
        self.lookup = {}
        self.points = bytearray()
        self.faces = bytearray()

    def add(self, vertices, tag):
        ids = []
        for p, n in vertices:
            key = struct.pack('<hhhbbbB', *(round(c*10000) for c in p),
                              *(round(c*127) for c in n), tag)
            if key not in self.lookup:
                self.lookup[key] = len(self.lookup)
                self.points.extend(key)
            ids.append(self.lookup[key])
        if len(set(ids)) == 3:
            self.faces.extend(struct.pack('<HHH', *ids))

    def pack(self):
        assert self.faces and len(self.lookup) < 65536
        return [encoded(self.points), encoded(self.faces)]


def xyz(p):
    return (p.x, p.z, -p.y)


def color(name):
    palette = {'Kubah proyektor': 0x87a6bf, 'Ring optik': 0x647486,
               'Fokus LED': 0xfffce9, '-00001': 0x101318,
               '212730': 0x11151b, 'b3bac2': 0x9fa6aa}
    if name in palette:
        return palette[name]
    return int(name, 16)


def build():
    scene = bpy.context.scene
    scene.frame_set(1)
    assert 'Karoseri G82' in scene.objects
    batches = {k: Batch() for k in ('bodi', 'roda', 'kaliper', 'lampu', 'lensa')}
    pantul = Batch()
    palette = []
    objects = []
    for ob in scene.objects:
        name = ob.name.split('.')[0]
        if ob.type not in ('MESH', 'CURVE', 'FONT') or ob.hide_render or not ob.visible_get():
            continue
        if name in ('Plane', 'Spion tengah', 'Dasbor', 'Sandaran',
                    'Torus', 'Jok'):
            continue
        if name in ('Roda','Kaliper') and ob.name != name:
            continue
        for mod in ob.modifiers:
            if mod.type == 'SUBSURF':
                mod.levels = 1
            if mod.type == 'BEVEL':
                mod.segments = 2
        if ob.type == 'CURVE':
            ob.data.bevel_resolution = 0
            ob.data.resolution_u = 3
        if name == 'Karoseri G82':
            # Reduksi sesudah subdivisi mempertahankan profil halus.
            reduction = ob.modifiers.new('LOD Web', 'DECIMATE')
            reduction.ratio = .74
        if name.startswith('Optik520-'):
            reduction = ob.modifiers.new('LOD lensa', 'DECIMATE')
            reduction.ratio = .2
        objects.append(ob)
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    for ob in sorted(objects,key=lambda o:o.name):
        part = ob.name.split('.')[0]
        group = part.lower() if part in ('Roda','Kaliper') else 'bodi'
        if part == 'Kaca lampu':
            group = 'lensa'
        obj = ob.evaluated_get(graph)
        mat = obj.matrix_world.copy()
        if ob.type == 'FONT':
            # Sumbu lateral pada kamera game berlawanan dengan kamera studio.
            mat = mat @ Matrix.Diagonal((-1,1,1,1))
        if group in ('roda','kaliper'):
            mat = Matrix.Diagonal((*obj.scale,1))
        normals = mat.to_3x3().inverted().transposed()
        m = obj.to_mesh()
        try:
            m.calc_loop_triangles()
            points = [mat @ v.co for v in m.vertices]
            sn = m.corner_normals
            for tri in m.loop_triangles:
                name = m.materials[tri.material_index].name
                c = 0x8299ad if group == 'lensa' else color(name)
                if c not in palette:
                    palette.append(c)
                target = group
                if part == 'Rem tengah' or (part == 'LED' and c in (0xff4731,0xff2d21)
                                            and points[tri.vertices[0]].x < -1.8):
                    target = 'lampu'
                if tri.area < 1e-10:
                    continue
                vertices = [(xyz(points[v]), xyz((normals @ sn[l].vector).normalized()))
                            for v,l in zip(tri.vertices,tri.loops)]
                batches[target].add(vertices,palette.index(c))
            # Pantulan dan kamera jauh tidak memerlukan tulisan, alur panel,
            # proyektor kecil, atau garis trim. LED tetap digambar terpisah.
            if group != 'bodi' or ob.type != 'MESH' or part.startswith('Optik520-'):
                continue
            if max(obj.dimensions)<.09:
                continue
            bm = bmesh.new()
            try:
                bm.from_mesh(m)
                bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.003)
                bmesh.ops.dissolve_limit(bm,angle_limit=.16,verts=list(bm.verts),
                                         edges=list(bm.edges),delimit={'MATERIAL'})
                bm.to_mesh(m)
            finally:
                bm.free()
            m.update()
            m.calc_loop_triangles()
            points = [mat @ v.co for v in m.vertices]
            sn = m.corner_normals
            for tri in m.loop_triangles:
                c = color(m.materials[tri.material_index].name)
                if tri.area < 1e-8 or c not in palette:
                    continue
                if part == 'LED' and c in (0xff4731,0xff2d21) and points[tri.vertices[0]].x < -1.8:
                    continue
                vertices = [(xyz(points[v]), xyz((normals @ sn[l].vector).normalized()))
                            for v,l in zip(tri.vertices,tri.loops)]
                pantul.add(vertices,palette.index(c))
        finally:
            obj.to_mesh_clear()
    batches['jauh'] = pantul
    data = {k:b.pack() for k,b in batches.items()}
    data['warna'] = palette
    for k,b in batches.items():
        print(k,len(b.lookup),'simpul',len(b.faces)//6,'segitiga')
    return data


if __name__ == '__main__':
    if not bpy.app.background:
        raise RuntimeError('Jalankan pada salinan Blender latar.')
    output = Path(sys.argv[sys.argv.index('--')+1])
    data = build()
    text = '// Dibuat oleh tools/blender/jelajah_web.py\nglobalThis.KUPE_JELAJAH='
    output.write_bytes((text+json.dumps(data,separators=(',',':'))+';\n').encode())
