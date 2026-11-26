using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;

internal sealed class Observations {
    public int? protectedWindows { get; set; }
    public bool? virtualInputPresent { get; set; }

    private delegate bool WindowCallback(IntPtr hwnd, IntPtr unused);
    [DllImport("user32.dll")] private static extern bool EnumWindows(WindowCallback callback, IntPtr unused);
    [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern bool GetWindowDisplayAffinity(IntPtr hwnd, out uint affinity);

    // WAVEINCAPSW from mmeapi.h. The legacy input-device API can truncate product names.
    [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
    private struct InputCaps {
        public ushort manufacturer, product;
        public uint driverVersion;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst=32)] public string name;
        public uint formats;
        public ushort channels, reserved;
    }
    [DllImport("winmm.dll")] private static extern uint waveInGetNumDevs();
    [DllImport("winmm.dll", CharSet=CharSet.Unicode, ExactSpelling=true)]
    private static extern uint waveInGetDevCapsW(UIntPtr device, out InputCaps caps, uint size);

    internal static int? CountProtected(IEnumerable<uint?> readings) {
        int? count = null;
        foreach (var affinity in readings) {
            if (!affinity.HasValue) continue;
            if (!count.HasValue) count = 0;
            if (affinity.Value == 1 || affinity.Value == 0x11) count++;
        }
        return count;
    }

    // Device names are used in memory only. Only the final nullable Boolean leaves this method.
    internal static bool? KnownVirtualInput(IEnumerable<string> inputs) {
        bool complete = true;
        string[] markers = {"VB-Audio", "VoiceMeeter", "Virtual Audio Cable"};
        foreach (var name in inputs) {
            if (String.IsNullOrWhiteSpace(name)) { complete = false; continue; }
            if (markers.Any(m => name.IndexOf(m, StringComparison.OrdinalIgnoreCase) >= 0)) return true;
        }
        return complete ? (bool?)false : null;
    }

    private static int? ReadWindows() {
        var readings = new List<uint?>();
        var enumerated = EnumWindows(delegate(IntPtr hwnd, IntPtr unused) {
            if (IsWindowVisible(hwnd)) {
                uint affinity;
                readings.Add(GetWindowDisplayAffinity(hwnd, out affinity) ? (uint?)affinity : null);
            }
            return true;
        }, IntPtr.Zero);
        return enumerated ? CountProtected(readings) : null;
    }

    private static IEnumerable<string> ReadInputNames() {
        uint count = waveInGetNumDevs();
        for (uint id = 0; id < count; id++) {
            InputCaps caps;
            var result = waveInGetDevCapsW(new UIntPtr(id), out caps, (uint)Marshal.SizeOf(typeof(InputCaps)));
            yield return result == 0 ? caps.name : null;
        }
    }

    internal static Observations Read() {
        var values = new Observations();
        try { values.protectedWindows = ReadWindows(); }
        catch (EntryPointNotFoundException) {}
        catch (DllNotFoundException) {}
        try { values.virtualInputPresent = KnownVirtualInput(ReadInputNames()); }
        catch (EntryPointNotFoundException) {}
        catch (DllNotFoundException) {}
        return values;
    }
}
