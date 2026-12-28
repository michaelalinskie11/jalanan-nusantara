"""Konversi segitiga Garasi menjadi glTF biner dengan material PBR."""
import argparse
import base64
from collections import defaultdict
import json
import math
from pathlib import Path
import struct

# Kode URL sama dengan pilihan di Garasi. Faktor warna disimpan dalam RGB linear.
CAT = {
    # Nama, RGB, metalik, kekasaran cat, kekasaran pernis.
    "jingga": ("Jingga tembaga", [.92,.14,.02], .54, .31, .17),
    "lasem": ("Merah Lasem", [.50,.012,.023], .24, .25, .085),
    "giok": ("Hijau giok", [.008,.218,.151], .61, .28, .12),
}


def bahan(warna, varian="jingga"):
    rgb = [((warna >> s & 255)/255)**2.2 for s in (16, 8, 0)]
    nama, metal, kasar, lapis = f"JN {warna:06x}", .18, .39, 0
    pernis = .13
    if warna == 0xff762e:
        nama, rgb, metal, kasar, pernis = CAT[varian]
        lapis = 1
    elif warna == 0xa7d9ef:
        nama, metal, kasar, lapis, pernis = "Lensa proyektor", 0, .08, 1, .055
    elif warna == 0x16304a:
        nama, rgb, metal, kasar, lapis = "Kaca asap", [.045,.085,.116], .08, .12, .42
    elif warna in (0x202934, 0x574238, 0xc58050, 0x16212d, 0x17212f):
        metal, kasar = 0, .78
    elif warna in (0x15191e, 0x1c2026, 0x2c3036, 0x21252a, 0x191c21, 0x26292d):
        metal, kasar = 0, .69
    elif min(rgb) > .13 and max(rgb)-min(rgb) < .22:
        metal, kasar = .81, .24
    m = dict(name=nama, doubleSided=True, pbrMetallicRoughness=dict(
        baseColorFactor=rgb+[1], metallicFactor=metal, roughnessFactor=kasar))
    if warna in (0x16304a, 0xa7d9ef):
        m["alphaMode"] = "BLEND"
        m["pbrMetallicRoughness"]["baseColorFactor"][3] = .27 if warna == 0x16304a else .32
    if lapis:
        m["extensions"] = {"KHR_materials_clearcoat": dict(
            clearcoatFactor=lapis, clearcoatRoughnessFactor=pernis)}
    if warna in (0xff4731, 0xffffcf, 0xfffce9, 0xffe399):
        m["emissiveFactor"] = rgb
    return m


def satuan(v):
    panjang = math.hypot(*v)
    return tuple(x/panjang for x in v) if panjang else None


def normal(a, b, c):
    x, y, z = (p-q for p, q in zip(b, a))
    u, v, w = (p-q for p, q in zip(c, a))
    return satuan((y*w-z*v, z*u-x*w, x*v-y*u))


