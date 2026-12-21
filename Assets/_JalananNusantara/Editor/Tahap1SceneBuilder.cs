using System.Collections.Generic;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;

namespace JalananNusantara.EditorTools
{
    /// <summary>
    /// Membangun scene Tahap 1 secara otomatis:
    /// tanah, sirkuit kota persegi, marka jalan, polisi tidur, cone slalom,
    /// gedung-gedung, mobil lengkap dengan 4 roda, kamera, dan HUD.
    ///
    /// Cara pakai: menu atas Unity -> Jalanan Nusantara -> Buat Scene Tahap 1
    /// </summary>
    public static partial class Tahap1SceneBuilder
    {
        const string Root = "Assets/_JalananNusantara";
        const string MatFolder = Root + "/Materials";
        const string SceneFolder = Root + "/Scenes";
        const string ScenePath = SceneFolder + "/Tahap1_Sirkuit.unity";

        // Ukuran sirkuit (meter)
        const float TrackHalfX = 100f;   // panjang lintasan utara/selatan = 200 m
        const float TrackHalfZ = 60f;    // panjang lintasan timur/barat  = 120 m
        const float RoadWidth = 12f;

        static readonly Dictionary<string, Material> mats = new Dictionary<string, Material>();

        [MenuItem("Jalanan Nusantara/Buat Scene Tahap 1")]
        public static void Build()
        {
            BuatScene(false);
        }

        [MenuItem("Jalanan Nusantara/Buat Scene Kota")]
        public static void BuatKota()
        {
            BuatScene(true);
        }

