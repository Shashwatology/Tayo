import CoreAudio
import Foundation

func virtualInputSummary(_ readings: [Bool?]) -> Bool? {
    if readings.contains(where: { $0 == true }) { return true }
    return readings.contains(where: { $0 == nil }) ? nil : false
}

private func property(_ selector: AudioObjectPropertySelector, _ scope: AudioObjectPropertyScope) -> AudioObjectPropertyAddress {
    AudioObjectPropertyAddress(mSelector: selector, mScope: scope, mElement: 0)
}

// Core Audio metadata only. No stream is opened and no input samples are requested.
func virtualInputAvailable() -> Bool? {
    var devicesProperty = property(kAudioHardwarePropertyDevices, kAudioObjectPropertyScopeGlobal)
    var bytes: UInt32 = 0
    let system = AudioObjectID(kAudioObjectSystemObject)
    guard AudioObjectGetPropertyDataSize(system, &devicesProperty, 0, nil, &bytes) == noErr else { return nil }
    let stride = MemoryLayout<AudioDeviceID>.stride
    guard Int(bytes) % stride == 0 else { return nil }
    if bytes == 0 { return false }
    var devices = Array(repeating: AudioDeviceID(0), count: Int(bytes) / stride)
    let read = devices.withUnsafeMutableBytes { buffer in
        AudioObjectGetPropertyData(system, &devicesProperty, 0, nil, &bytes, buffer.baseAddress!)
    }
    guard read == noErr, Int(bytes) % stride == 0 else { return nil }
    var readings: [Bool?] = []
    for device in devices.prefix(Int(bytes) / stride) {
        var streams = property(kAudioDevicePropertyStreams, kAudioObjectPropertyScopeInput)
        var streamBytes: UInt32 = 0
        if AudioObjectGetPropertyDataSize(device, &streams, 0, nil, &streamBytes) != noErr {
            readings.append(nil)
            continue
        }
        if streamBytes == 0 { continue }
        var transport = property(kAudioDevicePropertyTransportType, kAudioObjectPropertyScopeGlobal)
        var value: UInt32 = 0
        var size = UInt32(MemoryLayout<UInt32>.size)
        if AudioObjectGetPropertyData(device, &transport, 0, nil, &size, &value) == noErr && size == UInt32(MemoryLayout<UInt32>.size) {
            readings.append(value == kAudioDeviceTransportTypeVirtual)
        } else {
            readings.append(nil)
        }
    }
    return virtualInputSummary(readings)
}

func observationFields(_ input: Bool?) -> [String: Any] {
    let available: Any = input.map { NSNumber(value: $0) as Any } ?? NSNull()
    // The legacy macOS window sharing state cannot verify current capture protection.
    return ["protectedWindows": NSNull(), "virtualInputPresent": available]
}
