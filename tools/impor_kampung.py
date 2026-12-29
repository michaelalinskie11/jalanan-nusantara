"""Ubah tiga GLB LOD2 Asia 3D Assets menjadi mesh dan tekstur lokal untuk WebGL."""
import base64
import hashlib
import json
from pathlib import Path
import struct
import sys

REVISI = "30a47588d8434daa98118cc734a7a781822208d5"
SUMBER = "https://github.com/PandhuWibowo/asia-3d-assets"
ASET = {
    "kampung_house": "922b352266b0a68508af719547003b1de57692268d20ffe260fe39811c75248b",
    "banana_plant": "8d8f56d2d0665c77d9f387efb9fc4c6862cb35b85363def452852475ee5e74af",
    "becak": "92af62e06f39dbae3287e608c7bfbbc2f1aa6c380323ae849a7aeb3dd1f74f92",
}


def kode(b):
    return base64.b64encode(b).decode("ascii")


def impor(folder):
    tekstur, model = [], {}
    for nama, sha in ASET.items():
        data = (folder / (nama+"_lod2.glb")).read_bytes()
        if hashlib.sha256(data).hexdigest() != sha:
            raise ValueError(f"Versi {nama} berbeda")
        batas = 20 + struct.unpack_from("<I", data, 12)[0]
        gltf = json.loads(data[20:batas])
        biner = memoryview(data)[batas+8:]

        def bagian(i):
            v = gltf["bufferViews"][i]
            awal = v.get("byteOffset", 0)
            return biner[awal:awal+v["byteLength"]]

        def baca(i):
            a = gltf["accessors"][i]
            fmt = "<" + {"SCALAR": "1", "VEC2": "2", "VEC3": "3"}[a["type"]]
            fmt += {5126: "f", 5123: "H", 5125: "I"}[a["componentType"]]
            buf = bagian(a["bufferView"])
            langkah = gltf["bufferViews"][a["bufferView"]].get("byteStride", struct.calcsize(fmt))
            return [struct.unpack_from(fmt, buf, a.get("byteOffset", 0)+j*langkah) for j in range(a["count"])]

        model[nama] = []
        for node in gltf["nodes"]:
            if "mesh" not in node:
                continue
            geser = node.get("translation", [0, 0, 0])
            for prim in gltf["meshes"][node["mesh"]]["primitives"]:
                mat = gltf["materials"][prim["material"]]
                pbr = mat["pbrMetallicRoughness"]
                warna = [round(v**(1/2.2), 4) for v in pbr.get("baseColorFactor", [1]*4)[:3]]
                slot = -1
                if "baseColorTexture" in pbr:
                    gambar = gltf["textures"][pbr["baseColorTexture"]["index"]]["source"]
                    info = gltf["images"][gambar]
                    uri = "data:"+info["mimeType"]+";base64,"+kode(bagian(info["bufferView"]))
                    if uri not in tekstur:
                        tekstur.append(uri)
                    slot = tekstur.index(uri)
                attr = prim["attributes"]
                posisi = baca(attr["POSITION"])
                uv = baca(attr["TEXCOORD_0"]) if slot >= 0 else [(0, 0)]*len(posisi)
                titik = bytearray()
                for xyz, normal, (u, v) in zip(posisi, baca(attr["NORMAL"]), uv):
                    mm = [round(1000*(a+b)) for a, b in zip(xyz, geser)]
                    titik.extend(struct.pack("<5h3bx", *mm, round(u*1024), round(v*1024),
                                             *(round(n*127) for n in normal)))
                indeks = b"".join(struct.pack("<H", i) for i, in baca(prim["indices"]))
                model[nama].append([mat["name"], warna, slot, kode(titik), kode(indeks)])
    return {"tekstur": tekstur, "model": model}


if __name__ == "__main__":
    paket = impor(Path(sys.argv[1]))
    kredit = f"// Asia 3D Assets by Pandhu Wibowo, CC BY 4.0, {SUMBER}/tree/{REVISI}\n"
    kredit += "// Adaptasi LOD2, kuantisasi dan warna lokal. https://creativecommons.org/licenses/by/4.0/\n"
    Path(__file__).resolve().parents[1].joinpath("docs/aset-kampung.js").write_text(
        kredit+"globalThis.ASET_KAMPUNG="+json.dumps(paket, separators=(",", ":"))+";\n", encoding="utf8")