        static void BuatScene(bool kota)
        {
            if (!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;

            EnsureFolder(Root, "Materials");
            EnsureFolder(Root, "Scenes");
            mats.Clear();

            var scene = EditorSceneManager.NewScene(NewSceneSetup.DefaultGameObjects, NewSceneMode.Single);

            var env = new GameObject("Lingkungan").transform;
            BuildGround(env);
            BuildTrack(env);
            BuildSpeedBumps(env);
            BuildCones(env);
            BuildBuildings(env);

            var car = BuildCar(new Vector3(-TrackHalfX + 25f, 1f, -TrackHalfZ), Quaternion.Euler(0f, 90f, 0f));
            var track = BuildRace(env, car);
            BuildRoadEdges(env);
            BuildEvolvedRival(track);
            new GameObject("Cuaca (tekan C: hujan)").AddComponent<Cuaca>();
            SetupCamera(car);

            if (kota) DetailKota(env, car.transform);
            string nama = kota ? SceneFolder + "/Tahap1_Kota.unity" : ScenePath;
            string tujuan = AssetDatabase.GenerateUniqueAssetPath(nama);
            if (!EditorSceneManager.SaveScene(scene, tujuan))
            {
                Debug.LogError("[Jalanan Nusantara] Gagal menyimpan scene ke " + tujuan);
                return;
            }
            AssetDatabase.SaveAssets();
            Selection.activeGameObject = car;
            Debug.Log("[Jalanan Nusantara] Scene Tahap 1 selesai dibuat: " + tujuan + "  -> tekan Play!");
        }

        // ------------------------------------------------------------------ Lingkungan

        static void BuildGround(Transform parent)
        {
            var ground = GameObject.CreatePrimitive(PrimitiveType.Plane);
            ground.name = "Tanah";
            ground.transform.SetParent(parent);
            ground.transform.localScale = new Vector3(60f, 1f, 60f); // 600 x 600 m
            Paint(ground, "Rumput", new Color(0.30f, 0.45f, 0.22f));
        }

        static void BuildTrack(Transform parent)
        {
            var track = new GameObject("Sirkuit").transform;
            track.SetParent(parent);

            float lenX = TrackHalfX * 2f + RoadWidth;
            float lenZ = TrackHalfZ * 2f + RoadWidth;

            // 4 sisi jalan (aspal). Collider dihapus: fisika ditangani tanah datar di bawahnya.
            Strip(track, "Jalan_Utara", new Vector3(0, 0.01f, TrackHalfZ), new Vector3(lenX, 0.02f, RoadWidth), "Aspal");
            Strip(track, "Jalan_Selatan", new Vector3(0, 0.01f, -TrackHalfZ), new Vector3(lenX, 0.02f, RoadWidth), "Aspal");
            Strip(track, "Jalan_Timur", new Vector3(TrackHalfX, 0.01f, 0), new Vector3(RoadWidth, 0.02f, lenZ), "Aspal");
            Strip(track, "Jalan_Barat", new Vector3(-TrackHalfX, 0.01f, 0), new Vector3(RoadWidth, 0.02f, lenZ), "Aspal");

            // Marka putus-putus di tengah jalan (tidak di tikungan).
            float dash = 3f, gap = 3f, margin = RoadWidth;
            for (float x = -TrackHalfX + margin; x < TrackHalfX - margin; x += dash + gap)
            {
                Strip(track, "Marka", new Vector3(x, 0.025f, TrackHalfZ), new Vector3(dash, 0.01f, 0.2f), "Marka");
                Strip(track, "Marka", new Vector3(x, 0.025f, -TrackHalfZ), new Vector3(dash, 0.01f, 0.2f), "Marka");
            }
            for (float z = -TrackHalfZ + margin; z < TrackHalfZ - margin; z += dash + gap)
            {
                Strip(track, "Marka", new Vector3(TrackHalfX, 0.025f, z), new Vector3(0.2f, 0.01f, dash), "Marka");
                Strip(track, "Marka", new Vector3(-TrackHalfX, 0.025f, z), new Vector3(0.2f, 0.01f, dash), "Marka");
            }

            // Garis start (kotak-kotak) di lintasan selatan.
            float startX = -TrackHalfX + 30f;
            for (int i = 0; i < 12; i++)
            for (int j = 0; j < 2; j++)
            {
                bool white = (i + j) % 2 == 0;
                Strip(track, "GarisStart",
                    new Vector3(startX + j * 1f, 0.026f, -TrackHalfZ - RoadWidth / 2f + 0.5f + i),
                    new Vector3(1f, 0.01f, 1f), white ? "Marka" : "Hitam");
            }
        }

        static void BuildSpeedBumps(Transform parent)
        {
            // Polisi tidur di lintasan utara - khas jalanan kita :)
            var group = new GameObject("PolisiTidur").transform;
            group.SetParent(parent);
            foreach (float x in new[] { -40f, 0f, 40f })
            {
                var bump = GameObject.CreatePrimitive(PrimitiveType.Cube);
                bump.name = "PolisiTidur";
                bump.transform.SetParent(group);
                bump.transform.position = new Vector3(x, 0.05f, TrackHalfZ);
                bump.transform.localScale = new Vector3(0.8f, 0.1f, RoadWidth);
                Paint(bump, "Kuning", new Color(0.95f, 0.8f, 0.1f));
            }
        }

        static void BuildCones(Transform parent)
        {
            // Slalom cone di lintasan timur. Cone punya Rigidbody: bisa ditabrak & terpental.
            var group = new GameObject("ConeSlalom").transform;
            group.SetParent(parent);
            int n = 0;
            for (float z = -TrackHalfZ + 25f; z < TrackHalfZ - 25f; z += 10f, n++)
            {
                float x = TrackHalfX + (n % 2 == 0 ? -2.5f : 2.5f);
                var cone = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                cone.name = "Cone";
                cone.transform.SetParent(group);
                cone.transform.position = new Vector3(x, 0.4f, z);
                cone.transform.localScale = new Vector3(0.4f, 0.4f, 0.4f);
                Paint(cone, "Oranye", new Color(1f, 0.45f, 0.05f));
                cone.AddComponent<Rigidbody>().mass = 5f;
            }
        }

        static void BuildBuildings(Transform parent)
        {
            var city = new GameObject("Gedung").transform;
            city.SetParent(parent);
            var rng = new System.Random(17); // seed tetap: kota selalu sama
            Color[] palette =
            {
                new Color(0.85f, 0.80f, 0.70f), new Color(0.75f, 0.55f, 0.45f),
                new Color(0.60f, 0.70f, 0.80f), new Color(0.90f, 0.90f, 0.85f),
                new Color(0.55f, 0.60f, 0.55f),
            };

            float outerX = TrackHalfX + RoadWidth / 2f + 8f;
            float outerZ = TrackHalfZ + RoadWidth / 2f + 8f;
            float innerX = TrackHalfX - RoadWidth / 2f - 8f;
            float innerZ = TrackHalfZ - RoadWidth / 2f - 8f;

            int idx = 0;
            // Deretan gedung di luar & di dalam lintasan utara/selatan.
            for (float x = -TrackHalfX; x <= TrackHalfX; x += 16f)
            {
                MakeBuilding(city, new Vector3(x, 0, outerZ + 4f), rng, palette, idx++);
                MakeBuilding(city, new Vector3(x, 0, -outerZ - 4f), rng, palette, idx++);
                if (Mathf.Abs(x) < innerX - 4f)
                {
                    MakeBuilding(city, new Vector3(x, 0, innerZ - 4f), rng, palette, idx++);
                    MakeBuilding(city, new Vector3(x, 0, -innerZ + 4f), rng, palette, idx++);
                }
            }
            // Deretan gedung di luar lintasan timur/barat.
            for (float z = -TrackHalfZ + 16f; z <= TrackHalfZ - 16f; z += 16f)
            {
                MakeBuilding(city, new Vector3(outerX + 4f, 0, z), rng, palette, idx++);
                MakeBuilding(city, new Vector3(-outerX - 4f, 0, z), rng, palette, idx++);
            }
        }

        static void MakeBuilding(Transform parent, Vector3 pos, System.Random rng, Color[] palette, int idx)
        {
            float w = 8f + (float)rng.NextDouble() * 5f;
            float d = 8f + (float)rng.NextDouble() * 5f;
            float h = 6f + (float)rng.NextDouble() * 22f;
            var b = GameObject.CreatePrimitive(PrimitiveType.Cube);
            b.name = "Gedung_" + idx;
            b.transform.SetParent(parent);
            b.transform.position = pos + Vector3.up * (h / 2f);
            b.transform.localScale = new Vector3(w, h, d);
            int c = rng.Next(palette.Length);
            Paint(b, "Gedung" + c, palette[c]);
        }

        // ------------------------------------------------------------------ Mobil

        static GameObject BuildCar(Vector3 position, Quaternion rotation, string carName = "Mobil_Pemain",
                                   string paintName = "CatMobil", Color? paint = null, bool player = true)
        {
            var car = new GameObject(carName);
            car.transform.SetPositionAndRotation(position, rotation);

            var rb = car.AddComponent<Rigidbody>();
            rb.mass = 1200f;

            // Badan mobil (collider ikut jadi bagian dari Rigidbody).
            var body = GameObject.CreatePrimitive(PrimitiveType.Cube);
            body.name = "Badan";
            body.transform.SetParent(car.transform, false);
            body.transform.localPosition = new Vector3(0f, 0.6f, 0f);
            body.transform.localScale = new Vector3(1.8f, 0.6f, 4.2f);
            Paint(body, paintName, paint ?? new Color(0.8f, 0.1f, 0.1f));

            var cabin = GameObject.CreatePrimitive(PrimitiveType.Cube);
            cabin.name = "Kabin";
            cabin.transform.SetParent(car.transform, false);
            cabin.transform.localPosition = new Vector3(0f, 1.15f, -0.3f);
            cabin.transform.localScale = new Vector3(1.6f, 0.5f, 2.2f);
            Paint(cabin, "Kaca", new Color(0.15f, 0.2f, 0.25f));

            // 4 roda: kiri-depan, kanan-depan, kiri-belakang, kanan-belakang.
            var wheels = new List<VehicleController.Wheel>
            {
                MakeWheel(car.transform, "Roda_KiriDepan", new Vector3(-0.85f, 0.4f, 1.35f), steer: true, drive: false),
                MakeWheel(car.transform, "Roda_KananDepan", new Vector3(0.85f, 0.4f, 1.35f), steer: true, drive: false),
                MakeWheel(car.transform, "Roda_KiriBelakang", new Vector3(-0.85f, 0.4f, -1.35f), steer: false, drive: true),
                MakeWheel(car.transform, "Roda_KananBelakang", new Vector3(0.85f, 0.4f, -1.35f), steer: false, drive: true),
            };

            var vc = car.AddComponent<VehicleController>();
            vc.wheels = wheels.ToArray();
            if (player)
            {
                car.AddComponent<PlayerVehicleInput>();
                car.AddComponent<VehicleHUD>().vehicle = vc;
            }
            EditorUtility.SetDirty(vc);
            return car;
        }

        static VehicleController.Wheel MakeWheel(Transform car, string name, Vector3 localPos, bool steer, bool drive)
        {
            // Roda fisika
            var colGo = new GameObject(name + "_Collider");
            colGo.transform.SetParent(car, false);
            colGo.transform.localPosition = localPos;
            var wc = colGo.AddComponent<WheelCollider>();
            wc.radius = 0.35f;
            wc.mass = 20f;
            wc.suspensionDistance = 0.25f;
            wc.suspensionSpring = new JointSpring { spring = 35000f, damper = 4500f, targetPosition = 0.5f };
            var side = wc.sidewaysFriction;
            side.stiffness = 1.3f;
            wc.sidewaysFriction = side;

            // Roda visual (pivot digerakkan VehicleController, mesh di-rotate 90 derajat)
            var pivot = new GameObject(name + "_Visual");
            pivot.transform.SetParent(car, false);
            pivot.transform.localPosition = localPos;

            var mesh = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            mesh.name = "Ban";
            Object.DestroyImmediate(mesh.GetComponent<Collider>()); // jangan bentrok dengan WheelCollider
            mesh.transform.SetParent(pivot.transform, false);
            mesh.transform.localRotation = Quaternion.Euler(0f, 0f, 90f);
            mesh.transform.localScale = new Vector3(0.7f, 0.12f, 0.7f);
            Paint(mesh, "Ban", new Color(0.08f, 0.08f, 0.08f));

            return new VehicleController.Wheel { collider = wc, visual = pivot.transform, steer = steer, drive = drive };
        }

        // ------------------------------------------------------------------ Balapan: checkpoint, gapura, ghost

        static float StartLineX => -TrackHalfX + 30f;

        // ------------------------------------------------------------------ AI: tepi jalan & rival hasil evolusi

        const string BrainPath = Root + "/AI/otak_terbaik.json";
        const string LabPath = Root + "/AI/otak_lab.json";
        const string LabContohPath = Root + "/AI/otak_lab_contoh.json";
        const string GasRemBrainPath = Root + "/AI/otak_gas_rem.json";
        // Otak hasil domain randomization (tools/evolusi/ketahanan.py): lolos di jauh lebih banyak variasi
        // fisika, jadi peluangnya lebih besar untuk tetap menyetir benar di fisika Unity yang berbeda.
        const string TangguhBrainPath = Root + "/AI/otak_tangguh.json";
        const string GasRemTangguhPath = Root + "/AI/otak_gas_rem_tangguh.json";
        // Pilihan utama (tools/evolusi/adaptif.py --tangguh): otak dengan sensor cuaca yang juga tahan
        // fisika meleset. Ia menyesuaikan diri saat hujan sendiri, jadi tidak ditukar.
        const string AdaptifTangguhPath = Root + "/AI/otak_adaptif_tangguh.json";
        const string GasRemAdaptifTangguhPath = Root + "/AI/otak_gas_rem_adaptif_tangguh.json";
        // Otak untuk jalan basah (tools/evolusi/hujan.py --latih), dipakai otomatis saat Cuaca = hujan (tombol C)
        const string SegalaCuacaPath = Root + "/AI/otak_segala_cuaca.json";
        const string GasRemSegalaCuacaPath = Root + "/AI/otak_gas_rem_segala_cuaca.json";
        const string RacingLinePath = Root + "/AI/garis_hibrida.json";

        static void BuildRoadEdges(Transform parent)
        {
            // Dinding trigger tak terlihat di tepi aspal: dilihat sensor AI, tidak ditabrak mobil.
            var g = new GameObject("TepiJalan_SensorAI").transform;
            g.SetParent(parent);
            float ox = TrackHalfX + RoadWidth / 2f, oz = TrackHalfZ + RoadWidth / 2f;   // tepi luar
            float ix = TrackHalfX - RoadWidth / 2f, iz = TrackHalfZ - RoadWidth / 2f;   // tepi dalam
            void Wall(string n, Vector3 center, Vector3 size)
            {
                var w = new GameObject(n);
                w.transform.SetParent(g);
                w.transform.position = center;
                var box = w.AddComponent<BoxCollider>();
                box.isTrigger = true;
                box.size = size;
                w.AddComponent<RoadEdge>();
            }
            const float h = 3f, t = 0.2f;
            Wall("Luar_Utara", new Vector3(0, h / 2, oz), new Vector3(ox * 2, h, t));
            Wall("Luar_Selatan", new Vector3(0, h / 2, -oz), new Vector3(ox * 2, h, t));
            Wall("Luar_Timur", new Vector3(ox, h / 2, 0), new Vector3(t, h, oz * 2));
            Wall("Luar_Barat", new Vector3(-ox, h / 2, 0), new Vector3(t, h, oz * 2));
            Wall("Dalam_Utara", new Vector3(0, h / 2, iz), new Vector3(ix * 2, h, t));
            Wall("Dalam_Selatan", new Vector3(0, h / 2, -iz), new Vector3(ix * 2, h, t));
            Wall("Dalam_Timur", new Vector3(ix, h / 2, 0), new Vector3(t, h, iz * 2));
            Wall("Dalam_Barat", new Vector3(-ix, h / 2, 0), new Vector3(t, h, iz * 2));
        }

        static void BuildEvolvedRival(RaceTrack track)
        {
            var brain = AssetDatabase.LoadAssetAtPath<TextAsset>(AdaptifTangguhPath);
            if (brain == null) brain = AssetDatabase.LoadAssetAtPath<TextAsset>(TangguhBrainPath);
            if (brain == null) brain = AssetDatabase.LoadAssetAtPath<TextAsset>(BrainPath);   // bukan '??': objek Unity punya "fake null"
            if (brain == null)
            {
                Debug.LogWarning($"[Jalanan Nusantara] Rival AI dilewati: taruh otak_terbaik.json di {BrainPath}");
                return;
            }
            // 10 m di belakang pemain, supaya start tidak bertabrakan. Sisi kiri jalur (z +3).
            var rival = BuildCar(new Vector3(-TrackHalfX + 15f, 1f, -TrackHalfZ + 3f), Quaternion.Euler(0f, 90f, 0f),
                                 "Rival_AI_Evolusi", "CatRival", new Color(0.1f, 0.65f, 0.3f), player: false);
            rival.AddComponent<LapTracker>().track = track;
            var evo = rival.AddComponent<EvolvedDriver>();
            evo.brainJson = brain;
            evo.brainJsonHujan = AssetDatabase.LoadAssetAtPath<TextAsset>(SegalaCuacaPath);

            var panel = track.gameObject.AddComponent<PanelRival>();
            panel.hijau = evo;
            panel.pilihanHijau = PilihanOtak(AdaptifTangguhPath, TangguhBrainPath, BrainPath, LabContohPath);
            var lab = AssetDatabase.LoadAssetAtPath<TextAsset>(LabPath);
            if (lab != null) panel.pilihanHijau[3] = lab;

            // Rival kedua (kuning): setir pure pursuit di garis hibrida + otak gas & rem
            var gasRem = AssetDatabase.LoadAssetAtPath<TextAsset>(GasRemAdaptifTangguhPath);
            if (gasRem == null) gasRem = AssetDatabase.LoadAssetAtPath<TextAsset>(GasRemTangguhPath);
            if (gasRem == null) gasRem = AssetDatabase.LoadAssetAtPath<TextAsset>(GasRemBrainPath);
            var line = AssetDatabase.LoadAssetAtPath<TextAsset>(RacingLinePath);
            if (gasRem == null || line == null)
            {
                Debug.LogWarning($"[Jalanan Nusantara] Rival gas & rem dilewati: butuh {GasRemBrainPath} dan {RacingLinePath} " +
                                 "(dibuat otomatis oleh tools/evolusi/gas_rem.py)");
                return;
            }
            var fast = BuildCar(new Vector3(-TrackHalfX + 15f, 1f, -TrackHalfZ - 3f), Quaternion.Euler(0f, 90f, 0f),
                                "Rival_AI_GasRem", "CatRivalCepat", new Color(0.95f, 0.65f, 0.0f), player: false);
            fast.AddComponent<LapTracker>().track = track;
            var driver = fast.AddComponent<EvolvedDriver>();
            driver.brainJson = gasRem;
            driver.brainJsonHujan = AssetDatabase.LoadAssetAtPath<TextAsset>(GasRemSegalaCuacaPath);
            driver.racingLine = line;
            panel.kuning = driver;
            panel.pilihanKuning = PilihanOtak(GasRemAdaptifTangguhPath, GasRemTangguhPath, GasRemBrainPath);
        }

        static TextAsset[] PilihanOtak(params string[] paths)
        {
            return System.Array.ConvertAll(paths, path => AssetDatabase.LoadAssetAtPath<TextAsset>(path));
        }

        static RaceTrack BuildRace(Transform parent, GameObject car)
        {
            var trackGo = new GameObject("Sirkuit_Checkpoint");
            trackGo.transform.SetParent(parent);
            var track = trackGo.AddComponent<RaceTrack>();

            float across = RoadWidth + 2f;
            // Urutan searah jalan: selatan (+X) -> timur (+Z) -> utara (-X) -> barat (-Z) -> finish.
            track.checkpoints = new[]
            {
                MakeCheckpoint(trackGo.transform, 0, new Vector3(StartLineX + 0.5f, 2f, -TrackHalfZ), new Vector3(1f, 4f, across)),
                MakeCheckpoint(trackGo.transform, 1, new Vector3(40f, 2f, -TrackHalfZ), new Vector3(1f, 4f, across)),
                MakeCheckpoint(trackGo.transform, 2, new Vector3(TrackHalfX, 2f, 0f), new Vector3(across, 4f, 1f)),
                MakeCheckpoint(trackGo.transform, 3, new Vector3(0f, 2f, TrackHalfZ), new Vector3(1f, 4f, across)),
                MakeCheckpoint(trackGo.transform, 4, new Vector3(-TrackHalfX, 2f, 0f), new Vector3(across, 4f, 1f)),
            };
            BuildGapura(trackGo.transform, new Vector3(StartLineX + 0.5f, 0f, -TrackHalfZ));

            var tracker = car.AddComponent<LapTracker>();
            tracker.track = track;
            var recorder = car.AddComponent<GhostRecorder>();
            car.AddComponent<RaceHUD>().tracker = tracker;

            var ghost = BuildGhost(car.transform);
            var player = ghost.AddComponent<GhostPlayer>();
            player.tracker = tracker;
            player.source = recorder;
            return track;
        }

        static Checkpoint MakeCheckpoint(Transform parent, int index, Vector3 pos, Vector3 size)
        {
            var go = new GameObject("Checkpoint_" + index);
            go.transform.SetParent(parent);
            go.transform.position = pos;
            var box = go.AddComponent<BoxCollider>();
            box.isTrigger = true;
            box.size = size;
            var cp = go.AddComponent<Checkpoint>();
            cp.index = index;

            if (index > 0)
            {
                // Tiang biru kecil di kedua tepi jalan sebagai penanda checkpoint.
                bool alongX = size.x < size.z;
                Vector3 side = alongX ? Vector3.forward : Vector3.right;
                foreach (float s in new[] { -1f, 1f })
                {
                    var pole = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                    pole.name = "Tiang";
                    Object.DestroyImmediate(pole.GetComponent<Collider>());
                    pole.transform.SetParent(go.transform);
                    pole.transform.position = new Vector3(pos.x, 1f, pos.z) + side * s * (RoadWidth / 2f + 0.6f);
                    pole.transform.localScale = new Vector3(0.25f, 1f, 0.25f);
                    Paint(pole, "Biru", new Color(0.1f, 0.45f, 1f));
                }
            }
            return cp;
        }

        static void BuildGapura(Transform parent, Vector3 basePos)
        {
            // Gapura merah-putih ala 17-an sebagai garis start/finish.
            var g = new GameObject("Gapura_Start").transform;
            g.SetParent(parent);
            float half = RoadWidth / 2f + 1.2f;
            foreach (float s in new[] { -1f, 1f })
            {
                var pillar = GameObject.CreatePrimitive(PrimitiveType.Cube);
                pillar.name = "Pilar";
                pillar.transform.SetParent(g);
                pillar.transform.position = basePos + new Vector3(0f, 3.5f, s * half);
                pillar.transform.localScale = new Vector3(1f, 7f, 1f);
                Paint(pillar, "Merah", new Color(0.85f, 0.08f, 0.1f));
            }
            var red = GameObject.CreatePrimitive(PrimitiveType.Cube);
            red.name = "Bendera_Merah";
            red.transform.SetParent(g);
            red.transform.position = basePos + new Vector3(0f, 7.6f, 0f);
            red.transform.localScale = new Vector3(0.6f, 1.2f, half * 2f + 1f);
            Paint(red, "Merah", new Color(0.85f, 0.08f, 0.1f));

            var white = GameObject.CreatePrimitive(PrimitiveType.Cube);
            white.name = "Bendera_Putih";
            white.transform.SetParent(g);
            white.transform.position = basePos + new Vector3(0f, 6.4f, 0f);
            white.transform.localScale = new Vector3(0.6f, 1.2f, half * 2f + 1f);
            Paint(white, "Marka", Color.white);
        }

        static GameObject BuildGhost(Transform car)
        {
            var ghost = new GameObject("Ghost_Terbaik");
            ghost.transform.SetPositionAndRotation(car.position, car.rotation);
            var mat = GetTransparentMaterial("Ghost", new Color(0.4f, 0.85f, 1f, 0.35f));

            void Part(string name, Vector3 localPos, Vector3 scale, PrimitiveType type, Quaternion rot)
            {
                var p = GameObject.CreatePrimitive(type);
                p.name = name;
                Object.DestroyImmediate(p.GetComponent<Collider>()); // ghost bisa ditembus
                p.transform.SetParent(ghost.transform, false);
                p.transform.localPosition = localPos;
                p.transform.localRotation = rot;
                p.transform.localScale = scale;
                var r = p.GetComponent<Renderer>();
                r.sharedMaterial = mat;
                r.shadowCastingMode = ShadowCastingMode.Off;
            }

            Part("Badan", new Vector3(0f, 0.6f, 0f), new Vector3(1.8f, 0.6f, 4.2f), PrimitiveType.Cube, Quaternion.identity);
            Part("Kabin", new Vector3(0f, 1.15f, -0.3f), new Vector3(1.6f, 0.5f, 2.2f), PrimitiveType.Cube, Quaternion.identity);
            var wheelRot = Quaternion.Euler(0f, 0f, 90f);
            foreach (var wp in new[] { new Vector3(-0.85f, 0.3f, 1.35f), new Vector3(0.85f, 0.3f, 1.35f),
                                       new Vector3(-0.85f, 0.3f, -1.35f), new Vector3(0.85f, 0.3f, -1.35f) })
                Part("Ban", wp, new Vector3(0.7f, 0.12f, 0.7f), PrimitiveType.Cylinder, wheelRot);

            return ghost;
        }

        static void SetupCamera(GameObject car)
        {
            var cam = Camera.main;
            if (cam == null) cam = new GameObject("Main Camera") { tag = "MainCamera" }.AddComponent<Camera>();
            cam.farClipPlane = 1000f;
            cam.transform.position = car.transform.position - car.transform.forward * 7f + Vector3.up * 3f;
            cam.transform.LookAt(car.transform.position + Vector3.up);
            var follow = cam.gameObject.AddComponent<CameraFollow>();
            follow.target = car.transform;
        }

        // ------------------------------------------------------------------ Helper

        static void Strip(Transform parent, string name, Vector3 pos, Vector3 scale, string matName)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = name;
            Object.DestroyImmediate(go.GetComponent<Collider>());
            go.transform.SetParent(parent);
            go.transform.position = pos;
            go.transform.localScale = scale;
            Color c = matName == "Aspal" ? new Color(0.22f, 0.22f, 0.24f)
                    : matName == "Hitam" ? Color.black
                    : Color.white;
            Paint(go, matName, c);
        }

