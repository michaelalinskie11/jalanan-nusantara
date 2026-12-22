namespace JalananNusantara
{
    // Tujuh bit per digit, mulai dari satuan. Urutan ruas sama dengan kabin WebGL.
    public static class AngkaLaju
    {
        static readonly int[] Digit = { 63, 6, 91, 79, 102, 109, 125, 7, 127, 111 };

        public static int Masker(float kmh)
        {
            if (float.IsNaN(kmh) || float.IsInfinity(kmh)) return 0;
            int v = kmh <= 0 ? 0 : kmh >= 999 ? 999 : (int)(kmh + .5f);
            int hasil = Digit[v % 10];
            if (v >= 10) hasil |= Digit[v / 10 % 10] << 7;
            if (v >= 100) hasil |= Digit[v / 100] << 14;
            return hasil;
        }
    }
}
