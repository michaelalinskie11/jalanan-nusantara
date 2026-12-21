using UnityEngine;

namespace JalananNusantara
{
    [RequireComponent(typeof(VehicleController))]
    public sealed class LampuRem : MonoBehaviour
    {
        public Renderer[] lensa;
        VehicleController kendaraan;

        void Awake() => kendaraan = GetComponent<VehicleController>();

        void LateUpdate() => Sinkronkan();

        public void Sinkronkan()
        {
            // Torsi roda meliputi rem tangan dan membedakan rem dari gas mundur.
            bool aktif = false;
            foreach (var roda in kendaraan.wheels)
            {
                if (roda.collider != null && roda.collider.brakeTorque > 0f)
                {
                    aktif = true;
                    break;
                }
            }
            Tampilkan(aktif);
        }

        void OnDisable() => Tampilkan(false);

        void Tampilkan(bool aktif)
        {
            if (lensa == null) return;
            foreach (var lampu in lensa)
                if (lampu != null && lampu.enabled != aktif) lampu.enabled = aktif;
        }
    }
}
