import Foundation
import Testing
@testable import ORRPlatformMacOS

struct DailyTests {
    @Test func applicationChangesOnly() throws {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try Data().write(to: url)
        defer { try? FileManager.default.removeItem(at: url) }
        let recorder = NativeRecorder(sessionPath: url.path + ".json", eventsPath: url.path,
                                      manifestPath: nil, appsOnly: true)
        #expect(recorder.captures == ["foreground_app"])
        for pid: pid_t in [1, 1, 2] {
            recorder.recordApp(pid: pid, name: "Example", bundleID: "org.example")
        }
        let lines = try String(contentsOf: url, encoding: .utf8).split(separator: "\n")
        #expect(lines.count == 2)
        for line in lines {
            let event = try #require(JSONSerialization.jsonObject(with: Data(line.utf8)) as? [String: Any])
            #expect(Set(event.keys) == ["id", "timestamp", "kind", "app"])
            #expect(event["kind"] as? String == "app.changed")
            #expect(event["app"] as? [String: String] == ["name": "Example", "bundle_id": "org.example"])
        }
    }

    @Test func testMidnightAndWake() throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let midnight = Calendar.current.startOfDay(for: Date())
        let yesterday = NativeRecorder.localDay(midnight.addingTimeInterval(-1))
        let today = NativeRecorder.localDay(midnight)
        let dir = root.appendingPathComponent(yesterday).appendingPathComponent("first")
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let state = dir.appendingPathComponent("orr_session.json").path
        let events = dir.appendingPathComponent("events.jsonl")
        let manifest = dir.appendingPathComponent("recording_manifest.json").path
        writeJSONObject(["id": "first", "series_id": "first", "status": "recording",
                         "name": "demo", "day": yesterday], path: state)
        try Data("{\"id\":1,\"kind\":\"session.started\"}\n".utf8).write(to: events)
        let recorder = NativeRecorder(sessionPath: state, eventsPath: events.path, manifestPath: manifest)
        recorder.keyboardBuffer = "before"
        recorder.keyboardBufferContext = KeyboardContext(app: [:], window: [:], target: [:],
            timestamp: recorder.timestampParser.string(from: midnight.addingTimeInterval(-1)))
        recorder.previousWindowTree = "old"
        recorder.append(["kind": "mouse.click", "timestamp": recorder.timestampParser.string(from: midnight)])
        #expect(recorder.day == today)
        #expect(recorder.previousWindowTree == "")
        #expect(readJSONObject(path: state)?["endReason"] as? String == "day_changed")
        #expect(readJSONObject(path: manifest)?["event_count"] as? Int == 4)
        let old = try String(contentsOf: events, encoding: .utf8)
        #expect(old.contains("before"))
        #expect(!old.contains("mouse.click"))
        let newPath = recorder.eventsPath
        let segmentID = try #require(readJSONObject(path: recorder.sessionPath)?["id"] as? String)
        #expect(UUID(uuidString: segmentID) != nil)
        #expect(newPath.hasSuffix("/\(today)/00-00-00_\(segmentID)/events.jsonl"))
        let rows = try String(contentsOfFile: newPath, encoding: .utf8).split(separator: "\n")
            .map { try JSONSerialization.jsonObject(with: Data($0.utf8)) as! [String: Any] }
        #expect(rows.compactMap { $0["kind"] as? String } == ["session.started", "recorder.started", "mouse.click"])
        #expect(rows.compactMap { $0["id"] as? Int } == [1, 2, 3])
        recorder.rotateIfNeeded(at: midnight.addingTimeInterval(1))
        #expect(recorder.eventsPath == newPath)
        let wakeDate = try #require(Calendar.current.date(byAdding: .day, value: 4, to: midnight))
        let wake = try #require(Calendar.current.date(bySettingHour: 9, minute: 5, second: 7, of: wakeDate))
        recorder.rotateIfNeeded(at: wake)
        let wakeID = try #require(readJSONObject(path: recorder.sessionPath)?["id"] as? String)
        #expect(recorder.eventsPath.hasSuffix("/\(NativeRecorder.localDay(wake))/09-05-07_\(wakeID)/events.jsonl"))
        #expect(try FileManager.default.contentsOfDirectory(atPath: root.path).count == 3)
        #expect(try String(contentsOfFile: recorder.eventsPath, encoding: .utf8).contains("session.started"))
        #expect(readJSONObject(path: recorder.sessionPath)?["series_id"] as? String == "first")
    }
}
