import Foundation

/// Core records, kept in one file protected by iOS Data Protection (encrypted while the device is locked
/// whenever a passcode is set). The previous copy is kept so a failed write never loses data.
enum Storage {
    private static let maxBytes = 20 * 1024 * 1024

    private static func file() throws -> URL {
        let folder = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
        return folder.appendingPathComponent("sj-data.json")
    }

    static func load() -> String {
        do {
            let url = try file()
            guard FileManager.default.fileExists(atPath: url.path) else { return reply(ok: true, data: "") }
            return reply(ok: true, data: try String(contentsOf: url, encoding: .utf8))
        } catch {
            return reply(ok: false, data: "")
        }
    }

    static func save(_ text: String) -> Bool {
        do {
            let data = Data(text.utf8)
            guard data.count <= maxBytes else { return false }
            let url = try file()
            if FileManager.default.fileExists(atPath: url.path) {
                let previous = url.appendingPathExtension("previous")
                try? FileManager.default.removeItem(at: previous)
                try FileManager.default.copyItem(at: url, to: previous)
            }
            try data.write(to: url, options: [.atomic, .completeFileProtection])
            return true
        } catch {
            return false
        }
    }

    /// Cloud auth refresh tokens are stored separately from vehicle records and protected by iOS Data Protection.
    private static func sessionFile() throws -> URL {
        let folder = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
        return folder.appendingPathComponent("sj-cloud-session.json")
    }

    static func loadSession() -> String {
        do {
            let url = try sessionFile()
            guard FileManager.default.fileExists(atPath: url.path) else { return reply(ok: true, data: "") }
            return reply(ok: true, data: try String(contentsOf: url, encoding: .utf8))
        } catch {
            return reply(ok: false, data: "")
        }
    }

    static func saveSession(_ text: String) -> Bool {
        do {
            let data = Data(text.utf8)
            guard data.count <= 16 * 1024 else { return false }
            let url = try sessionFile()
            let previous = url.appendingPathExtension("previous")
            if text.isEmpty {
                if FileManager.default.fileExists(atPath: url.path) { try FileManager.default.removeItem(at: url) }
                if FileManager.default.fileExists(atPath: previous.path) { try FileManager.default.removeItem(at: previous) }
                return true
            }
            if FileManager.default.fileExists(atPath: url.path) {
                try? FileManager.default.removeItem(at: previous)
                try FileManager.default.copyItem(at: url, to: previous)
            }
            try data.write(to: url, options: [.atomic, .completeFileProtection])
            return true
        } catch {
            return false
        }
    }

    private static func reply(ok: Bool, data: String) -> String {
        var object: [String: Any] = ["ok": ok, "data": data]
        if !ok { object["error"] = "حافظه امن قابل خواندن نیست." }
        guard let json = try? JSONSerialization.data(withJSONObject: object),
              let text = String(data: json, encoding: .utf8) else { return "{\"ok\":false}" }
        return text
    }
}
