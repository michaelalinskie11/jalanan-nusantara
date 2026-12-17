using UnityEngine;

namespace JalananNusantara
{
    /// <summary>
    /// Fisika mobil berbasis WheelCollider.
    ///
    /// PENTING (untuk Tahap 2 / AI): script ini TIDAK membaca keyboard.
    /// Ia hanya menerima perintah lewat SetInput(). Pemain (PlayerVehicleInput)
    /// dan nanti agen AI (ML-Agents) sama-sama "menyetir" lewat fungsi yang sama.
    /// </summary>
    [RequireComponent(typeof(Rigidbody))]
    public class VehicleController : MonoBehaviour
    {
        [System.Serializable]
        public class Wheel
        {
            public WheelCollider collider;
            public Transform visual;
            public bool steer;   // roda depan: belok
            public bool drive;   // roda penggerak: dapat torsi mesin
        }

        [Header("Roda")]
        public Wheel[] wheels;

        [Header("Mesin & Rem")]
        public float maxMotorTorque = 1500f;
        public float maxBrakeTorque = 3000f;
        public float handbrakeTorque = 5000f;
        public float maxSpeedKmh = 120f;
        public float maxReverseSpeedKmh = 30f;

        [Header("Kemudi")]
        public float maxSteerAngle = 30f;
        [Tooltip("Sudut belok dikali nilai ini saat kecepatan maksimum (biar tidak oleng di kecepatan tinggi).")]
        [Range(0.1f, 1f)] public float highSpeedSteerFactor = 0.4f;

        [Header("Stabilitas")]
        public Vector3 centerOfMassOffset = new Vector3(0f, -0.4f, 0f);
        public float downforce = 30f;

        // Nilai input saat ini (dibaca HUD / AI observation)
        public float Throttle { get; private set; }   // -1 (mundur) .. 1 (maju)
        public float Steer { get; private set; }      // -1 (kiri) .. 1 (kanan)
        public bool Handbrake { get; private set; }

        public Rigidbody Body { get; private set; }

        Vector3 spawnPosition;
        Quaternion spawnRotation;

        public Vector3 Velocity
        {
#if UNITY_6000_0_OR_NEWER
            get => Body.linearVelocity;
#else
            get => Body.velocity;
#endif
        }

        /// <summary>Kecepatan maju (+) / mundur (-) dalam m/s.</summary>
        public float ForwardSpeed => Vector3.Dot(Velocity, transform.forward);
        public float SpeedKmh => Velocity.magnitude * 3.6f;

        void Awake()
        {
            Body = GetComponent<Rigidbody>();
            Body.interpolation = RigidbodyInterpolation.Interpolate;
            spawnPosition = transform.position;
            spawnRotation = transform.rotation;
        }

        float[] baseForwardStiffness, baseSideStiffness;

        /// <summary>Pengali grip ban (1 = kering, ~0.7 = aspal basah). Dipakai Cuaca.cs untuk mode hujan.</summary>
        public float GripMultiplier { get; private set; } = 1f;

        public void SetGrip(float multiplier)
        {
            if (wheels == null) return;
            if (baseForwardStiffness == null)
            {
                baseForwardStiffness = new float[wheels.Length];
                baseSideStiffness = new float[wheels.Length];
                for (int i = 0; i < wheels.Length; i++)
                {
                    baseForwardStiffness[i] = wheels[i].collider.forwardFriction.stiffness;
                    baseSideStiffness[i] = wheels[i].collider.sidewaysFriction.stiffness;
                }
            }
            GripMultiplier = multiplier;
            for (int i = 0; i < wheels.Length; i++)
            {
                var wc = wheels[i].collider;
                var f = wc.forwardFriction; f.stiffness = baseForwardStiffness[i] * multiplier; wc.forwardFriction = f;
                var s = wc.sidewaysFriction; s.stiffness = baseSideStiffness[i] * multiplier; wc.sidewaysFriction = s;
            }
        }

        void Start()
        {
            // Turunkan titik berat supaya mobil tidak gampang terguling.
            Body.centerOfMass += centerOfMassOffset;

            // Mengurangi getaran WheelCollider di kecepatan rendah.
            if (wheels != null && wheels.Length > 0 && wheels[0].collider != null)
                wheels[0].collider.ConfigureVehicleSubsteps(5f, 12, 15);
        }

        /// <summary>Satu-satunya pintu untuk menyetir mobil (pemain maupun AI).</summary>
        public void SetInput(float throttle, float steer, bool handbrake)
        {
            Throttle = Mathf.Clamp(throttle, -1f, 1f);
            Steer = Mathf.Clamp(steer, -1f, 1f);
            Handbrake = handbrake;
        }

        void FixedUpdate()
        {
            float speed = ForwardSpeed;
            float speedKmh = Mathf.Abs(speed) * 3.6f;

            // Kalau input berlawanan arah gerak -> itu rem, bukan gas.
            bool braking = (Throttle > 0.05f && speed < -1f) || (Throttle < -0.05f && speed > 1f);

            float motor = 0f;
            float brake = 0f;

            if (braking)
            {
                brake = Mathf.Abs(Throttle) * maxBrakeTorque;
            }
            else
            {
                float limit = Throttle >= 0f ? maxSpeedKmh : maxReverseSpeedKmh;
                if (speedKmh < limit)
                    motor = Throttle * maxMotorTorque;
            }

            float speedFactor = Mathf.Clamp01(speedKmh / maxSpeedKmh);
            float steerAngle = Steer * maxSteerAngle * Mathf.Lerp(1f, highSpeedSteerFactor, speedFactor);

            foreach (var w in wheels)
            {
                if (w.collider == null) continue;

                if (w.steer) w.collider.steerAngle = steerAngle;
                w.collider.motorTorque = w.drive ? motor : 0f;

                float b = brake;
                if (Handbrake && !w.steer) b = handbrakeTorque; // rem tangan di roda belakang
                w.collider.brakeTorque = b;
            }

            // Downforce: makin cepat, makin "nempel" ke jalan.
            Body.AddForce(-transform.up * downforce * Velocity.magnitude);
        }

        void Update()
        {
            // Samakan posisi/rotasi roda visual dengan roda fisika.
            foreach (var w in wheels)
            {
                if (w.collider == null || w.visual == null) continue;
                w.collider.GetWorldPose(out Vector3 pos, out Quaternion rot);
                w.visual.SetPositionAndRotation(pos, rot);
            }
        }

        /// <summary>Dipanggil setiap mobil dikembalikan ke titik start (lap timer ikut reset).</summary>
        public event System.Action Respawned;

        /// <summary>Kembalikan mobil ke titik awal (dipakai tombol R, dan nanti tiap episode AI).</summary>
        public void ResetToSpawn()
        {
            ResetTo(spawnPosition, spawnRotation);
            Respawned?.Invoke();
        }

        /// <summary>Tegakkan mobil di posisinya sekarang (kalau terguling).</summary>
        public void Flip()
        {
            var yaw = Quaternion.Euler(0f, transform.eulerAngles.y, 0f);
            ResetTo(transform.position + Vector3.up * 1f, yaw);
        }

        public void ResetTo(Vector3 position, Quaternion rotation)
        {
#if UNITY_6000_0_OR_NEWER
            Body.linearVelocity = Vector3.zero;
#else
            Body.velocity = Vector3.zero;
#endif
            Body.angularVelocity = Vector3.zero;
            Body.position = position;
            Body.rotation = rotation;
            transform.SetPositionAndRotation(position, rotation);
            SetInput(0f, 0f, false);
        }
    }
}
