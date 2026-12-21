using UnityEngine;

namespace JalananNusantara
{
    public class PanelRival : MonoBehaviour
    {
        public EvolvedDriver hijau, kuning;
        public TextAsset[] pilihanHijau, pilihanKuning;
        static readonly string[] Nama = { "Adaptif tangguh", "Tangguh", "Biasa", "Lab 3D" };
        float skalaAwal;
        Cuaca cuaca;
        string pesan = "";

        void OnEnable()
        {
            skalaAwal = Time.timeScale;
            Time.timeScale = 0f;
            cuaca = FindAnyObjectByType<Cuaca>();
        }

        void OnDisable() => Time.timeScale = skalaAwal;

        void Baris(string judul, EvolvedDriver rival, TextAsset[] pilihan)
        {
            if (rival == null || pilihan == null) return;
            GUILayout.Label(judul);
            GUILayout.BeginHorizontal();
            for (int i = 0; i < pilihan.Length && i < Nama.Length; i++)
            {
                var file = pilihan[i];
                if (file == null) continue;
                bool aktif = rival.brainJson == file;
                if (GUILayout.Toggle(aktif, Nama[i], GUI.skin.button, GUILayout.Height(32)) && !aktif)
                    pesan = rival.PilihOtak(file, cuaca != null && cuaca.Hujan)
                        ? "" : "Gagal memuat otak. Pilihan sebelumnya tetap dipakai.";
            }
            GUILayout.EndHorizontal();
        }

        void OnGUI()
        {
            GUI.depth = -10;
            float lebar = Mathf.Min(480f, Screen.width);
            GUILayout.BeginArea(new Rect((Screen.width - lebar) / 2, (Screen.height - 280) / 2, lebar, 280), GUI.skin.box);
            GUILayout.Label("PILIH RIVAL   /   Sirkuit Tahap 1");
            Baris("Hijau • AI mengatur setir, gas dan rem", hijau, pilihanHijau);
            Baris("Kuning • Ikuti garis hibrida, AI mengatur gas dan rem", kuning, pilihanKuning);
            GUILayout.Label("C untuk ganti cuaca. Saat hujan, Biasa, Tangguh dan Lab 3D memakai cadangan segala cuaca jika tersedia.");
            GUILayout.Label(pesan);
            GUILayout.FlexibleSpace();
            if (GUILayout.Button("Mulai balapan", GUILayout.Height(36))) enabled = false;
            GUILayout.EndArea();
        }
    }
}
