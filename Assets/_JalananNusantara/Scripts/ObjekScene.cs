using UnityEngine;

namespace JalananNusantara
{
    internal static class ObjekScene
    {
        // Ketiga pemanggil tidak membutuhkan urutan berdasarkan ID objek.
        internal static T[] Aktif<T>() where T : Object
        {
#if UNITY_6000_7_OR_NEWER
            return Object.FindObjectsByType<T>();
#else
            return Object.FindObjectsByType<T>(FindObjectsSortMode.None);
#endif
        }
    }
}
