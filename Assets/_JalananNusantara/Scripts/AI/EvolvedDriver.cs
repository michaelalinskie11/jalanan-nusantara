using System.Collections.Generic;
using UnityEngine;

namespace JalananNusantara
{
    /// <summary>
    /// Sopir AI yang memakai otak hasil EVOLUSI dari tools/evolusi/evolusi.py.
    ///
    /// Otaknya jaringan saraf kecil 10-8-2 (bobot dibaca dari otak_terbaik.json):
    ///   input : 7 sinar jarak ke tepi jalan, kecepatan, jarak ke polisi tidur, bias
    ///   output: setir, gas/rem
    /// Sensor & rumusnya dibuat SAMA PERSIS dengan simulasi Python, supaya otak
    /// yang lahir di Python bisa menyetir di Unity.
    ///
    /// MODE GARIS BALAP (opsional): kalau <see cref="racingLine"/> diisi, SETIR dipegang pure pursuit
    /// yang mengikuti garis balap (ghost hasil tools/garis_balap/hibrida.py), dan otak hanya memegang
    /// GAS/REM (pakai otak_gas_rem.json dari tools/evolusi/gas_rem.py). Di Python: 34,4 s vs 37,9 s.
    ///
    /// Catatan jujur: fisika Unity (WheelCollider) tidak identik dengan fisika Python,
    /// jadi perilakunya bisa berbeda. Kalau AI-nya kagok, itu justru bahan belajar
    /// "sim-to-real gap" - masalah nyata di robotika & mobil otonom.
    /// </summary>
    [RequireComponent(typeof(VehicleController))]
    public class EvolvedDriver : MonoBehaviour
    {
        [Tooltip("File otak_terbaik.json hasil evolusi.py")]
        public TextAsset brainJson;
        [Tooltip("Otak untuk jalan basah (otak_segala_cuaca.json dari hujan.py --latih). Dipakai saat Cuaca = hujan.")]
        public TextAsset brainJsonHujan;
        [Tooltip("Otak memutuskan tiap sekian detik (sama dengan DT simulasi Python).")]
        public float decisionInterval = 0.1f;
        public bool drawRays = true;

        [Header("Mode garis balap (opsional)")]
        [Tooltip("Ghost garis balap (format rekaman game), mis. garis_hibrida.json. Kosong = otak memegang setir.")]
        public TextAsset racingLine;
        [Tooltip("Jarak pandang pure pursuit minimal (m); sama dengan dagger.py")]
        public float minLookAhead = 6f;
        [Tooltip("Jarak pandang = detik x kecepatan (m/s); sama dengan dagger.py")]
        public float lookAheadSeconds = 0.55f;
        const float WheelBase = 2.7f;       // roda depan z=+1.35, belakang z=-1.35 (lihat scene builder)
        const float PythonMaxSteer = 30f;   // sudut setir maksimal di simulasi Python

        // Harus sama dengan evolusi.py
        static readonly float[] RayAngles = { -90f, -45f, -20f, 0f, 20f, 45f, 90f };
        const float RayLength = 40f;
        const float VMax = 120f / 3.6f;
        const float BumpScale = 60f;
        const int NIn = 10, NHid = 8, NOut = 2;

        [System.Serializable]
        class BrainFile
        {
            public float[] bobot;
            public float[] bobot_cuaca;     // opsional (otak adaptif, adaptif.py): sensor cuaca -> hidden
            public int generasi;
        }

        VehicleController vehicle;
        float[] w, wKering, wHujan;
        float[] wc, wcKering, wcHujan;      // bobot sensor cuaca (null = otak biasa)
        readonly float[] input = new float[NIn];
        readonly float[] hidden = new float[NHid];
        readonly float[] rayValues = new float[7];
        Transform[] bumps;
        readonly float[] output = new float[NOut];
        JadwalKeputusan jadwal;
        // Pengamat opsional untuk uji paritas. Setir masih memakai konvensi Python.
        public event System.Action<VehicleController, float, float> Keputusan;
        float steer, throttle;
        Vector2[] line;                      // titik garis balap (x, z)
        float[] lineS;                       // jarak kumulatif tiap titik
        float lineLength;

