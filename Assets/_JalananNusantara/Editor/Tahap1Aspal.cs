using UnityEditor;
using UnityEngine;

namespace JalananNusantara.EditorTools
{
    public static partial class Tahap1SceneBuilder
    {
        // Pola periodik. Seluruh ubin berbagi satu tekstur yang dibuat di Editor.
        static Texture2D TeksturJalan()
        {
            const int n = 512;
            const string path = MatFolder + "/Kota_Agregat.asset";
            var lama = AssetDatabase.LoadAssetAtPath<Texture2D>(path);
            if (lama != null) return lama;

            var tekstur = new Texture2D(n, n, TextureFormat.RGB24, true)
            {
                name = "Agregat aspal", wrapMode = TextureWrapMode.Repeat,
                filterMode = FilterMode.Trilinear, anisoLevel = 8
            };
            var piksel = new Color32[n * n];
            var acak = new System.Random(4219);
            for (int i = 0; i < piksel.Length; i++)
            {
                float u = (i % n) / (float)n;
                float v = (i / n) / (float)n;
                float a = 7f * u, b = 7f * v;
                float noda = Mathf.Lerp(
                    Mathf.Lerp(Mathf.PerlinNoise(a,b), Mathf.PerlinNoise(a-7,b), u),
                    Mathf.Lerp(Mathf.PerlinNoise(a,b-7), Mathf.PerlinNoise(a-7,b-7), u), v);
                int dasar = Mathf.RoundToInt(154f + noda * 48f) + acak.Next(-36,37);
                piksel[i] = new Color32((byte)dasar, (byte)(dasar+2), (byte)(dasar+6), 255);
            }
            tekstur.SetPixels32(piksel);
            tekstur.Apply(true, true);
            AssetDatabase.CreateAsset(tekstur, path);
            return tekstur;
        }

        static void AspalKota(Transform env)
        {
            var cuaca = Object.FindAnyObjectByType<Cuaca>();
            var tekstur = AssetDatabase.LoadAssetAtPath<Texture2D>(Root + "/Textures/asphalt_01.jpg");
            bool foto = tekstur != null;
            if (!foto) tekstur = TeksturJalan();
            string[] arah = { "Utara", "Selatan", "Timur", "Barat" };
            cuaca.jalanKota = new Renderer[arah.Length];
            for (int i = 0; i < arah.Length; i++)
            {
                var jalan = env.Find("Sirkuit/Jalan_" + arah[i]);
                var ukuran = jalan.localScale;
                // Dua sisi panjang sudah menutup keempat sudut. Hindari bidang bertumpuk.
                if (i >= 2) ukuran.z = TrackHalfZ * 2 - RoadWidth;
                jalan.localScale = ukuran;
                var mat = GetMaterial(i < 2 ? "Kota_AspalX" : "Kota_AspalZ",
                    foto ? new Color(.73f, .83f, .97f) : new Color(.36f, .36f, .36f));
                mat.mainTexture = tekstur;
                mat.mainTextureScale = new Vector2(ukuran.x / 6f, ukuran.z / 6f);
                var permukaan = jalan.GetComponent<Renderer>();
                permukaan.sharedMaterial = mat;
                cuaca.jalanKota[i] = permukaan;
                EditorUtility.SetDirty(mat);
            }
        }
    }
}
