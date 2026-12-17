using System;
using System.Collections.Generic;
using System.IO;
using UnityEngine;

namespace JalananNusantara
{
    /// <summary>Satu "frame" rekaman: posisi mobil + apa yang dilakukan pengemudi saat itu.</summary>
    [Serializable]
    public class GhostFrame
    {
        public float t;            // detik sejak lap dimulai
        public Vector3 pos;
        public Quaternion rot;
        public float speedKmh;
        public float throttle;     // input pengemudi -> berguna untuk imitation learning (Tahap 2)
        public float steer;
        public bool handbrake;
    }

    /// <summary>
    /// Rekaman satu lap penuh. Disimpan sebagai JSON:
    ///  - terbaik_&lt;trackId&gt;.json  -> dipakai ghost car
    ///  - riwayat/lap_*.json        -> semua lap, calon DATASET untuk AI belajar meniru gaya menyetirmu
    /// Lokasi: Application.persistentDataPath/Rekaman
    /// (Windows: C:\Users\NAMA\AppData\LocalLow\DefaultCompany\JalananNusantara\Rekaman)
    /// </summary>
    [Serializable]
    public class LapRecording
    {
        public string trackId;
        public float lapTime;
        public string recordedAt;
        public List<float> splits = new List<float>();
        public List<GhostFrame> frames = new List<GhostFrame>();

        public static string Folder => Path.Combine(Application.persistentDataPath, "Rekaman");
        static string BestPath(string trackId) => Path.Combine(Folder, $"terbaik_{trackId}.json");

        public void SaveBest() => Write(BestPath(trackId));

        public void SaveToHistory()
        {
            string name = $"lap_{trackId}_{DateTime.Now:yyyyMMdd_HHmmss}_{lapTime:0.000}s.json";
            Write(Path.Combine(Folder, "riwayat", name));
        }

        void Write(string path)
        {
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(path));
                File.WriteAllText(path, JsonUtility.ToJson(this));
            }
            catch (Exception e)
            {
                Debug.LogWarning($"[Jalanan Nusantara] Gagal menyimpan rekaman: {e.Message}");
            }
        }

        public static LapRecording LoadBest(string trackId)
        {
            string path = BestPath(trackId);
            if (!File.Exists(path)) return null;
            try { return JsonUtility.FromJson<LapRecording>(File.ReadAllText(path)); }
            catch (Exception e)
            {
                Debug.LogWarning($"[Jalanan Nusantara] Rekaman rusak, diabaikan: {e.Message}");
                return null;
            }
        }
    }
}
