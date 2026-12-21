using System.Collections.Generic;
using UnityEditor;
using UnityEngine;

namespace JalananNusantara.EditorTools
{
    public static partial class Tahap1SceneBuilder
    {
        static void PelekKota(VehicleController mobil)
        {
            EnsureFolder(Root, "Meshes");
            const string path = Root + "/Meshes/PelekKota.asset";
            var mesh = AssetDatabase.LoadAssetAtPath<Mesh>(path);
            if (mesh == null)
            {
                mesh = new Mesh { name = "PelekKota" };
                AssetDatabase.CreateAsset(mesh, path);
            }
            BentukPelek(mesh);
            EditorUtility.SetDirty(mesh);
            var perak = GetMaterial("Kota_Pelek", new Color(.72f,.75f,.78f));
            perak.SetFloat("_Metallic", .68f);
            perak.SetFloat(perak.HasProperty("_Smoothness") ? "_Smoothness" : "_Glossiness", .57f);
            var grafit = GetMaterial("Kota_Cakram", new Color(.18f,.20f,.23f));
            foreach (var roda in mobil.wheels)
            {
                // Sumbu Z mesh menghadap keluar. Posisi mengikuti lebar ban visual.
                var ban = roda.visual.Find("Ban");
                float sisi = Mathf.Sign(roda.collider.transform.localPosition.x);
                var pelek = new GameObject("Pelek");
                pelek.transform.SetParent(roda.visual, false);
                pelek.transform.localPosition = Vector3.right * (sisi * ban.localScale.y);
                pelek.transform.localRotation = Quaternion.Euler(0, 90f*sisi, 0);
                pelek.AddComponent<MeshFilter>().sharedMesh = mesh;
                pelek.AddComponent<MeshRenderer>().sharedMaterials = new[] { perak, grafit };
            }
        }

        static void BentukPelek(Mesh mesh)
        {
            var titik = new List<Vector3>();
            var logam = new List<int>();
            var gelap = new List<int>();
            Vector3 Polar(float r, float sudut, float z)
            {
                float a = sudut * Mathf.Deg2Rad;
                return new Vector3(r*Mathf.Cos(a), r*Mathf.Sin(a), z);
            }
            void Panel(List<int> indeks, Vector3 a, Vector3 b, Vector3 c, Vector3 d)
            {
                int n = titik.Count;
                titik.AddRange(new[] { a,b,c,d });
                indeks.AddRange(new[] { n,n+1,n+2,n,n+2,n+3 });
            }
            // Profil dari pusat ke bibir pelek, ukuran dalam meter.
            void Cincin(List<int> indeks, float r, float z, float luar, float tinggi)
            {
                for (int i=0;i<48;i++)
                {
                    float a=i*7.5f, b=(i+1)*7.5f;
                    Panel(indeks,Polar(r,a,z),Polar(luar,a,tinggi),Polar(luar,b,tinggi),Polar(r,b,z));
                }
            }
            Cincin(gelap,.045f,.003f,.207f,.003f);
            Cincin(logam,.207f,.003f,.214f,.018f);
            Cincin(logam,.214f,.018f,.226f,.018f);
            Cincin(logam,.226f,.018f,.233f,0);
            Cincin(logam,.038f,.027f,.061f,.020f);
            Cincin(logam,.061f,.020f,.064f,.003f);
            for (int i=0;i<8;i++)
            {
                float a=45f*i;
                var dalamA=Polar(.059f,a-12,.019f);
                var dalamB=Polar(.059f,a+12,.019f);
                var luarA=Polar(.213f,a+1,.014f);
                var luarB=Polar(.213f,a+9,.014f);
                Panel(logam,dalamA,luarA,luarB,dalamB);
                Vector3 Turun(Vector3 p) => new Vector3(p.x,p.y,.003f);
                Panel(gelap,dalamA,Turun(dalamA),Turun(luarA),luarA);
                Panel(gelap,luarB,Turun(luarB),Turun(dalamB),dalamB);
            }
            // Tutup tengah memakai 48 segmen yang sama dengan cincin di sekelilingnya.
            int pusat=titik.Count;
            titik.Add(Polar(0,0,.027f));
            for (int i=0;i<48;i++) titik.Add(Polar(.038f,i*7.5f,.027f));
            for (int i=0;i<48;i++)
                gelap.AddRange(new[] { pusat,pusat+1+i,pusat+1+(i+1)%48 });
            mesh.Clear();
            mesh.SetVertices(titik);
            mesh.subMeshCount=2;
            mesh.SetTriangles(logam,0);
            mesh.SetTriangles(gelap,1);
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();
        }
    }
}
