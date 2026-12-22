using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;

// Khusus proyek uji. Jangan pernah memilih berdasarkan waktu modifikasi.
public static class PilihanScene
{
    public const string Folder = "Assets/_JalananNusantara/Scenes";

    public static string Pilih(string jenis, string nama, IEnumerable<string> aset)
    {
        if (jenis != "Kota" && jenis != "Sirkuit")
            throw new ArgumentException("Scene tidak dikenal");
        var pola = new Regex(@"\A" + Folder + "/Tahap1_" + jenis + @"(?: [0-9]+)?\.unity\z");
        string[] cocok = aset.Where(path => pola.IsMatch(path)).OrderBy(path => path, StringComparer.Ordinal).ToArray();
        if (cocok.Length == 0) throw new InvalidOperationException("Buat scene " + jenis + " terlebih dahulu.");
        if (nama == null && cocok.Length == 1) return cocok[0];
        if (nama != null && cocok.Contains(Folder + "/" + nama)) return Folder + "/" + nama;
        string daftar = string.Join(", ", cocok.Select(path => path.Substring(Folder.Length + 1)));
        throw new ArgumentException("Tentukan satu -jnSceneFile dari daftar ini: " + daftar);
    }
}
