// Salin bersama PilihanScene.cs ke Assets/Editor pada proyek uji.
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

    public static void Mulai()
    {
        Cek(Application.isBatchMode, "Gunakan -batchmode");
        string scene = Arg("-jnScene", "Kota");
        Cek(scene == "Kota" || scene == "Sirkuit", "Scene tidak dikenal");
        Cek(int.TryParse(Arg("-jnBrain", "0"), out int otak) && otak >= 0 && otak < 4,
            "Indeks otak hijau harus 0 sampai 3");
        string cuacaUji = Arg("-jnWeather", "dry");
        Cek(cuacaUji == "dry" || cuacaUji == "wet" || cuacaUji == "storm", "Cuaca uji tidak dikenal");
        Cek(int.TryParse(Arg("-jnSeconds", "70"), out int durasi) &&
            durasi >= (cuacaUji == "storm" ? 6 : 3), "Durasi terlalu pendek untuk memeriksa gerakan atau hujan");
        string[] args = Environment.GetCommandLineArgs();
        int jumlah = args.Count(a => a == "-jnSceneFile");
        Cek(jumlah <= 1, "Gunakan -jnSceneFile sekali saja");
        string nama = jumlah == 0 ? null : Arg("-jnSceneFile");
        var aset = AssetDatabase.FindAssets("t:Scene", new[] { PilihanScene.Folder })
            .Select(id => AssetDatabase.GUIDToAssetPath(id));
        string path = PilihanScene.Pilih(scene, nama, aset);
        var dibuka = EditorSceneManager.OpenScene(path);
        Cek(dibuka.isLoaded && dibuka.path == path, "Gagal membuka " + path);
        Debug.Log("[JN] Scene uji " + path);
        SessionState.SetString("JN.Scene", path);
        SessionState.SetBool("JN.Uji", true);
        Daftar();
        EditorApplication.EnterPlaymode();
    }

    [InitializeOnLoadMethod]
    static void Daftar()
    {
        if (!Application.isBatchMode || !SessionState.GetBool("JN.Uji", false)) return;
        // Pasang sebelum Play dan setelah domain reload, tanpa handler ganda.
        EditorApplication.playModeStateChanged -= PerubahanMode;
        EditorApplication.playModeStateChanged += PerubahanMode;
    }

    static void PerubahanMode(PlayModeStateChange mode)
    {
        if (mode != PlayModeStateChange.EnteredPlayMode) return;
        frame = detik = 0;
        EditorApplication.update -= Langkah;
        EditorApplication.update += Langkah;
    }

    static int frame, detik;
    static double mulaiFisika;
    static System.IO.StreamWriter jejak;

    static void CatatKeputusan(VehicleController v, float setir, float pedal)
    {
        var rb = v.Body;
        var pos = rb.position;
        var arah = rb.rotation * Vector3.forward;
        float yaw = Mathf.Atan2(arah.z, arah.x);
        var kecepatan = v.Velocity;
        float laju = new Vector2(kecepatan.x, kecepatan.z).magnitude;
        double t = Time.fixedTimeAsDouble - mulaiFisika;
        jejak.WriteLine(FormattableString.Invariant($"{v.name},{t:F6},{pos.x:R},{pos.z:R},{yaw:R},{laju:R},{setir:R},{pedal:R},{v.GripMultiplier:R}"));
    }
    static Vector3[] awal;
    static PanelRival panel;
    static Cuaca cuaca;
    static void CekPelek(VehicleController pemain)
    {
        Cek(pemain.wheels.Length == 4, "Jumlah roda pemain");
        Mesh bersama = null;
        foreach (var roda in pemain.wheels)
        {
            var pelek = roda.visual.Find("Pelek");
            Cek(pelek != null && pelek.GetComponentInChildren<Collider>() == null, "Pelek visual");
            var mesh = pelek.GetComponent<MeshFilter>().sharedMesh;
            Cek(mesh != null && mesh.subMeshCount == 2 && mesh.vertexCount > 0, "Geometri pelek");
            if (bersama == null) bersama = mesh;
            Cek(bersama == mesh && pelek.GetComponent<MeshRenderer>().sharedMaterials.Length == 2,
                "Mesh bersama dan material pelek");
            float sisi = Mathf.Sign(roda.collider.transform.localPosition.x);
            Cek((pelek.localRotation * Vector3.forward).x * sisi > .99f &&
                pelek.localPosition.x * sisi > 0, "Pelek menghadap keluar");
            Cek(mesh.bounds.extents.x < roda.collider.radius &&
                mesh.bounds.extents.y < roda.collider.radius, "Pelek di dalam ban");
        }
    }

    static void CekSpeedometer(VehicleController pemain)
    {
        var kamera = UnityEngine.Object.FindAnyObjectByType<CameraFollow>();
        var panel = pemain.transform.Find("Speedometer");
        Cek(kamera != null && kamera.kendaraan == pemain && kamera.setir != null, "Kamera kabin");
        Cek(panel != null && panel.GetComponentInChildren<Collider>() == null, "Panel tanpa collider");
        Cek(panel.localPosition.z > kamera.setir.localPosition.z &&
            Mathf.Approximately(panel.localPosition.x, kamera.setir.localPosition.x), "Posisi panel kanan");
        var ruas = kamera.segmenLaju;
        Cek(ruas.Length == 21 && ruas.Distinct().Count() == 21 &&
            ruas.All(r => r != null && r.transform.parent == panel &&
                r.sharedMaterial.IsKeywordEnabled("_EMISSION")), "Ruas speedometer");
        try
        {
            foreach (float laju in new[] { 0f, 8f, 39.5f, 100f, 120f, 9f, 0f })
            {
                kamera.TampilkanLaju(laju);
                int hasil = 0;
                for (int i = 0; i < ruas.Length; i++)
                    if (ruas[i].enabled) hasil |= 1 << i;
                Cek(hasil == AngkaLaju.Masker(laju), "Perubahan angka speedometer");
            }
        }
        finally
        {
            kamera.TampilkanLaju(pemain.SpeedKmh);
        }
    }

    static void CekRem(VehicleController pemain)
    {
        var rem = pemain.GetComponent<LampuRem>();
        Cek(rem != null && rem.lensa.Length == 3, "Tiga lampu rem");
        Cek(rem.lensa.All(r => r != null && !r.enabled), "Lampu padam sebelum start");
        // Uji saat simulasi masih dijeda. Pulihkan torsi sebelum balapan.
        var roda = pemain.wheels.First(w => !w.steer).collider;
        float awalRem = roda.brakeTorque;
        try
        {
            roda.brakeTorque = 1f;
            rem.Sinkronkan();
            Cek(rem.lensa.All(r => r.enabled && r.sharedMaterial.IsKeywordEnabled("_EMISSION")),
                "Lampu menyala saat roda belakang direm");
        }
        finally
        {
            roda.brakeTorque = awalRem;
            rem.Sinkronkan();
        }
        Cek(rem.lensa.All(r => !r.enabled), "Lampu padam setelah rem dilepas");
    }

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
                string path = SessionState.GetString("JN.Scene", "");
                Cek(path.Length > 0 && UnityEngine.SceneManagement.SceneManager.GetActiveScene().path == path,
                    "Scene Play Mode berbeda dari pilihan " + path);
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
                    var pemain = mobil.Single(v => v.name == "Mobil_Pemain");
                    CekPelek(pemain);
                    CekSpeedometer(pemain);
                    CekRem(pemain);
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
                string tujuan = Arg("-jnTrace");
                if (tujuan.Length > 0)
                {
                    jejak = new System.IO.StreamWriter(new System.IO.FileStream(tujuan,
                        System.IO.FileMode.CreateNew, System.IO.FileAccess.Write));
                    jejak.WriteLine("rival,t,x,z,yaw,v,setir,pedal,grip");
                    panel.hijau.Keputusan += CatatKeputusan;
                    panel.kuning.Keputusan += CatatKeputusan;
                }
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
        if (jejak != null)
        {
            if (panel != null)
            {
                if (panel.hijau != null) panel.hijau.Keputusan -= CatatKeputusan;
                if (panel.kuning != null) panel.kuning.Keputusan -= CatatKeputusan;
            }
            jejak.Dispose();
            jejak = null;
        }
        SessionState.EraseBool("JN.Uji");
        SessionState.EraseString("JN.Scene");
        EditorApplication.playModeStateChanged -= PerubahanMode;
        EditorApplication.update -= Langkah;
        EditorApplication.Exit(kode);
    }
}