        public bool Ready => w != null;
        public bool UsesRacingLine => line != null;

        void Awake()
        {
            vehicle = GetComponent<VehicleController>();
            if (brainJson == null)
            {
                Debug.LogWarning($"[{name}] Belum ada otak (brainJson kosong). AI diam saja.");
                return;
            }
            wKering = LoadBrain(brainJson, out wcKering);
            if (wKering == null) return;
            if (brainJsonHujan != null) wHujan = LoadBrain(brainJsonHujan, out wcHujan);
            w = wKering; wc = wcKering;
            if (racingLine != null) LoadRacingLine();
        }

        public bool PilihOtak(TextAsset file, bool hujan)
        {
            if (file == null) return false;
            var bobot = LoadBrain(file, out var sensor);
            if (bobot == null) return false;
            brainJson = file;
            wKering = bobot;
            wcKering = sensor;
            SetHujan(hujan);
            return true;
        }

        float[] LoadBrain(TextAsset file, out float[] cuaca)
        {
            cuaca = null;
            BrainFile brain;
            try
            {
                brain = JsonUtility.FromJson<BrainFile>(file.text);
            }
            catch (System.ArgumentException)
            {
                Debug.LogError($"[{name}] JSON otak tidak terbaca: {file.name}.");
                return null;
            }
            int expected = NIn * NHid + (NHid + 1) * NOut;
            if (brain?.bobot == null || brain.bobot.Length != expected)
            {
                Debug.LogError($"[{name}] Format otak salah di {file.name}: butuh {expected} bobot.");
                return null;
            }
            if (brain.bobot_cuaca != null && brain.bobot_cuaca.Length == NHid) cuaca = brain.bobot_cuaca;
            if (System.Array.Exists(brain.bobot, TidakValid) || (cuaca != null && System.Array.Exists(cuaca, TidakValid)))
            {
                Debug.LogError($"[{name}] Bobot tidak valid di {file.name}.");
                return null;
            }
            Debug.Log($"[{name}] Otak {file.name} (generasi {brain.generasi}{(cuaca != null ? ", ADAPTIF: merasakan cuaca" : "")}) siap.");
            return brain.bobot;
        }

        static bool TidakValid(float nilai) => float.IsNaN(nilai) || float.IsInfinity(nilai);

        /// <summary>Dipanggil Cuaca.cs: saat hujan ganti ke otak segala cuaca (kalau ada).</summary>
        public void SetHujan(bool hujan)
        {
            if (wKering == null) return;
            bool ganti = hujan && wHujan != null && wcKering == null;   // otak adaptif tidak ditukar
            w = ganti ? wHujan : wKering;
            wc = ganti ? wcHujan : wcKering;
            // otak adaptif (wc != null) tidak perlu diganti: ia membaca sensor cuaca sendiri
            if (hujan && wHujan == null && wc == null)
                Debug.LogWarning($"[{name}] Hujan, tapi tidak ada otak segala cuaca: otak kering bisa tergelincir!");
        }

        void LoadRacingLine()
        {
            var rec = JsonUtility.FromJson<LapRecording>(racingLine.text);
            if (rec?.frames == null || rec.frames.Count < 10)
            {
                Debug.LogError($"[{name}] Garis balap tidak terbaca; kembali ke setir dari otak.");
                return;
            }
            int n = rec.frames.Count - 1;                 // frame terakhir = kembali ke awal loop
            line = new Vector2[n];
            lineS = new float[n];
            for (int i = 0; i < n; i++) line[i] = new Vector2(rec.frames[i].pos.x, rec.frames[i].pos.z);
            for (int i = 1; i < n; i++) lineS[i] = lineS[i - 1] + Vector2.Distance(line[i - 1], line[i]);
            lineLength = lineS[n - 1] + Vector2.Distance(line[n - 1], line[0]);
            Debug.Log($"[{name}] Mode garis balap: setir = pure pursuit ({n} titik, {lineLength:0} m), gas/rem = otak.");
        }

