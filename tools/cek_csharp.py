"""Kompilasi statis skrip tanpa menjalankan Editor atau membuat proyek Unity."""
import argparse
import os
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
                        ROOT / "Scripts/AI/JadwalKeputusan.cs", ROOT / "Scripts/AngkaLaju.cs",
                        Path(__file__).resolve().parent / "unity/PilihanScene.cs",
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
                berkas.append(Path(__file__).parent.resolve() / "unity/PilihanScene.cs")
            opsi = ["-nologo", "-target:library", "-langversion:9", "-nostdlib",
                    "-define:" + simbol, "-out:" + bagian + ".dll"]
            opsi.extend(f'-reference:"{p}"' for p in sorted(pustaka))
            opsi.extend(f'"{p}"' for p in berkas)
            (folder / "cek.rsp").write_text(chr(10).join(opsi), encoding="utf8")
            subprocess.run([sdk / "dotnet.exe", csc, "@cek.rsp"], cwd=folder, check=True)
            print(bagian, len(berkas), "berkas OK")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    hub = Path(os.environ.get("ProgramFiles", "C:/Program Files")) / "Unity/Hub/Editor/6000.7.1f1/Editor/Data"
    parser.add_argument("data", nargs="?", type=Path, default=hub,
                        help="Folder Editor/Data Unity 6000.7 (bawaan Unity Hub 6000.7.1f1)")
    parser.add_argument("--input-baru", action="store_true", help="Pakai Input System dari template URP")
    args = parser.parse_args()
    if not (args.data / "DotNetSdk/dotnet.exe").is_file():
        parser.error(f"SDK Unity tidak ditemukan di {args.data}. Berikan lokasi Editor/Data sebagai argumen.")
    periksa(args.data.resolve(), args.input_baru)
