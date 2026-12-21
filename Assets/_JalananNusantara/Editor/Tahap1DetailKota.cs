using UnityEditor;
using UnityEngine;
using UnityEngine.Rendering;

namespace JalananNusantara.EditorTools
{
    // Varian visual saja. Tidak menambah collider, checkpoint, atau lampu yang dapat
    // mengubah pemilihan matahari oleh Cuaca. Scene standar tetap tersedia.
    public static partial class Tahap1SceneBuilder
    {
        static GameObject Hias(Transform parent, string nama, Vector3 pos, Vector3 ukuran,
                               string bahan, Color warna)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            Object.DestroyImmediate(go.GetComponent<Collider>());
            go.name = nama;
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localScale = ukuran;
            Paint(go, "Kota_" + bahan, warna);
            return go;
        }

        // Proyeksi tiap sisi kubus dalam meter agar pola beton tidak melar di gedung tinggi.
        static void BetonKota(Transform objek, Texture2D foto, float meter)
        {
            if (foto == null) return;
            var filter = objek.GetComponent<MeshFilter>();
            var renderer = objek.GetComponent<Renderer>();
            var asal = renderer.sharedMaterial;
            var mat = GetMaterial("Kota_Beton_" + asal.name, asal.color);
            mat.mainTexture = foto;
            if (mat.HasProperty("_Smoothness")) mat.SetFloat("_Smoothness", .18f);
            else if (mat.HasProperty("_Glossiness")) mat.SetFloat("_Glossiness", .18f);
            EditorUtility.SetDirty(mat);
            renderer.sharedMaterial = mat;

            var mesh = Object.Instantiate(filter.sharedMesh);
            var titik = mesh.vertices;
            var normal = mesh.normals;
            var uv = new Vector2[titik.Length];
            for (int i = 0; i < titik.Length; i++)
            {
                Vector3 p = objek.TransformPoint(titik[i]);
                Vector3 n = objek.TransformDirection(normal[i]);
                uv[i] = (Mathf.Abs(n.y) > .5f ? new Vector2(p.x, p.z)
                    : Mathf.Abs(n.x) > .5f ? new Vector2(p.z, p.y)
                    : new Vector2(p.x, p.y)) / meter;
            }
            mesh.uv = uv;
            mesh.RecalculateTangents();
            filter.sharedMesh = mesh;
        }