        void Start()
        {
            var list = new List<Transform>();
            foreach (var go in ObjekScene.Aktif<Transform>())
                if (go.name == "PolisiTidur" && go.GetComponent<Collider>() != null) list.Add(go);
            bumps = list.ToArray();

            var tracker = GetComponent<LapTracker>();
            if (tracker != null)
                tracker.LapCompleted += (t, best) => Debug.Log($"[{name}] AI evolusi selesai satu lap: {LapTracker.FormatTime(t)}");
        }

        void FixedUpdate()
        {
            if (!Ready) return;
            if (jadwal.Langkah(Time.fixedDeltaTime, decisionInterval)) Think();
            // Python: setir + = belok kiri. Unity: setir + = belok kanan. Jadi dibalik.
            vehicle.SetInput(throttle, -steer, false);
        }

        void Think()
        {
            Sense();
            // Sensor cuaca otak adaptif: sama dengan adaptif.sensor_cuaca() di Python
            float cuaca = (vehicle.GripMultiplier - 0.85f) / 0.25f;
            for (int h = 0; h < NHid; h++)
            {
                float sum = wc != null ? wc[h] * cuaca : 0f;
                for (int i = 0; i < NIn; i++) sum += input[i] * w[i * NHid + h];
                hidden[h] = Tanh(sum);
            }
            int off = NIn * NHid;
            float[] o = output;
            for (int k = 0; k < NOut; k++)
            {
                float sum = w[off + NHid * NOut + k];          // bias hidden (= 1) * bobot
                for (int h = 0; h < NHid; h++) sum += hidden[h] * w[off + h * NOut + k];
                o[k] = Tanh(sum);
            }
            float permintaan = UsesRacingLine ? PurePursuitSteer() : o[0];
            steer = ToUnitySteer(permintaan);
            throttle = o[1];
            Keputusan?.Invoke(vehicle, permintaan, throttle);
        }

        /// <summary>
        /// Pure pursuit, rumus sama persis dengan Expert.steer() di tools/turnamen/dagger.py.
        /// Hasil dalam konvensi Python (+ = kiri); dibalik di FixedUpdate seperti output otak.
        /// </summary>
        float PurePursuitSteer()
        {
            Vector2 pos = new Vector2(transform.position.x, transform.position.z);
            Vector3 f = transform.forward;
            float th = Mathf.Atan2(f.z, f.x);              // arah hadap versi Python: 0 = +X, + = ke kiri
            float v = vehicle.SpeedKmh / 3.6f;

            int nearest = 0;
            float bestD = float.MaxValue;
            for (int i = 0; i < line.Length; i++)
            {
                float d = (line[i] - pos).sqrMagnitude;
                if (d < bestD) { bestD = d; nearest = i; }
            }
            float look = Mathf.Max(minLookAhead, lookAheadSeconds * v);
            float target = Mathf.Repeat(lineS[nearest] + look, lineLength);
            int j = System.Array.BinarySearch(lineS, target);
            if (j < 0) j = ~j;                              // indeks pertama dengan s >= target
            if (j >= line.Length) j = 0;

            Vector2 to = line[j] - pos;
            float alpha = Mathf.Atan2(to.y, to.x) - th;
            alpha = Mathf.Repeat(alpha + Mathf.PI, 2f * Mathf.PI) - Mathf.PI;
            float k = 2f * Mathf.Sin(alpha) / Mathf.Max(to.magnitude, 1e-3f);
            float wheelDeg = Mathf.Atan(k * WheelBase) * Mathf.Rad2Deg;
            return Mathf.Clamp(wheelDeg / PythonMaxSteer, -1f, 1f);    // setir versi Python (1 = roda 30°)
        }

