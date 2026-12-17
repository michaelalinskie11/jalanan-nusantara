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

        Color fogAsli; bool fogAsliAktif; float densitasAsli, intensitasAsli = 1f;

        public bool Hujan => hujan;

        void Start()
        {
            fogAsli = RenderSettings.fogColor;
            fogAsliAktif = RenderSettings.fog;
            densitasAsli = RenderSettings.fogDensity;
            if (matahari == null) matahari = FindFirstObjectByType<Light>();
            if (matahari != null) intensitasAsli = matahari.intensity;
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
            foreach (var v in FindObjectsByType<VehicleController>(FindObjectsSortMode.None))
                v.SetGrip(hujan ? gripHujan : 1f);
            foreach (var d in FindObjectsByType<EvolvedDriver>(FindObjectsSortMode.None))
                d.SetHujan(hujan);
            RenderSettings.fog = hujan || fogAsliAktif;
            RenderSettings.fogColor = hujan ? new Color(0.55f, 0.58f, 0.62f) : fogAsli;
            RenderSettings.fogDensity = hujan ? 0.012f : densitasAsli;
            if (matahari != null) matahari.intensity = hujan ? intensitasAsli * 0.45f : intensitasAsli;
            Debug.Log($"[Jalanan Nusantara] Cuaca: {(hujan ? $"HUJAN (grip x{gripHujan:0.00})" : "cerah")}");
        }

        void OnGUI()
        {
            if (hujan)
                GUI.Label(new Rect(Screen.width - 210, 10, 200, 24), $"HUJAN: grip x{gripHujan:0.00}  (C)");
        }
    }
}
