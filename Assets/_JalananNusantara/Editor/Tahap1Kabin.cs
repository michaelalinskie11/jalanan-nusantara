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
        }
    }
}
