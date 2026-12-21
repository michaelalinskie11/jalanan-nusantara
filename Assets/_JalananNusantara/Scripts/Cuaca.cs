using UnityEngine;
#if ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem;
#endif

namespace JalananNusantara
{
    /// <summary>
    /// Mode hujan: tekan C (Cuaca) untuk berganti cerah / hujan.
    /// Hujan = grip semua ban dikali gripHujan (aspal basah ~70% grip), kabut, langit lebih gelap.
    /// Pasangan Python: tools/evolusi/hujan.py menguji otak AI di grip yang sama SEBELUM dicoba di sini.
    /// </summary>
    public class Cuaca : MonoBehaviour
    {
        [Range(0.3f, 1f)] public float gripHujan = 0.7f;
        public bool hujan;
        public Light matahari;
        public Renderer[] jalanKota;
        Color warnaAsli;
        float bayanganAsli;

        Color fogAsli; bool fogAsliAktif; float densitasAsli, intensitasAsli = 1f;

        public bool Hujan => hujan;

        void Start()
        {
            fogAsli = RenderSettings.fogColor;
            fogAsliAktif = RenderSettings.fog;
            densitasAsli = RenderSettings.fogDensity;
            if (matahari == null) matahari = RenderSettings.sun;
            if (matahari == null)
            {
                foreach (var lampu in ObjekScene.Aktif<Light>())
                {
                    if (lampu.type != LightType.Directional) continue;
                    matahari = lampu;
                    break;
                }
            }
            if (matahari != null)
            {
                intensitasAsli = matahari.intensity;
                warnaAsli = matahari.color;
                bayanganAsli = matahari.shadowStrength;
            }
            Terapkan();
        }

        void Update()
        {
#if ENABLE_INPUT_SYSTEM
            bool tekan = Keyboard.current != null && Keyboard.current.cKey.wasPressedThisFrame;
#else
            bool tekan = Input.GetKeyDown(KeyCode.C);
#endif
            if (tekan)
            {
                hujan = !hujan;
                Terapkan();
            }
        }

        public void Terapkan()
        {
            foreach (var v in ObjekScene.Aktif<VehicleController>())
                v.SetGrip(hujan ? gripHujan : 1f);
            foreach (var d in ObjekScene.Aktif<EvolvedDriver>())
                d.SetHujan(hujan);
            if (jalanKota != null && jalanKota.Length > 0)
            {
                var nilai = new MaterialPropertyBlock();
                foreach (var jalan in jalanKota)
                {
                    if (jalan == null || jalan.sharedMaterial == null) continue;
                    bool urp = jalan.sharedMaterial.HasProperty("_BaseColor");
                    jalan.GetPropertyBlock(nilai);
                    // Selalu mulai dari material kering agar pergantian cuaca tidak menumpuk.
                    Color dasar = jalan.sharedMaterial.color;
                    nilai.SetColor(urp ? "_BaseColor" : "_Color",
                        hujan ? dasar * new Color(.23f/.36f,.245f/.36f,.27f/.36f) : dasar);
                    nilai.SetFloat(urp ? "_Smoothness" : "_Glossiness", hujan ? .76f : .16f);
                    jalan.SetPropertyBlock(nilai);
                }
            }
            RenderSettings.fog = hujan || fogAsliAktif;
            RenderSettings.fogColor = hujan ? new Color(0.55f, 0.58f, 0.62f) : fogAsli;
            RenderSettings.fogDensity = hujan ? 0.012f : densitasAsli;
            if (matahari != null) matahari.intensity = hujan ? intensitasAsli * 0.45f : intensitasAsli;
            if (matahari != null && jalanKota != null && jalanKota.Length > 0)
            {
                matahari.color = hujan ? new Color(.78f,.85f,1f) : warnaAsli;
                matahari.shadowStrength = hujan ? bayanganAsli * .32f : bayanganAsli;
            }
            Debug.Log($"[Jalanan Nusantara] Cuaca: {(hujan ? $"HUJAN (grip x{gripHujan:0.00})" : "cerah")}");
        }

        void OnGUI()
        {
            if (hujan)
                GUI.Label(new Rect(Screen.width - 210, 10, 200, 24), $"HUJAN: grip x{gripHujan:0.00}  (C)");
        }
    }
}
