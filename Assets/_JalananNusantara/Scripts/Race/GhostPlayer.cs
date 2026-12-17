using UnityEngine;

namespace JalananNusantara
{
    /// <summary>
    /// Mobil transparan yang memutar ulang lap terbaikmu, sinkron dengan waktu lap sekarang.
    /// Tidak punya collider, jadi bisa ditembus. Tombol G = tampil/sembunyikan.
    /// </summary>
    public class GhostPlayer : MonoBehaviour
    {
        public LapTracker tracker;
        public GhostRecorder source;
        public bool visible = true;

        LapRecording rec;
        Renderer[] renderers;
        bool playing, shown = true;
        int cursor;

        void Awake()
        {
            renderers = GetComponentsInChildren<Renderer>();
            Show(false);
        }

        void Start()
        {
            if (source != null)
            {
                rec = source.Best;
                source.BestChanged += r => rec = r;
            }
            if (tracker != null)
            {
                tracker.LapStarted += () => { cursor = 0; playing = rec != null && rec.frames.Count > 1; };
                tracker.ProgressReset += () => playing = false;
            }
        }

        void Update()
        {
#if ENABLE_INPUT_SYSTEM
            var kb = UnityEngine.InputSystem.Keyboard.current;
            if (kb != null && kb.gKey.wasPressedThisFrame) visible = !visible;
#else
            if (Input.GetKeyDown(KeyCode.G)) visible = !visible;
#endif

            if (!playing || rec == null)
            {
                Show(false);
                return;
            }

            float t = tracker.CurrentLapTime;
            var frames = rec.frames;
            if (t > rec.lapTime)
            {
                playing = false; // ghost sudah finish duluan
                Show(false);
                return;
            }

            while (cursor < frames.Count - 2 && frames[cursor + 1].t <= t) cursor++;
            var a = frames[cursor];
            var b = frames[cursor + 1];
            float f = Mathf.InverseLerp(a.t, b.t, t);
            transform.SetPositionAndRotation(Vector3.Lerp(a.pos, b.pos, f), Quaternion.Slerp(a.rot, b.rot, f));
            Show(visible);
        }

        void Show(bool on)
        {
            if (on == shown) return;
            shown = on;
            foreach (var r in renderers) r.enabled = on;
        }
    }
}
