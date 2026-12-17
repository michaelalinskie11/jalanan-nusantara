using UnityEngine;

namespace JalananNusantara
{
    /// <summary>Tampilan lap: waktu berjalan, rekor, selisih per checkpoint (hijau = lebih cepat).</summary>
    public class RaceHUD : MonoBehaviour
    {
        public LapTracker tracker;

        static readonly Color Faster = new Color(0.3f, 1f, 0.4f);
        static readonly Color Slower = new Color(1f, 0.35f, 0.3f);
        static readonly Color Gold = new Color(1f, 0.85f, 0.2f);

        string flashText; Color flashColor; float flashUntil;
        string bannerText; Color bannerColor; float bannerUntil;
        GUIStyle timeStyle, infoStyle, flashStyle, bannerStyle;

        void Start()
        {
            if (tracker == null) return;

            tracker.CheckpointPassed += (idx, t, delta) =>
            {
                if (float.IsNaN(delta)) return;
                Flash((delta <= 0 ? "-" : "+") + Mathf.Abs(delta).ToString("0.000"), delta <= 0 ? Faster : Slower);
            };
            tracker.LapCompleted += (t, isBest) =>
                Banner(isBest ? $"REKOR BARU!  {LapTracker.FormatTime(t)}" : $"Lap selesai  {LapTracker.FormatTime(t)}",
                       isBest ? Gold : Color.white);
            tracker.WrongCheckpoint += () => Banner("Checkpoint terlewat / salah arah!", Slower);
            tracker.LapStarted += () => { if (tracker.LapNumber == 1) Banner("GO!", Faster); };
        }

        void Flash(string text, Color c) { flashText = text; flashColor = c; flashUntil = Time.time + 2.5f; }
        void Banner(string text, Color c) { bannerText = text; bannerColor = c; bannerUntil = Time.time + 3f; }

        void OnGUI()
        {
            if (tracker == null) return;
            if (timeStyle == null)
            {
                timeStyle = new GUIStyle(GUI.skin.label) { fontSize = 34, fontStyle = FontStyle.Bold, alignment = TextAnchor.MiddleCenter };
                infoStyle = new GUIStyle(GUI.skin.label) { fontSize = 16, alignment = TextAnchor.MiddleCenter };
                flashStyle = new GUIStyle(timeStyle) { fontSize = 26 };
                bannerStyle = new GUIStyle(timeStyle) { fontSize = 40 };
                timeStyle.normal.textColor = infoStyle.normal.textColor = Color.white;
            }

            float cx = Screen.width / 2f;
            GUI.Box(new Rect(cx - 190, 10, 380, 90), GUIContent.none);

            if (tracker.LapRunning)
            {
                GUI.Label(new Rect(cx - 190, 12, 380, 44), $"LAP {tracker.LapNumber}   {LapTracker.FormatTime(tracker.CurrentLapTime)}", timeStyle);
                GUI.Label(new Rect(cx - 190, 52, 380, 22),
                    $"Checkpoint {CheckpointsDone()}/{tracker.CheckpointCount}", infoStyle);
            }
            else
            {
                GUI.Label(new Rect(cx - 190, 12, 380, 44), "Lewati gapura START", timeStyle);
                GUI.Label(new Rect(cx - 190, 52, 380, 22), "untuk mulai lap", infoStyle);
            }
            GUI.Label(new Rect(cx - 190, 74, 380, 22),
                $"Terbaik {LapTracker.FormatTime(tracker.BestLapTime)}    Terakhir {LapTracker.FormatTime(tracker.LastLapTime)}", infoStyle);

            if (Time.time < flashUntil)
            {
                flashStyle.normal.textColor = flashColor;
                GUI.Label(new Rect(cx - 150, 104, 300, 36), flashText, flashStyle);
            }
            if (Time.time < bannerUntil)
            {
                bannerStyle.normal.textColor = bannerColor;
                GUI.Label(new Rect(0, Screen.height * 0.3f, Screen.width, 60), bannerText, bannerStyle);
            }
        }

        int CheckpointsDone()
        {
            // NextCheckpointIndex 1 -> 0 checkpoint terlewati; 0 -> semua kecuali finish.
            int next = tracker.NextCheckpointIndex;
            return next == 0 ? tracker.CheckpointCount - 1 : next - 1;
        }
    }
}
