using UnityEngine;

namespace JalananNusantara
{
    /// <summary>
    /// Gerbang tak terlihat di jalan. Saat mobil melewatinya, LapTracker di mobil diberi tahu.
    /// Checkpoint index 0 = garis start/finish.
    /// </summary>
    [RequireComponent(typeof(BoxCollider))]
    public class Checkpoint : MonoBehaviour
    {
        public int index;

        void Reset() => GetComponent<BoxCollider>().isTrigger = true;

        void OnTriggerEnter(Collider other)
        {
            var rb = other.attachedRigidbody;
            if (rb == null) return;
            var tracker = rb.GetComponent<LapTracker>();
            if (tracker != null) tracker.OnCheckpoint(this);
        }
    }
}
