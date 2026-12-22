using UnityEngine;
using UnityEngine.Rendering;

namespace JalananNusantara.EditorTools
{
    public static partial class Tahap1SceneBuilder
    {
        static void KabinKota(Transform mobil)
        {
            // Pertahankan collider kabin asli. Hanya renderer yang berganti bahan.
            var kaca = mobil.Find("Kabin").GetComponent<Renderer>();
            var bahan = GetTransparentMaterial("Kota_KacaMobil", new Color(.22f,.35f,.44f,.27f));
            bahan.SetFloat(bahan.HasProperty("_Smoothness") ? "_Smoothness" : "_Glossiness", .91f);
            kaca.sharedMaterial = bahan;
            kaca.shadowCastingMode = ShadowCastingMode.Off;
            kaca.reflectionProbeUsage = ReflectionProbeUsage.BlendProbesAndSkybox;

            var arang = new Color(.085f,.098f,.125f);
            var kain = new Color(.22f,.25f,.28f);
            var aksen = new Color(.98f,.43f,.12f);
            Hias(mobil,"Atap",new Vector3(0,1.41f,-.3f),new Vector3(1.66f,.06f,2.24f),"Arang",arang);
            foreach (int s in new[]{-1,1})
            {
                foreach (float z in new[]{-1.37f,-.43f,.77f})
                    Hias(mobil,"Pilar",new Vector3(.78f*s,1.15f,z),new Vector3(.065f,.52f,.075f),"Arang",arang);
                Hias(mobil,"Sandaran",new Vector3(.39f*s,1.04f,-.48f),new Vector3(.54f,.34f,.13f),"Kain",kain);
                Hias(mobil,"Sandaran kepala",new Vector3(.39f*s,1.25f,-.5f),new Vector3(.28f,.16f,.12f),"Kain",kain);
            }
            Hias(mobil,"Dasbor",new Vector3(0,.95f,.6f),new Vector3(1.58f,.14f,.39f),"Arang",arang);
            Hias(mobil,"Lis",new Vector3(0,.985f,.4f),new Vector3(1.47f,.009f,.012f),"Aksen",aksen);
            var setir = new GameObject("Setir kanan").transform;
            setir.SetParent(mobil,false);
            setir.localPosition = new Vector3(.39f,1.025f,.26f);
            Hias(setir,"Palang",Vector3.zero,new Vector3(.29f,.032f,.035f),"Arang",arang);
            Hias(setir,"Klakson",Vector3.zero,new Vector3(.108f,.076f,.052f),"Kain",kain);
            for (int i=0;i<24;i++)
            {
                float a = i*15f;
                var rotasi = Quaternion.Euler(0,0,a);
                var ruas = Hias(setir,"Lingkar",rotasi*Vector3.up*.145f,new Vector3(.043f,.021f,.025f),
                    i==0 ? "Aksen" : "Arang",i==0 ? aksen : arang);
                ruas.transform.localRotation = rotasi;
            }
            var kamera = Object.FindAnyObjectByType<CameraFollow>();
            kamera.setir = setir;
            kamera.kendaraan = mobil.GetComponent<VehicleController>();
            PasangSpeedometer(mobil, kamera, arang);
        }

        static void PasangSpeedometer(Transform mobil, CameraFollow kamera, Color arang)
        {
            // Pusat panel di belakang setir, di atas palang horizontal.
            var panel = new GameObject("Speedometer").transform;
            panel.SetParent(mobil, false);
            panel.localPosition = new Vector3(.39f,1.076f,.456f);
            Hias(panel,"Rumah instrumen",Vector3.zero,new Vector3(.212f,.12f,.102f),"Arang",arang);
            Hias(panel,"Layar",new Vector3(0,0,-.052f),new Vector3(.186f,.087f,.005f),
                "Layar",new Color(.01f,.018f,.025f));
            var warna = new Color(.23f,.89f,.77f);
            var bahan = GetMaterial("Kota_AngkaLaju",warna);
            bahan.EnableKeyword("_EMISSION");
            bahan.SetColor("_EmissionColor",warna * 1.35f);
            kamera.segmenLaju = new Renderer[21];
            // Atas, kanan atas, kanan bawah, bawah, kiri bawah, kiri atas, tengah.
            int[] x = { 0, 1, 1, 0, -1, -1, 0 };
            int[] y = { 2, 1, -1, -2, -1, 1, 0 };
            for (int i = 0; i < 21; i++)
            {
                int j = i % 7;
                var posisi = new Vector3((1-i/7)*.052f + x[j]*.016f, y[j]*.016f, -.057f);
                var ukuran = x[j] == 0 ? new Vector3(.029f,.006f,.003f) : new Vector3(.006f,.026f,.003f);
                var ruas = Hias(panel,"Ruas " + i,posisi,ukuran,"AngkaLaju",warna).GetComponent<Renderer>();
                ruas.shadowCastingMode = ShadowCastingMode.Off;
                ruas.receiveShadows = false;
                ruas.enabled = (AngkaLaju.Masker(0) & (1 << i)) != 0;
                kamera.segmenLaju[i] = ruas;
            }
        }
    }
}
