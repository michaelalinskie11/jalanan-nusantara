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
    gambar = doc["images"][doc["textures"][0]["source"]]
    view = doc["bufferViews"][gambar["bufferView"]]
    start = view["byteOffset"]
    assert gambar["mimeType"] == "image/png" and data[start:start+8] == b"\x89PNG\r\n\x1a\n"
    assert struct.unpack_from(">II",data,start+16) == (512,256)
    decal = next(p for p in bodi["primitives"] if "TEXCOORD_0" in p["attributes"])
    uv = doc["accessors"][decal["attributes"]["TEXCOORD_0"]]
    assert uv["type"]=="VEC2" and uv["count"]==18
    assert 0 < uv["min"][1] < .5 < uv["max"][1] < 1
    def baca(nama, fmt):
        a = doc["accessors"][decal["attributes"][nama]]
        v = doc["bufferViews"][a["bufferView"]]
        return list(struct.iter_unpack(fmt, data[v["byteOffset"]:v["byteOffset"]+v["byteLength"]]))

    titik, koordinat = baca("POSITION","<3f"), baca("TEXCOORD_0","<2f")
    for i in range(0,18,6):
        # Kamera menghadap -X dari depan dan +X dari belakang.
        x, y, z = titik[i]
        for j in range(i+1,i+6):
            du, dv = (a-b for a,b in zip(koordinat[j],koordinat[i]))
            if du:
                assert (titik[j][2]-z)*du*x < 0, "Tulisan terbalik kiri-kanan"
            if dv:
                assert (titik[j][1]-y)*dv < 0, "Tulisan terbalik atas-bawah"
    cat = next(p for p in bodi["primitives"] if ext in p.get("extensions",{}))
    opsi = cat["extensions"][ext]["mappings"]
    assert [m["variants"] for m in opsi] == [[0],[1],[2]]
    assert len({m["material"] for m in opsi}) == 3
    pernis = set()
    for m in opsi:
        bahan = doc["materials"][m["material"]]
        assert bahan["extensions"]["KHR_materials_clearcoat"]["clearcoatFactor"] > 0
        pernis.add(bahan["extensions"]["KHR_materials_clearcoat"]["clearcoatRoughnessFactor"])
    assert len(pernis) == 3 and 0 < min(pernis) < max(pernis) < 1
    assert "Bodi" in nodes and "Lis" in nodes
    kanan, kiri = nodes["Jok Pengemudi"], nodes["Jok Penumpang"]
    assert kanan["mesh"] == kiri["mesh"]
    assert nodes["Setir"]["translation"][2] == kanan["translation"][2] > 0 > kiri["translation"][2]
    assert nodes["Dasbor"]["scale"] == [1,1,-1]
    kaca = next(m for m in doc["materials"] if m["name"] == "Kaca asap")
    lis = doc["meshes"][nodes["Lis"]["mesh"]]
    lensa = next(p for p in lis["primitives"]
                 if doc["materials"][p["material"]]["name"] == "Lensa proyektor")
    assert doc["materials"][lensa["material"]]["alphaMode"] == "BLEND"
    posisi = doc["accessors"][lensa["attributes"]["POSITION"]]
    assert posisi["max"][0] > 2.169 and posisi["min"][2] < -.61 and posisi["max"][2] > .61
    assert kaca["alphaMode"] == "BLEND" and 0 < kaca["pbrMetallicRoughness"]["baseColorFactor"][3] < 1
    for ujung in ("Depan","Belakang"):
        for sisi in ("Kiri","Kanan"):
            nama = ujung+" "+sisi
            poros = nodes["Poros "+nama]
            assert poros["translation"][0] == (1.4285 if ujung=="Depan" else -1.4285)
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
