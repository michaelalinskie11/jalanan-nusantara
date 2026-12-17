using UnityEngine;

namespace JalananNusantara
{
    /// <summary>
    /// HUD sederhana: speedometer + bantuan kontrol.
    /// Pakai OnGUI supaya tidak butuh package UI tambahan (cukup untuk prototipe).
    /// </summary>
    public class VehicleHUD : MonoBehaviour
    {
        public VehicleController vehicle;
        public bool showHelp = true;

        GUIStyle big, small;

        void OnGUI()
        {
            if (vehicle == null) return;

            if (big == null)
            {
                big = new GUIStyle(GUI.skin.label) { fontSize = 42, fontStyle = FontStyle.Bold, alignment = TextAnchor.LowerRight };
                small = new GUIStyle(GUI.skin.label) { fontSize = 16 };
                big.normal.textColor = Color.white;
                small.normal.textColor = Color.white;
            }

            float w = Screen.width, h = Screen.height;

            string gear = vehicle.ForwardSpeed < -0.5f ? "R" : (vehicle.SpeedKmh < 0.5f ? "N" : "D");
            GUI.Box(new Rect(w - 230, h - 110, 210, 90), GUIContent.none);
            GUI.Label(new Rect(w - 225, h - 110, 200, 60), $"{vehicle.SpeedKmh:0} km/j", big);
            GUI.Label(new Rect(w - 220, h - 50, 200, 30), $"Gigi: {gear}   Rem tangan: {(vehicle.Handbrake ? "ON" : "-")}", small);

            if (showHelp)
            {
                GUI.Box(new Rect(10, 10, 300, 175), GUIContent.none);
                GUI.Label(new Rect(20, 15, 290, 170),
                    "JALANAN NUSANTARA - Tahap 1\n" +
                    "W / S  : gas / rem-mundur\n" +
                    "A / D  : belok\n" +
                    "Spasi  : rem tangan\n" +
                    "R      : kembali ke start\n" +
                    "F      : tegakkan mobil\n" +
                    "G      : tampil/sembunyikan ghost\n" +
                    "C      : cuaca cerah / hujan\n" +
                    "H      : sembunyikan bantuan", small);
            }
        }

        void Update()
        {
#if ENABLE_INPUT_SYSTEM
            var kb = UnityEngine.InputSystem.Keyboard.current;
            if (kb != null && kb.hKey.wasPressedThisFrame) showHelp = !showHelp;
#else
            if (Input.GetKeyDown(KeyCode.H)) showHelp = !showHelp;
#endif
        }
    }
}
