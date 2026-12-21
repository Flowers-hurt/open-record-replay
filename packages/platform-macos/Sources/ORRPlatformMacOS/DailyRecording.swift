import Foundation

extension NativeRecorder {
    static func localDay(_ date: Date) -> String {
        localStart(date).day
    }

    private static func localStart(_ date: Date) -> (day: String, time: String) {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .autoupdatingCurrent
        let parts = calendar.dateComponents([.year, .month, .day, .hour, .minute, .second], from: date)
        return (String(format: "%04d-%02d-%02d", parts.year!, parts.month!, parts.day!),
                String(format: "%02d-%02d-%02d", parts.hour!, parts.minute!, parts.second!))
    }

    // Runs on the same main loop as the tap and observations. After sleep
    // open only the current day, without manufacturing sessions for skipped days.
    func rotateIfNeeded(at date: Date = Date()) {
        guard let day, !stopped else { return }
        let start = Self.localStart(date)
        guard start.day != day else { return }
        do {
            try rotate(to: start.day, time: start.time, at: timestampParser.string(from: date))
        } catch {
            // Never silently mix days if a new directory cannot be created.
            finish(endReason: "daily_archive_failed", status: "failed", stopSource: "storage")
        }
    }

    private func rotate(to today: String, time: String, at timestamp: String) throws {
        guard var state = readJSONObject(path: sessionPath), let series = state["series_id"] as? String else {
            throw CocoaError(.fileReadCorruptFile)
        }
        let root = URL(fileURLWithPath: sessionPath).deletingLastPathComponent()
            .deletingLastPathComponent().deletingLastPathComponent()
        let id = UUID().uuidString
        let dir = root.appendingPathComponent(today).appendingPathComponent(time + "_" + id)
        let events = dir.appendingPathComponent("events.jsonl")
        let manifest = dir.appendingPathComponent("recording_manifest.json")
        let session = dir.appendingPathComponent("orr_session.json")
        let metadata: [String: Any] = [
            "id": id, "startedAt": timestamp, "eventsPath": events.path,
            "endedAt": NSNull(), "endReason": NSNull()
        ]
        state.merge(metadata) { _, new in new }
        state["day"] = today
        state["series_id"] = series
        state["started_at"] = timestamp
        state["artifacts"] = ["events_path": events.path, "recording_manifest_path": manifest.path]
        state["recorder"] = ["kind": "native-macos-recorder", "pid": getpid(), "started_at": timestamp]
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        try Data().write(to: events)
        try JSONSerialization.data(withJSONObject: metadata, options: .prettyPrinted)
            .write(to: dir.appendingPathComponent("session.json"), options: .atomic)
        try JSONSerialization.data(withJSONObject: state, options: .prettyPrinted)
            .write(to: session, options: .atomic)

        flushKeyboardBuffer()
        writeRow(["kind": "recorder.stopped", "timestamp": timestamp,
                  "recorder": ["kind": "native-macos-recorder", "stop_source": "day_changed"]])
        writeRow(["kind": "session.ended", "timestamp": timestamp])
        updateSessionFiles(endedAt: timestamp, endReason: "day_changed", status: "completed")
        writeManifest()

        sessionPath = session.path
        eventsPath = events.path
        manifestPath = manifest.path
        day = today
        nextId = 1
        previousAppPID = nil
        previousWindowKey = ""
        previousWindowSemanticKey = ""
        previousWindowIdentity = ""
        previousWindowTree = ""
        previousSelectionKey = ""
        lastSelectionCapturedAt = nil
        lastWindowCapturedAt = nil
        lastClickAt = nil
        writeRow(["kind": "session.started", "timestamp": timestamp])
        writeRow(["kind": "recorder.started", "timestamp": timestamp,
                  "recorder": ["kind": "native-macos-recorder", "series_id": series, "captures": captures] as [String: Any]])
    }
}
