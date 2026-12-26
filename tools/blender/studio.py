# SPDX-License-Identifier: GPL-3.0-or-later
"""Bangun kupe dari Garasi dalam sesi Blender kosong. Lihat README.md."""
import sys
from pathlib import Path

import bpy
from mathutils import Vector


def arah(obj, target):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat("-Z", "Y").to_euler()


def panel(nama, lokasi, ukuran, daya, warna):
    bpy.ops.object.light_add(type="AREA", location=lokasi)
    obj = bpy.context.object
    obj.name = nama
    obj.data.shape = "RECTANGLE"
    obj.data.size, obj.data.size_y = ukuran
    obj.data.energy, obj.data.color = daya, warna
    arah(obj, (0, 0, .6))


if not bpy.app.background:
    raise RuntimeError("Gunakan sesi Blender latar terpisah.")
asal, folder = map(Path, sys.argv[sys.argv.index("--")+1:])
folder = folder.resolve()
folder.mkdir(parents=True, exist_ok=False)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(asal.resolve()))
scene = bpy.context.scene
scene.world = bpy.data.worlds.new("Langit studio")
scene.world.color = (.13, .16, .21)
bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, .008))
lantai = bpy.data.materials.new("Basalt")
lantai.diffuse_color = (.04, .05, .07, 1)
bpy.context.object.data.materials.append(lantai)
panel("Atap", (0, -.8, 5), (6, 2), 520, (1, .91, .82))
panel("Sisi", (1, 4, 2.7), (5, .7), 420, (.64, .8, 1))
panel("Tepi", (-3, -3, 2.9), (4, .65), 650, (.6, .77, 1))
panel("Depan", (5, -.6, 1.9), (3, 1.4), 320, (1, .77, .56))
bpy.ops.object.camera_add(location=(6.3, 5.1, 2.45))
scene.camera = bpy.context.object
scene.camera.data.lens = 58
arah(scene.camera, (0, 0, .68))
scene.render.engine = "CYCLES"
scene.cycles.samples = 12
scene.cycles.max_bounces = 4
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1280, 720
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = "//Kupe.png"
bpy.ops.wm.save_as_mainfile(filepath=str(folder/"Kupe.blend"))
bpy.ops.render.render(write_still=True)
