"""Kompilasi statis skrip tanpa menjalankan Editor atau membuat proyek Unity."""
import argparse
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1] / "Assets" / "_JalananNusantara"


def periksa(data, input_baru=False):
    sdk = data / "DotNetSdk"
    csc = next(sdk.glob("sdk/*/Roslyn/bincore/csc.dll"))
    modul = data / "Managed/UnityEngine"
    pustaka = list((data / "NetStandard/ref/2.1.0").glob("*.dll"))
    pustaka.extend((data / "NetStandard/compat/2.1.0").rglob("*.dll"))
    pustaka.extend(modul.glob("UnityEngine*.dll"))
    if input_baru:
        template = data / "Resources/PackageManager/ProjectTemplates/libcache"
        pustaka.append(next(template.glob("com.unity.template.urp-blank-*/ScriptAssemblies/Unity.InputSystem.dll")))
    with tempfile.TemporaryDirectory(prefix="jn-csharp-") as tmp:
        folder = Path(tmp)
        subprocess.run([sdk / "dotnet.exe", csc, "-nologo", "-nostdlib", "-target:exe",
                        "-out:Jadwal.dll", "-reference:" + str(data / "NetStandard/ref/2.1.0/netstandard.dll"),
                        ROOT / "Scripts/AI/JadwalKeputusan.cs",
                        Path(__file__).resolve().parent / "unity/CekJadwal.cs"], cwd=folder, check=True)
        for bagian in ("Scripts", "Editor"):
            kontrol = "ENABLE_INPUT_SYSTEM" if input_baru else "ENABLE_LEGACY_INPUT_MANAGER"
            simbol = kontrol + ",UNITY_6000_0_OR_NEWER,UNITY_6000_7_OR_NEWER"
            if bagian == "Editor":
                simbol += ",UNITY_EDITOR"
                pustaka.append(folder / "Scripts.dll")
                pustaka.extend(modul.glob("UnityEditor*.dll"))
            berkas = sorted((ROOT / bagian).rglob("*.cs"))
            if bagian == "Editor":
                berkas.append(Path(__file__).parent.resolve() / "unity/UjiTahap1.cs")
            opsi = ["-nologo", "-target:library", "-langversion:9", "-nostdlib",
                    "-define:" + simbol, "-out:" + bagian + ".dll"]
            opsi.extend(f'-reference:"{p}"' for p in sorted(pustaka))
            opsi.extend(f'"{p}"' for p in berkas)
            (folder / "cek.rsp").write_text(chr(10).join(opsi), encoding="utf8")
            subprocess.run([sdk / "dotnet.exe", csc, "@cek.rsp"], cwd=folder, check=True)
            print(bagian, len(berkas), "berkas OK")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("data", type=Path, help="Folder Editor/Data instalasi Unity 6000.7")
    parser.add_argument("--input-baru", action="store_true", help="Pakai Input System dari template URP")
    args = parser.parse_args()
    periksa(args.data.resolve(), args.input_baru)