def bangun(data):
    doc = dict(asset={"version":"2.0","generator":"Jalanan Nusantara"},
               extensionsUsed=["KHR_materials_clearcoat"], scene=0,
               scenes=[dict(name="Kupe Cakrawala", nodes=[])], nodes=[],
               meshes=[], materials=[], bufferViews=[], accessors=[])
    isi, warna = bytearray(), {}

    def simpan(deret):
        awal = len(isi)
        ukuran = len(deret[0])
        for v in deret:
            isi.extend(struct.pack(f"<{ukuran}f", *v))
        i = len(doc["bufferViews"])
        doc["bufferViews"].append(dict(buffer=0,byteOffset=awal,byteLength=len(isi)-awal,target=34962))
        doc["accessors"].append(dict(bufferView=i,componentType=5126,count=len(deret),
                                     type=f"VEC{ukuran}",min=list(map(min,zip(*deret))),max=list(map(max,zip(*deret)))))
        return i

    def mesh(nama):
        bidang, sekitar = defaultdict(list), defaultdict(set)
        uv = []
        v = data[nama]
        for i in range(0,len(v),18):
            col = v[i+3]
            tri = [tuple(round(x,6) for x in v[j:j+3]) for j in (i,i+6,i+12)]
            n = normal(*tri)
            if n:
                if col == -1:
                    for j in (i,i+6,i+12):
                        baris, lokal = divmod(v[j+5]*16, 1)
                        # Arah horizontal papan WebGL berlawanan dengan tampak luar GLB.
                        uv.append((1-v[j+4], ({6:0,9:1}[baris]+lokal)/2))
                for p in tri:
                    bidang[col].append((p,n))
                    sekitar[col,p].add(n)
        prim = []
        for col, pasangan in bidang.items():
            if col not in warna:
                warna[col] = len(warna)
                if col == -1:
                    doc["materials"].append(dict(name="Pelat dan emblem",doubleSided=True,
                        pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),
                                                  metallicFactor=.12,roughnessFactor=.36)))
                else:
                    doc["materials"].append(bahan(int(col)))
            normals = []
            for p,n in pasangan:
                sama = [q for q in sorted(sekitar[col,p]) if sum(a*b for a,b in zip(q,n))>.82]
                normals.append(satuan(tuple(map(sum,zip(*sama)))))
            prim.append(dict(material=warna[col],attributes=dict(
                POSITION=simpan([p for p,_ in pasangan]),NORMAL=simpan(normals))))
            if col == -1:
                prim[-1]["attributes"]["TEXCOORD_0"] = simpan(uv)
        doc["meshes"].append(dict(name=nama,primitives=prim))
        return len(doc["meshes"])-1

    indeks = {nama:mesh(nama) for nama in data if nama != "atlas"}
    gambar = base64.b64decode(data["atlas"], validate=True)
    doc["images"] = [dict(bufferView=len(doc["bufferViews"]),mimeType="image/png")]
    doc["textures"] = [dict(source=0)]
    doc["bufferViews"].append(dict(buffer=0,byteOffset=len(isi),byteLength=len(gambar)))
    isi.extend(gambar)
    isi.extend(bytes(-len(isi)%4))
    ekstensi = "KHR_materials_variants"
    doc["extensionsUsed"].append(ekstensi)
    doc["extensions"] = {ekstensi: {"variants":[{"name":k} for k in CAT]}}
    asal = warna[0xff762e]
    pilihan = [dict(material=asal, variants=[0])]
    for i,kode in enumerate(list(CAT)[1:],1):
        m = bahan(0xff762e, kode)
        pilihan.append(dict(material=len(doc["materials"]),variants=[i]))
        doc["materials"].append(m)
    for bagian in doc["meshes"]:
        for p in bagian["primitives"]:
            if p["material"] == asal:
                p["extensions"] = {ekstensi: {"mappings":pilihan}}
                p["material"] = pilihan[2]["material"]

    def objek(nama, induk=None, **atribut):
        i = len(doc["nodes"])
        doc["nodes"].append(dict(name=nama,**atribut))
        if induk is None:
            doc["scenes"][0]["nodes"].append(i)
        else:
            doc["nodes"][induk].setdefault("children",[]).append(i)
        return i

    for nama in ("Bodi","Lis"):
        objek(nama,mesh=indeks[nama],translation=[0,.012,0])
    # Di glTF, melihat ke +X dengan +Y ke atas menempatkan +Z di kanan.
    # Cerminkan dasbor saja agar emblem pada setir tetap terbaca.
    objek("Dasbor",mesh=indeks["Dasbor"],translation=[0,.012,0],scale=[1,1,-1])
    objek("Setir",mesh=indeks["Setir"],translation=[.414,.67,.31],
          rotation=[0,0,-math.sin(.21),math.cos(.21)])
    for nama,z in (("Pengemudi",.31),("Penumpang",-.34)):
        objek("Jok "+nama,mesh=indeks["Jok"],translation=[-.245,.012,z])
    for x, ujung in ((1.4285,"Depan"),(-1.4285,"Belakang")):
        for z, sisi in ((-.795,"Kanan"),(.795,"Kiri")):
            label = ujung+" "+sisi
            poros = objek("Poros "+label,translation=[x,.34,z])
            roda = objek("Roda "+label,poros,mesh=indeks["Roda"])
            objek("Kaliper "+label,poros,mesh=indeks["Kaliper"])
            for nama in ("Tapak","Baut"):
                objek(nama+" "+label,roda if nama=="Tapak" else poros,
                      mesh=indeks[nama],scale=[1,1,1 if z<0 else -1])
    doc["buffers"] = [dict(byteLength=len(isi))]
    teks = json.dumps(doc,separators=(",",":"),allow_nan=False).encode()
    teks += b" "*(-len(teks)%4)
    return (struct.pack("<4sIII4s",b"glTF",2,28+len(teks)+len(isi),len(teks),b"JSON")+
            teks+struct.pack("<I4s",len(isi),b"BIN\0")+isi)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("asal", type=Path)
    parser.add_argument("tujuan", type=Path)
    args = parser.parse_args()
    hasil = bangun(json.loads(args.asal.read_text(encoding="utf8")))
    with args.tujuan.open("xb") as f:
        f.write(hasil)
    print(args.tujuan, len(hasil))