        static void Paint(GameObject go, string matName, Color color)
        {
            go.GetComponent<Renderer>().sharedMaterial = GetMaterial(matName, color);
        }

        static Shader ShaderLit(bool urp)
        {
            var shader = Shader.Find(urp ? "Universal Render Pipeline/Lit" : "Standard");
            if (shader == null && urp) shader = Shader.Find("Standard");
            if (shader == null) throw new System.InvalidOperationException("Shader Lit tidak ditemukan. Periksa template Universal 3D.");
            return shader;
        }

        static Material GetMaterial(string name, Color color)
        {
            if (mats.TryGetValue(name, out var cached)) return cached;

            string path = $"{MatFolder}/{name}.mat";
            var mat = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (mat == null)
            {
                bool urp = GraphicsSettings.currentRenderPipeline != null;
                mat = new Material(ShaderLit(urp));
                AssetDatabase.CreateAsset(mat, path);
            }
            mat.color = color;
            EditorUtility.SetDirty(mat);
            mats[name] = mat;
            return mat;
        }

        static Material GetTransparentMaterial(string name, Color color)
        {
            if (mats.TryGetValue(name, out var cached)) return cached;

            string path = $"{MatFolder}/{name}.mat";
            var mat = AssetDatabase.LoadAssetAtPath<Material>(path);
            bool urp = GraphicsSettings.currentRenderPipeline != null;
            if (mat == null)
            {
                mat = new Material(ShaderLit(urp));
                AssetDatabase.CreateAsset(mat, path);
            }

            if (urp)
            {
                mat.SetFloat("_Surface", 1f);   // Transparent
                mat.SetFloat("_Blend", 0f);     // Alpha
                mat.SetOverrideTag("RenderType", "Transparent");
                mat.SetFloat("_SrcBlend", (float)BlendMode.SrcAlpha);
                mat.SetFloat("_DstBlend", (float)BlendMode.OneMinusSrcAlpha);
                mat.SetFloat("_SrcBlendAlpha", (float)BlendMode.One);
                mat.SetFloat("_DstBlendAlpha", (float)BlendMode.OneMinusSrcAlpha);
                mat.SetFloat("_ZWrite", 0f);
                mat.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            }
            else
            {
                mat.SetFloat("_Mode", 3f);      // Standard shader: Transparent
                mat.SetInt("_SrcBlend", (int)BlendMode.One);
                mat.SetInt("_DstBlend", (int)BlendMode.OneMinusSrcAlpha);
                mat.SetInt("_ZWrite", 0);
                mat.DisableKeyword("_ALPHATEST_ON");
                mat.DisableKeyword("_ALPHABLEND_ON");
                mat.EnableKeyword("_ALPHAPREMULTIPLY_ON");
            }
            mat.renderQueue = (int)RenderQueue.Transparent;
            mat.color = color;
            EditorUtility.SetDirty(mat);
            mats[name] = mat;
            return mat;
        }

        static void EnsureFolder(string parent, string child)
        {
            if (!AssetDatabase.IsValidFolder(parent))
            {
                int slash = parent.LastIndexOf('/');
                EnsureFolder(parent.Substring(0, slash), parent.Substring(slash + 1));
            }
            if (!AssetDatabase.IsValidFolder(parent + "/" + child))
                AssetDatabase.CreateFolder(parent, child);
        }
    }
}
