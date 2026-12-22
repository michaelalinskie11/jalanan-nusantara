using UnityEngine;
#if ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem;
#endif

namespace JalananNusantara
{
    /// <summary>Kamera orang ketiga yang mengikuti mobil dengan halus.</summary>
    public class CameraFollow : MonoBehaviour
    {
        public Transform target;
        public float distance = 7f;
        public float height = 2.8f;
        public float lookAtHeight = 1f;
        public float positionSmooth = 6f;
        public float rotationSmooth = 8f;
        public Transform setir;
        public VehicleController kendaraan;
        public Renderer[] segmenLaju;
        int maskerLaju = -1;
        bool kabin, pindah;

        public void TampilkanLaju(float kmh)
        {
            if (segmenLaju == null || segmenLaju.Length != 21) return;
            int baru = AngkaLaju.Masker(kmh);
            if (baru == maskerLaju) return;
            for (int i = 0; i < segmenLaju.Length; i++)
            {
                int bit = 1 << i;
                if (((baru ^ maskerLaju) & bit) != 0 || maskerLaju == -1)
                    segmenLaju[i].enabled = (baru & bit) != 0;
            }
            maskerLaju = baru;
        }

        void Update()
        {
            if (setir == null || kendaraan == null) return;
#if ENABLE_INPUT_SYSTEM
            bool tekan = Keyboard.current != null && Keyboard.current.vKey.wasPressedThisFrame;
#else
            bool tekan = Input.GetKeyDown(KeyCode.V);
#endif
            if (tekan)
            {
                kabin = !kabin;
                pindah = true;
            }
        }

        void LateUpdate()
        {
            if (target == null) return;
            if (setir != null && kendaraan != null)
            {
                setir.localRotation = Quaternion.Euler(0,0,-135f*kendaraan.Steer);
                TampilkanLaju(kendaraan.SpeedKmh);
                if (kabin)
                {
                    transform.SetPositionAndRotation(target.TransformPoint(.39f,1.27f,-.24f),
                        target.rotation * Quaternion.Euler(7f,0,0));
                    return;
                }
            }

            // Hanya ikuti arah hadap horizontal, supaya kamera tidak ikut miring/berguling.
            Vector3 flatForward = Vector3.ProjectOnPlane(target.forward, Vector3.up);
            if (flatForward.sqrMagnitude < 0.001f) flatForward = transform.forward;
            flatForward.Normalize();

            Vector3 desired = target.position - flatForward * distance + Vector3.up * height;
            if (pindah)
            {
                transform.position = desired;
                transform.LookAt(target.position + Vector3.up * lookAtHeight);
                pindah = false;
                return;
            }
            transform.position = Vector3.Lerp(transform.position, desired, positionSmooth * Time.deltaTime);

            Quaternion look = Quaternion.LookRotation(target.position + Vector3.up * lookAtHeight - transform.position);
            transform.rotation = Quaternion.Slerp(transform.rotation, look, rotationSmooth * Time.deltaTime);
        }
    }
}
