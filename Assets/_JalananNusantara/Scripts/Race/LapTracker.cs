using System;
using System.Collections.Generic;
using UnityEngine;

namespace JalananNusantara
{
    /// <summary>
    /// Dipasang di mobil. Menghitung waktu lap, split per checkpoint, dan rekor terbaik.
    /// Checkpoint harus dilewati berurutan, jadi lap tidak bisa "dicurangi" dengan memotong jalan.
    ///
    /// Untuk Tahap 2 (AI): NextCheckpoint dan event CheckpointPassed akan jadi
    /// observasi & reward agen ML-Agents.
    /// </summary>
    [RequireComponent(typeof(VehicleController))]
    public class LapTracker : MonoBehaviour
    {
        public RaceTrack track;

        public bool LapRunning { get; private set; }
        public int LapNumber { get; private set; }
        public float CurrentLapTime => LapRunning ? Time.time - lapStartTime : 0f;
        public float LastLapTime { get; private set; } = -1f;
        public float BestLapTime { get; private set; } = -1f;
        public int NextCheckpointIndex { get; private set; }
        public int CheckpointCount => track != null ? track.checkpoints.Length : 0;
        public Transform NextCheckpoint => track != null ? track.checkpoints[NextCheckpointIndex].transform : null;
        public IReadOnlyList<float> CurrentSplits => splits;

        public event Action LapStarted;
        /// <summary>(index checkpoint, waktu split, selisih vs rekor; NaN kalau belum ada rekor)</summary>
        public event Action<int, float, float> CheckpointPassed;
        /// <summary>(waktu lap, apakah rekor baru)</summary>
        public event Action<float, bool> LapCompleted;
        public event Action WrongCheckpoint;
        public event Action ProgressReset;

        float lapStartTime;
        int lastHit = -1;
        readonly List<float> splits = new List<float>();
        List<float> bestSplits = new List<float>();

        void Awake()
        {
            if (track != null)
            {
                var best = LapRecording.LoadBest(track.trackId);
                if (best != null)
                {
                    BestLapTime = best.lapTime;
                    bestSplits = new List<float>(best.splits);
                }
            }
            GetComponent<VehicleController>().Respawned += ResetProgress;
        }

        public void ResetProgress()
        {
            LapRunning = false;
            LapNumber = 0;
            NextCheckpointIndex = 0;
            lastHit = -1;
            splits.Clear();
            ProgressReset?.Invoke();
        }

        public void OnCheckpoint(Checkpoint cp)
        {
            if (track == null) return;
            int idx = cp.index;

            // Mobil punya beberapa collider -> trigger yang sama bisa terpanggil 2x.
            if (idx == lastHit) return;
            lastHit = idx;

            if (idx != NextCheckpointIndex)
            {
                if (LapRunning) WrongCheckpoint?.Invoke();
                return;
            }

            if (idx == 0)
            {
                if (LapRunning) FinishLap();
                StartLap();
                return;
            }

            float t = CurrentLapTime;
            splits.Add(t);
            CheckpointPassed?.Invoke(idx, t, DeltaVsBest(splits.Count - 1, t));
            NextCheckpointIndex = (idx + 1) % track.checkpoints.Length;
        }

        void FinishLap()
        {
            float t = CurrentLapTime;
            splits.Add(t);
            CheckpointPassed?.Invoke(0, t, DeltaVsBest(splits.Count - 1, t));

            LastLapTime = t;
            bool isBest = BestLapTime < 0f || t < BestLapTime;
            if (isBest)
            {
                BestLapTime = t;
                bestSplits = new List<float>(splits);
            }
            LapCompleted?.Invoke(t, isBest);
        }

        void StartLap()
        {
            LapRunning = true;
            LapNumber++;
            lapStartTime = Time.time;
            splits.Clear();
            NextCheckpointIndex = track.checkpoints.Length > 1 ? 1 : 0;
            LapStarted?.Invoke();
        }

        float DeltaVsBest(int splitIndex, float t) =>
            splitIndex < bestSplits.Count ? t - bestSplits[splitIndex] : float.NaN;

        public static string FormatTime(float seconds)
        {
            if (seconds < 0f) return "-:--.---";
            int m = (int)(seconds / 60f);
            return $"{m}:{seconds - m * 60f:00.000}";
        }
    }
}
