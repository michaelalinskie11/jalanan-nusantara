using System;
using JalananNusantara;

static class CekJadwal
{
    static void Uji(float dt, float interval, int jumlah, int harapan)
    {
        JadwalKeputusan jadwal = new JadwalKeputusan();
        int hasil = 0;
        for (int i = 0; i < jumlah; i++)
        {
            bool aksi = jadwal.Langkah(dt, interval);
            if (i == 0 && !aksi) throw new Exception("Start terlambat");
            if (aksi) hasil++;
            if (interval == .1f && dt == .02f && aksi != (i % 5 == 0))
                throw new Exception("Jadwal meleset pada langkah " + i);
        }
        if (hasil != harapan) throw new Exception($"Harapan {harapan}, aktual {hasil}");
        Console.WriteLine($"{jumlah} langkah, {hasil} keputusan OK");
    }

    static void UjiScene()
    {
        string folder = PilihanScene.Folder + "/";
        string kota = folder + "Tahap1_Kota.unity", baru = folder + "Tahap1_Kota 2.unity";
        string sirkuit = folder + "Tahap1_Sirkuit.unity";
        var arsip = new[] { baru, sirkuit, kota, folder + "Lama/Tahap1_Sirkuit.unity" };
        if (PilihanScene.Pilih("Sirkuit", null, arsip) != sirkuit ||
            PilihanScene.Pilih("Kota", "Tahap1_Kota 2.unity", arsip) != baru ||
            PilihanScene.Pilih("Kota", null, new[] { kota }) != kota)
            throw new Exception("Pemilihan scene salah");
        foreach (string salah in new[] { null, "", "../Tahap1_Kota.unity", "Tahap1_Sirkuit.unity", "Tahap1_Kota 3.unity" })
        {
            try { PilihanScene.Pilih("Kota", salah, arsip); }
            catch (ArgumentException) { continue; }
            throw new Exception("Pilihan scene ambigu atau salah diterima");
        }
        try { PilihanScene.Pilih("Kota", null, new[] { sirkuit }); }
        catch (InvalidOperationException) { Console.WriteLine("Pemilihan scene OK"); return; }
        throw new Exception("Scene kosong diterima");
    }

    static void Main()
    {
        UjiScene();
        // Baca lagi susunan ruas dari kanan, termasuk nol di tengah dan ratusan.
        int[] angka = { 63, 6, 91, 79, 102, 109, 125, 7, 127, 111 };
        for (int v = 0; v < 1000; v++)
        {
            int kode = AngkaLaju.Masker(v + .49f);
            int nilai = 0, faktor = 1;
            while (kode != 0)
            {
                int digit = Array.IndexOf(angka, kode & 127);
                if (digit < 0) throw new Exception("Ruas tidak dikenal");
                nilai += digit * faktor;
                faktor *= 10;
                kode >>= 7;
            }
            if (nilai != v || faktor != (v < 10 ? 10 : v < 100 ? 100 : 1000))
                throw new Exception("Digit laju salah pada " + v);
        }
        if (AngkaLaju.Masker(39.5f) != (102 << 7 | 63) || AngkaLaju.Masker(-1) != 63 ||
            AngkaLaju.Masker(1000) != AngkaLaju.Masker(999) || AngkaLaju.Masker(float.NaN) != 0 ||
            AngkaLaju.Masker(float.PositiveInfinity) != 0) throw new Exception("Batas laju salah");
        Console.WriteLine("Speedometer 0 sampai 999 OK");
        Uji(.02f, .1f, 3000, 600);
        Uji(.02f, .1f, 180000, 36000);
        Uji(.02f, .075f, 3000, 800);
        Uji(.02f, .01f, 3000, 3000);
        Uji(.01f, .1f, 6000, 600);
    }
}
