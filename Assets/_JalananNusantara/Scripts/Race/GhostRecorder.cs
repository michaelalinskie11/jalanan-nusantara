using System;
using System.Collections.Generic;
using UnityEngine;

namespace JalananNusantara
{
    /// <summary>
    /// Merekam posisi & input mobil selama lap (20x per detik).
    /// Lap terbaik jadi ghost car. Semua lap disimpan sebagai calon dataset AI.
    /// </summary>
    [RequireComponent(typeof(LapTracker), typeof(VehicleController))]
    public class GhostRecorder : MonoBehaviour
    {
        public float sampleInterval = 0.05f;
        [Tooltip("Simpan setiap lap ke folder riwayat (data latih imitation learning di Tahap 2).")]
        public bool saveEveryLap = true;

        public LapRecording Best { get; private set; }
        public event Action<LapRecording> BestChanged;

        LapTracker tracker;
        VehicleController vehicle;
        List<GhostFrame> frames = new List<GhostFrame>();
        float nextSample;
        bool recording;

        void Awake()
        {
            tracker = GetComponent<LapTracker>();
            vehicle = GetComponent<VehicleController>();
            if (tracker.track != null) Best = LapRecording.LoadBest(tracker.track.trackId);

            tracker.LapStarted += OnLapStarted;
            tracker.LapCompleted += OnLapCompleted;
            tracker.ProgressReset += () => { recording = false; frames.Clear(); };
        }

        void OnLapStarted()
        {
            frames = new List<GhostFrame>();
            nextSample = 0f;
            recording = true;
            Sample();
        }

        void FixedUpdate()
        {
            if (!recording) return;
            if (tracker.CurrentLapTime >= nextSample)
            {
                Sample();
                nextSample += sampleInterval;
            }
        }

        void Sample()
        {
            frames.Add(new GhostFrame
            {
                t = tracker.CurrentLapTime,
                pos = vehicle.Body.position,
                rot = vehicle.Body.rotation,
                speedKmh = vehicle.SpeedKmh,
                throttle = vehicle.Throttle,
                steer = vehicle.Steer,
                handbrake = vehicle.Handbrake,
            });
        }

        void OnLapCompleted(float lapTime, bool isBest)
        {
            if (!recording) return;
            Sample();
            recording = false;

            var rec = new LapRecording
            {
                trackId = tracker.track.trackId,
                lapTime = lapTime,
                recordedAt = DateTime.Now.ToString("s"),
                splits = new List<float>(tracker.CurrentSplits),
                frames = frames,
            };

            if (saveEveryLap) rec.SaveToHistory();
            if (isBest)
            {
                rec.SaveBest();
                Best = rec;
                BestChanged?.Invoke(rec);
                Debug.Log($"[Jalanan Nusantara] Rekor baru {LapTracker.FormatTime(lapTime)} disimpan di {LapRecording.Folder}");
            }
        }
    }
}
