"""Uji struktur aset kupe dan hierarki roda tanpa Blender."""
import json
import math
from pathlib import Path
import struct
import sys


def periksa(path):
    raw = path.read_bytes()
    magic, versi, ukuran, n, jenis = struct.unpack_from("<4sIII4s", raw)
    assert (magic, versi, ukuran, jenis) == (b"glTF", 2, len(raw), b"JSON")
    doc = json.loads(raw[20:20+n])
    panjang, tag = struct.unpack_from("<I4s", raw, 20+n)
    data = memoryview(raw)[28+n:]
    assert tag == b"BIN\0" and panjang == len(data) == doc["buffers"][0]["byteLength"]
    assert "uri" not in doc["buffers"][0]
    nodes = {node["name"]: node for node in doc["nodes"]}
    ext = "KHR_materials_variants"
    assert [v["name"] for v in doc["extensions"][ext]["variants"]] == ["jingga","lasem","giok"]
    bodi = doc["meshes"][nodes["Bodi"]["mesh"]]
    cat = next(p for p in bodi["primitives"] if ext in p.get("extensions",{}))
    opsi = cat["extensions"][ext]["mappings"]
    assert [m["variants"] for m in opsi] == [[0],[1],[2]]
    assert len({m["material"] for m in opsi}) == 3
    for m in opsi:
        bahan = doc["materials"][m["material"]]
        assert bahan["extensions"]["KHR_materials_clearcoat"]["clearcoatFactor"] > 0
    assert "Bodi" in nodes and "Lis" in nodes
    for ujung in ("Depan","Belakang"):
        for sisi in ("Kiri","Kanan"):
            nama = ujung+" "+sisi
            poros = nodes["Poros "+nama]
            assert poros["translation"][0] == (1.35 if ujung=="Depan" else -1.35)
            anak = {doc["nodes"][i]["name"] for i in poros["children"]}
            assert "Roda "+nama in anak and "Kaliper "+nama in anak
            roda = nodes["Roda "+nama]
            assert any(doc["nodes"][i]["name"]=="Tapak "+nama for i in roda["children"])
    for mesh in doc["meshes"]:
        for p in mesh["primitives"]:
            a = p["attributes"]
            pos, normal = (doc["accessors"][a[k]] for k in ("POSITION","NORMAL"))
            assert pos["count"] == normal["count"] and pos["count"]%3 == 0
            v = doc["bufferViews"][normal["bufferView"]]
            start = v["byteOffset"]
            buf = data[start:start+v["byteLength"]]
            assert len(buf) == normal["count"]*12
            assert all(abs(math.hypot(*n)-1)<1e-5 for n in struct.iter_unpack("<3f",buf))
    print(path, len(nodes), "objek,", len(doc["materials"]), "material")


if __name__ == "__main__":
    periksa(Path(sys.argv[1]))