        /// <summary>
        /// Python: setir 1 = roda 30°, di kecepatan berapa pun. Unity mengurangi sudut setir di kecepatan
        /// tinggi (highSpeedSteerFactor, di 90 km/j tinggal ~55%), sehingga otak dari Python akan
        /// understeer. Bagi dengan sudut maksimal yang BENAR-BENAR tersedia sekarang supaya sudut roda sama.
        /// </summary>
        float ToUnitySteer(float pythonSteer)
        {
            float wheelDeg = pythonSteer * PythonMaxSteer;
            float speedFactor = Mathf.Clamp01(vehicle.SpeedKmh / vehicle.maxSpeedKmh);
            float maxDeg = vehicle.maxSteerAngle * Mathf.Lerp(1f, vehicle.highSpeedSteerFactor, speedFactor);
            return Mathf.Clamp(wheelDeg / Mathf.Max(maxDeg, 1f), -1f, 1f);
        }

        void Sense()
        {
            Vector3 origin = transform.position + Vector3.up * 0.5f;
            Vector3 flatFwd = Vector3.ProjectOnPlane(transform.forward, Vector3.up).normalized;

            for (int r = 0; r < RayAngles.Length; r++)
            {
                // Sudut Python + = ke kiri; rotasi Unity + = ke kanan -> dibalik.
                Vector3 dir = Quaternion.Euler(0f, -RayAngles[r], 0f) * flatFwd;
                float dist = RayLength + 1f;
                foreach (var hit in Physics.RaycastAll(origin, dir, RayLength + 1f, ~0, QueryTriggerInteraction.Collide))
                    if (hit.distance < dist && hit.collider.GetComponent<RoadEdge>() != null)
                        dist = hit.distance;
                // Python: sinar dicek tiap 1 m (1..40), nilai = langkah pertama yang keluar aspal / 40
                float v = Mathf.Clamp01((Mathf.Ceil(dist) - 1f) / RayLength);
                rayValues[r] = v;
                input[r] = v;
            }

            input[7] = vehicle.SpeedKmh / 3.6f / VMax;
            input[8] = BumpInput(flatFwd);
            input[9] = 1f;
        }

        float BumpInput(Vector3 fwd)
        {
            // Python memakai jarak sepanjang lintasan; di sini didekati dengan jarak lurus
            // ke polisi tidur terdekat yang ada DI DEPAN mobil.
            float best = BumpScale;
            foreach (var b in bumps)
            {
                Vector3 to = b.position - transform.position;
                to.y = 0f;
                if (Vector3.Dot(to, fwd) <= 0f) continue;
                best = Mathf.Min(best, to.magnitude);
            }
            return Mathf.Clamp01(best / BumpScale);
        }

        static float Tanh(float x)
        {
            float e = Mathf.Exp(2f * Mathf.Clamp(x, -15f, 15f));
            return (e - 1f) / (e + 1f);
        }

        void OnDrawGizmos()
        {
            if (line != null)
            {
                Gizmos.color = new Color(1f, 0.6f, 0f);
                for (int i = 0; i < line.Length; i++)
                {
                    Vector2 a = line[i], b = line[(i + 1) % line.Length];
                    Gizmos.DrawLine(new Vector3(a.x, 0.2f, a.y), new Vector3(b.x, 0.2f, b.y));
                }
            }
            if (!drawRays || !Application.isPlaying || !Ready) return;
            Vector3 origin = transform.position + Vector3.up * 0.5f;
            Vector3 flatFwd = Vector3.ProjectOnPlane(transform.forward, Vector3.up).normalized;
            for (int r = 0; r < RayAngles.Length; r++)
            {
                Vector3 dir = Quaternion.Euler(0f, -RayAngles[r], 0f) * flatFwd;
                Gizmos.color = Color.Lerp(Color.red, Color.green, rayValues[r]);
                Gizmos.DrawLine(origin, origin + dir * (rayValues[r] * RayLength + 1f));
            }
        }
    }
}
