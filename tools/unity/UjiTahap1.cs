// Salin ke Assets/Editor pada proyek uji, jangan sertakan dalam game.
using UnityEngine;
using UnityEditor;
using UnityEditor.SceneManagement;
using JalananNusantara;
using JalananNusantara.EditorTools;
using System;
using System.Linq;

public static class UjiTahap1
{
    static string Arg(string key, string fallback = "")
    {
        var args = Environment.GetCommandLineArgs();
        int i = Array.IndexOf(args, key);
        return i < 0 || i + 1 == args.Length ? fallback : args[i + 1];
    }

    static string Scene => "Assets/_JalananNusantara/Scenes/Tahap1_" + Arg("-jnScene", "Kota") + ".unity";

    public static void Mulai()
    {
        string cuacaUji = Arg("-jnWeather", "dry");
        Cek(cuacaUji == "dry" || cuacaUji == "wet" || cuacaUji == "storm", "Cuaca uji tidak dikenal");
        Cek(int.TryParse(Arg("-jnSeconds", "70"), out int durasi) &&
            durasi >= (cuacaUji == "storm" ? 6 : 3), "Durasi terlalu pendek untuk memeriksa gerakan atau hujan");
        EditorSceneManager.OpenScene(Scene);
        SessionState.SetBool("JN.Uji", true);
        EditorApplication.EnterPlaymode();
    }

    [InitializeOnLoadMethod]
    static void Daftar()
    {
        if (Application.isBatchMode && SessionState.GetBool("JN.Uji", false))
            EditorApplication.playModeStateChanged += mode => {
                if (mode == PlayModeStateChange.EnteredPlayMode)
                    EditorApplication.update += Langkah;
            };
    }

    static int frame, detik;
    static double mulaiFisika;
    static Vector3[] awal;
    static PanelRival panel;
    static Cuaca cuaca;
    static VehicleController[] mobil;

    static void Cek(bool ok, string pesan)
    {
        if (!ok) throw new Exception(pesan);
    }

    static void Hujan(bool basah)
    {
        cuaca.hujan = basah;
        cuaca.Terapkan();
        Cek(mobil.All(v => Mathf.Approximately(v.GripMultiplier, basah ? cuaca.gripHujan : 1f)), "Grip");
    }

    static void Langkah()
    {
        try
        {
            frame++;
            if (frame == 3)
            {
                panel = UnityEngine.Object.FindAnyObjectByType<PanelRival>();
                cuaca = UnityEngine.Object.FindAnyObjectByType<Cuaca>();
                mobil = UnityEngine.Object.FindObjectsByType<VehicleController>();
                Cek(mobil.Length == 3 && Time.timeScale == 0 && panel != null && panel.enabled, "Panel start");
                Cek(panel.pilihanHijau != null && panel.pilihanHijau.Length == 4 &&
                    panel.pilihanKuning != null && panel.pilihanKuning.Length == 3, "Jumlah pilihan rival");
                awal = mobil.Select(v => v.transform.position).ToArray();
            }
            if (frame == 12)
            {
                Cek(mobil.Select((v,i) => v.transform.position == awal[i]).All(b => b), "Bergerak sebelum start");
                Cek(panel.hijau.Ready && panel.kuning.Ready && panel.kuning.UsesRacingLine, "Model");
                foreach (var f in panel.pilihanHijau) Cek(panel.hijau.PilihOtak(f, false), "Otak hijau");
                foreach (var f in panel.pilihanKuning) Cek(panel.kuning.PilihOtak(f, false), "Otak kuning");
                int id = int.Parse(Arg("-jnBrain", "0"));
                Cek(panel.hijau.PilihOtak(panel.pilihanHijau[id], false), "Pilihan");
                Cek(panel.kuning.PilihOtak(panel.pilihanKuning[0], false), "Pilihan");
                if (Arg("-jnScene", "Kota") == "Kota")
                {
                    var sun = cuaca.matahari;
                    Cek(sun != null && sun.shadows == LightShadows.Soft, "Matahari Kota");
                    Hujan(false);
                    float awalBayangan = sun.shadowStrength;
                    Color awalWarna = sun.color;
                    Hujan(true);
                    Cek(sun.shadowStrength < awalBayangan && sun.color.b > sun.color.r, "Cahaya hujan");
                    Hujan(false);
                    Cek(Mathf.Approximately(sun.shadowStrength, awalBayangan) && sun.color == awalWarna,
                        "Pemulihan cahaya Kota");
                }
                Hujan(true);
                Hujan(Arg("-jnWeather") == "wet");
                mulaiFisika = Time.fixedTimeAsDouble;
                panel.enabled = false;
                Cek(Time.timeScale > 0, "Mulai");
                Time.timeScale = 5;
                Debug.Log("[JN] Panel, model, grip dan start OK");
            }
            double waktu = Time.fixedTimeAsDouble - mulaiFisika;
            if (frame <= 12 || waktu < detik) return;
            if (detik == 5 && Arg("-jnWeather") == "storm") Hujan(true);
            foreach (var d in new[]{panel.hijau, panel.kuning})
            {
                var v = d.GetComponent<VehicleController>();
                var t = d.GetComponent<LapTracker>();
                var pos = d.transform.position;
                Debug.Log(FormattableString.Invariant($"[JN] {detik} {d.name} x={pos.x:F2} z={pos.z:F2} v={v.SpeedKmh:F2} cp={t.NextCheckpointIndex} lap={t.LastLapTime:F2} fisika={waktu:F6}"));
                if (detik == 3) Cek(v.SpeedKmh > 1, "Rival diam");
            }
            if (++detik > int.Parse(Arg("-jnSeconds", "70"))) Tutup(0);
        }
        catch (Exception e) { Debug.LogException(e); Tutup(1); }
    }

    static void Tutup(int kode)
    {
        SessionState.EraseBool("JN.Uji");
        EditorApplication.update -= Langkah;
        EditorApplication.Exit(kode);
    }
}
