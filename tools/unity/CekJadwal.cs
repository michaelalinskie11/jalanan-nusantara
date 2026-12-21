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

    static void Main()
    {
        Uji(.02f, .1f, 3000, 600);
        Uji(.02f, .1f, 180000, 36000);
        Uji(.02f, .075f, 3000, 800);
        Uji(.02f, .01f, 3000, 3000);
        Uji(.01f, .1f, 6000, 600);
    }
}
