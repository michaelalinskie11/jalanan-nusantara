using UnityEngine;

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

        void LateUpdate()
        {
            if (target == null) return;

            // Hanya ikuti arah hadap horizontal, supaya kamera tidak ikut miring/berguling.
            Vector3 flatForward = Vector3.ProjectOnPlane(target.forward, Vector3.up);
            if (flatForward.sqrMagnitude < 0.001f) flatForward = transform.forward;
            flatForward.Normalize();

            Vector3 desired = target.position - flatForward * distance + Vector3.up * height;
            transform.position = Vector3.Lerp(transform.position, desired, positionSmooth * Time.deltaTime);

            Quaternion look = Quaternion.LookRotation(target.position + Vector3.up * lookAtHeight - transform.position);
            transform.rotation = Quaternion.Slerp(transform.rotation, look, rotationSmooth * Time.deltaTime);
        }
    }
}
