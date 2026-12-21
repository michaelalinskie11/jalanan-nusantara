namespace JalananNusantara
{
    // Dipanggil sekali per FixedUpdate. Langkah pertama langsung menghasilkan aksi.
    internal struct JadwalKeputusan
    {
        double sisa;

        public bool Langkah(float dt, float interval)
        {
            if (dt <= 0f) return false;
            if (interval <= dt)
            {
                sisa = 0;
                return true;
            }

            // Hilangkan selisih representasi float jika periodenya kelipatan langkah fisika.
            double periode = (double)interval / dt;
            double bulat = System.Math.Round(periode);
            if (System.Math.Abs(periode - bulat) < 1e-6) periode = bulat;

            bool putuskan = sisa <= dt * 1e-6;
            if (putuskan) sisa += periode * dt;
            sisa -= dt;
            return putuskan;
        }
    }
}
