using UnityEngine;

namespace JalananNusantara
{
    /// <summary>Daftar checkpoint sebuah sirkuit, berurutan. [0] = garis start/finish.</summary>
    public class RaceTrack : MonoBehaviour
    {
        [Tooltip("Nama unik sirkuit. Dipakai untuk nama file rekor & rekaman lap.")]
        public string trackId = "sirkuit_tahap1";
        public Checkpoint[] checkpoints;

        void Awake()
        {
            for (int i = 0; i < checkpoints.Length; i++)
                checkpoints[i].index = i;
        }
    }
}