        static void DetailKota(Transform env, Transform mobil)
        {
            AspalKota(env);
            KabinKota(mobil);
            PelekKota(mobil.GetComponent<VehicleController>());
            var cuaca = Object.FindAnyObjectByType<Cuaca>();
            var lampu = Object.FindAnyObjectByType<Light>();
            if (lampu != null && lampu.type == LightType.Directional)
            {
                cuaca.matahari = RenderSettings.sun = lampu;
                lampu.transform.rotation = Quaternion.Euler(34f, -48f, 0f);
                lampu.color = new Color(1f, .89f, .74f);
                lampu.shadows = LightShadows.Soft;
                lampu.shadowStrength = .78f;
            }
            var beton = AssetDatabase.LoadAssetAtPath<Texture2D>(Root + "/Textures/concrete_wall_001.jpg");
            var kota = new GameObject("Detail kota").transform;
            kota.SetParent(env, false);
            var kaca = new Color(.12f, .24f, .32f);
            var logam = new Color(.22f, .25f, .29f);
            var krem = new Color(.92f, .87f, .73f);
            var jingga = new Color(.88f, .27f, .09f);
            var hijau = new Color(.08f, .52f, .42f);
            var gedung = env.Find("Gedung");
            if (gedung != null)
            {
                int i = 0;
                foreach (Transform blok in gedung)
                {
                    BetonKota(blok, beton, 4f);
                    Vector3 p = blok.position;
                    Vector3 skala = blok.localScale;
                    bool timurBarat = Mathf.Abs(p.x) > TrackHalfX;
                    float w = timurBarat ? skala.z : skala.x;
                    float d = timurBarat ? skala.x : skala.z;
                    Vector3 depan = timurBarat ? Vector3.left * Mathf.Sign(p.x)
                        : Vector3.forward * Mathf.Sign(p.z) * (Mathf.Abs(p.z) > TrackHalfZ ? -1f : 1f);
                    var muka = new GameObject("Fasad " + i).transform;
                    muka.SetParent(kota, false);
                    muka.SetPositionAndRotation(new Vector3(p.x, 0f, p.z) + depan * (d * .5f),
                                                Quaternion.LookRotation(depan));
                    for (float y = 1.55f; y < skala.y - 1f; y += 3.2f)
                    {
                        Hias(muka, "Jendela", new Vector3(0,y,.055f),
                             new Vector3(w-.85f,1.62f,.09f), "Kaca", kaca);
                        Hias(muka, "Ambang", new Vector3(0,y-.87f,.15f),
                             new Vector3(w-.5f,.12f,.32f), "Semen", krem);
                    }
                    for (int j = -1; j <= 1; j++)
                        Hias(muka, "Kolom", new Vector3(j*w*.26f,skala.y*.5f,.11f),
                             new Vector3(.19f,skala.y,.23f), "Semen", krem);
                    Hias(muka, "Pintu", new Vector3(0,1.25f,.26f),
                         new Vector3(1.94f,2.5f,.08f), "Logam", logam);
                    bool ganjil = (i++ % 2) == 1;
                    var kanopi = Hias(muka, "Kanopi", new Vector3(0,2.85f,.78f),
                        new Vector3(w-.4f,.16f,1.63f), ganjil ? "Jingga" : "Hijau", ganjil ? jingga : hijau);
                    kanopi.transform.localRotation = Quaternion.Euler(8f,0,0);
                }
            }

            var rem = mobil.gameObject.AddComponent<LampuRem>();
            rem.lensa = new Renderer[3];
            var merah = new Color(1f,.025f,.012f);
            var bahanRem = GetMaterial("Kota_Rem", merah);
            bahanRem.EnableKeyword("_EMISSION");
            bahanRem.SetColor("_EmissionColor", merah * 2.5f);
            Renderer Lensa(Vector3 posisi, float lebar)
            {
                var lensa = Hias(mobil, "Lampu rem", posisi, new Vector3(lebar,.045f,.012f),
                    "Rem", merah).GetComponent<Renderer>();
                lensa.enabled = false;
                return lensa;
            }
            rem.lensa[2] = Lensa(new Vector3(0,.86f,-2.105f),.41f);
            foreach (int s in new[] { -1, 1 })
            {
                for (int j = 0; j < 2; j++)
                {
                    bool sisi = j == 1;
                    float panjang = sisi ? TrackHalfZ : TrackHalfX;
                    float jarak = (sisi ? TrackHalfX : TrackHalfZ) + RoadWidth * .5f;
                    var tepi = new GameObject("Trotoar").transform;
                    tepi.SetParent(kota, false);
                    tepi.SetPositionAndRotation((sisi ? Vector3.right : Vector3.forward) * (s * jarak),
                        Quaternion.LookRotation((sisi ? Vector3.right : Vector3.forward) * s));
                    var paving = Hias(tepi, "Paving", new Vector3(0,.085f,1.26f),
                         new Vector3(panjang*2f,.17f,2.5f), "Beton", new Color(.56f,.55f,.52f));
                    BetonKota(paving.transform, beton, 2.5f);
                    for (float u = -panjang + 10; u < panjang; u += 25)
                    {
                        Hias(tepi, "Tiang", new Vector3(u,3.3f,1.3f),new Vector3(.15f,6.6f,.15f),"Logam",logam);
                        Hias(tepi, "Lengan", new Vector3(u,6.6f,.2f),new Vector3(.12f,.12f,2.35f),"Logam",logam);
                        Hias(tepi, "Lampu", new Vector3(u,6.52f,-.92f),new Vector3(.54f,.16f,.97f),"Semen",krem);
                    }
                }
                Hias(mobil, "Lampu depan", new Vector3(.59f*s,.71f,2.11f),
                     new Vector3(.47f,.13f,.04f), "Semen", krem);
                Hias(mobil, "Lampu belakang", new Vector3(.57f*s,.74f,-2.11f),
                     new Vector3(.55f,.11f,.04f), "Stop", new Color(.46f,.022f,.012f));
                rem.lensa[s < 0 ? 0 : 1] = Lensa(new Vector3(.57f*s,.74f,-2.135f),.48f);
                Hias(mobil, "Spion", new Vector3(.96f*s,1.01f,.63f),
                     new Vector3(.24f,.12f,.18f), "Logam", logam);
            }
            Hias(mobil, "Kisi depan", new Vector3(0,.48f,2.11f),new Vector3(.98f,.23f,.04f), "Logam",logam);
            Hias(mobil, "Pelat belakang",new Vector3(0,.49f,-2.11f),new Vector3(.47f,.15f,.04f),"Semen",krem);
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(.58f,.69f,.84f);
            RenderSettings.ambientEquatorColor = new Color(.54f,.51f,.46f);
            RenderSettings.ambientGroundColor = new Color(.22f,.23f,.20f);
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.ExponentialSquared;
            RenderSettings.fogColor = new Color(.77f,.83f,.88f);
            RenderSettings.fogDensity = .0031f;
        }
    }
}
