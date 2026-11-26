import AppKit
import Foundation

let known = ["Cluely", "Interview Coder", "ParakeetAI", "Final Round AI", "LockedIn AI"]
func matches(_ names: [String]) -> [String] {
    let active = Set(names.map { $0.lowercased() })
    return known.filter { active.contains($0.lowercased()) }.sorted()
}
if CommandLine.arguments.contains("--self-test") {
    let works = matches(["TextEdit", "cluely", "CLUELY"]) == ["Cluely"]
        && virtualInputSummary([false, nil, true]) == true
        && virtualInputSummary([false, nil]) == nil
        && virtualInputSummary([false]) == false
        && observationFields(nil)["protectedWindows"] is NSNull
        && observationFields(nil)["virtualInputPresent"] is NSNull
    exit(works ? 0 : 1)
}

final class Preflight: NSObject, NSApplicationDelegate {
    private let panel = NSWindow(contentRect: NSMakeRect(0,0,600,410), styleMask: [.titled,.closable,.miniaturizable], backing: .buffered, defer: false)
    private let status = NSTextField(wrappingLabelWithString: "Waiting for your consent.")
    private let run = NSButton(title: "Agree and check", target: nil, action: nil)
    private let save = NSButton(title: "Export report", target: nil, action: nil)
    private let extra = NSButton(checkboxWithTitle: "Include virtual input availability", target: nil, action: nil)
    private var timer: Timer?
    private var report: Data?

    func applicationDidFinishLaunching(_ notification: Notification) {
        panel.title = "Tayo | InterviewShield"
        let heading = NSTextField(labelWithString: "Interview preflight")
        heading.font = NSFont(name:"Georgia",size:28)
        let note = NSTextField(wrappingLabelWithString: "Every 10 seconds, check running app names against the Tayo list. Your local report contains matched list entries, platform and scan time. Choose when to export and share it.")
        let limits = NSTextField(wrappingLabelWithString: "Optionally report whether Core Audio marks an available input as virtual. The capture-protected window count is unknown on macOS. Device availability is advisory. The report contains no device names, window titles or media.")
        let stack = NSStackView(views: [heading, note, extra, limits, status, run, save])
        stack.orientation = .vertical; stack.alignment = .leading; stack.spacing = 14
        stack.frame = NSRect(x:25,y:25,width:550,height:360)
        note.preferredMaxLayoutWidth = 540; limits.preferredMaxLayoutWidth = 540; status.preferredMaxLayoutWidth = 540
        run.target = self; run.action = #selector(toggle)
        save.target = self; save.action = #selector(export); save.isEnabled = false
        panel.contentView?.addSubview(stack); panel.center(); panel.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool { true }
    @objc func toggle() {
        if timer != nil {
            timer?.invalidate(); timer = nil; report = nil; save.isEnabled = false; extra.isEnabled = true
            status.stringValue = "Check stopped."; run.title = "Agree and check"; return
        }
        extra.isEnabled = false
        scan()
        timer = Timer.scheduledTimer(withTimeInterval:10,repeats:true) { [weak self] _ in self?.scan() }
        run.title = "Stop checking"
    }
    func scan() {
        let found = matches(NSWorkspace.shared.runningApplications.compactMap { $0.localizedName })
        let now = ISO8601DateFormatter().string(from:Date())
        var output: [String:Any] = ["schema":"tayo.checker.v1","platform":"macOS","at":now,"matches":found]
        var statusText = found.isEmpty ? "No listed app names matched." : "Please review: " + found.joined(separator:", ")
        if extra.state == .on {
            let input = virtualInputAvailable()
            output["observations"] = observationFields(input)
            statusText += "\nProtected windows: unknown. Virtual input: " + (input.map { $0 ? "available" : "none reported" } ?? "unknown")
        }
        report = try? JSONSerialization.data(withJSONObject:output)
        save.isEnabled = report != nil
        status.stringValue = statusText
    }
    @objc func export() {
        let picker = NSSavePanel(); picker.nameFieldStringValue = "tayo-preflight.json"
        if picker.runModal() == .OK, let url = picker.url, let data = report {
            do { try data.write(to:url,options:.atomic) } catch { status.stringValue = "Choose a writable location." }
        }
    }
}
let app = NSApplication.shared
let delegate = Preflight()
app.delegate = delegate; app.setActivationPolicy(.regular); app.run()
