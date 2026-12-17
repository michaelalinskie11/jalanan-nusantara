using UnityEngine;
#if ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem;
#endif

namespace JalananNusantara
{
    /// <summary>
    /// Membaca keyboard / gamepad lalu mengirimkannya ke VehicleController.
    /// Mendukung Input System baru (default Unity 6) maupun Input Manager lama.
    ///
    /// Kontrol:
    ///   W / panah atas    = gas
    ///   S / panah bawah   = rem / mundur
    ///   A, D / panah      = belok
    ///   Spasi             = rem tangan
    ///   R                 = balik ke garis start
    ///   F                 = tegakkan mobil (kalau terguling)
    /// </summary>
    [RequireComponent(typeof(VehicleController))]
    public class PlayerVehicleInput : MonoBehaviour
    {
        [Tooltip("Seberapa cepat setir berputar (keyboard itu digital, jadi dihaluskan).")]
        public float steerSpeed = 3f;

        VehicleController vehicle;
        float smoothSteer;

        void Awake() => vehicle = GetComponent<VehicleController>();

        void Update()
        {
            float throttle = 0f, steer = 0f;
            bool handbrake = false, reset = false, flip = false;

#if ENABLE_INPUT_SYSTEM
            var kb = Keyboard.current;
            if (kb != null)
            {
                if (kb.wKey.isPressed || kb.upArrowKey.isPressed) throttle += 1f;
                if (kb.sKey.isPressed || kb.downArrowKey.isPressed) throttle -= 1f;
                if (kb.dKey.isPressed || kb.rightArrowKey.isPressed) steer += 1f;
                if (kb.aKey.isPressed || kb.leftArrowKey.isPressed) steer -= 1f;
                handbrake = kb.spaceKey.isPressed;
                reset = kb.rKey.wasPressedThisFrame;
                flip = kb.fKey.wasPressedThisFrame;
            }

            var pad = Gamepad.current;
            if (pad != null)
            {
                throttle += pad.rightTrigger.ReadValue() - pad.leftTrigger.ReadValue();
                steer += pad.leftStick.ReadValue().x;
                handbrake |= pad.buttonSouth.isPressed;
                reset |= pad.selectButton.wasPressedThisFrame;
                flip |= pad.buttonNorth.wasPressedThisFrame;
            }
#else
            throttle = Input.GetAxisRaw("Vertical");
            steer = Input.GetAxisRaw("Horizontal");
            handbrake = Input.GetKey(KeyCode.Space);
            reset = Input.GetKeyDown(KeyCode.R);
            flip = Input.GetKeyDown(KeyCode.F);
#endif

            steer = Mathf.Clamp(steer, -1f, 1f);
            smoothSteer = Mathf.MoveTowards(smoothSteer, steer, steerSpeed * Time.deltaTime);

            vehicle.SetInput(throttle, smoothSteer, handbrake);

            if (reset) { vehicle.ResetToSpawn(); smoothSteer = 0f; }
            if (flip) vehicle.Flip();
        }
    }
}
