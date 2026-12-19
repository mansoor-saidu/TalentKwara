import Foundation

struct SharedJob: Codable, Identifiable {
    let id: UUID
    let title: String
    let text: String
    let url: String
    let createdAt: Date
}

enum SharedJobQueue {
    // Replace in both entitlements and here with your registered App Group.
    static let group = "group.ng.talentkwara.career"
    static func directory() throws -> URL {
        guard let root = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) else {
            throw CocoaError(.fileNoSuchFile)
        }
        let directory = root.appendingPathComponent("SharedJobs", isDirectory: true)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        return directory
    }
    static func save(title: String, text: String, url: String) throws {
        let item = SharedJob(id: UUID(), title: String(title.prefix(200)), text: String(text.prefix(50000)), url: String(url.prefix(2000)), createdAt: Date())
        try JSONEncoder().encode(item).write(to: directory().appendingPathComponent("\(item.id).json"), options: [.atomic, .completeFileProtection])
    }
    static func pending() -> [SharedJob] {
        guard let root = try? directory(), let files = try? FileManager.default.contentsOfDirectory(at: root, includingPropertiesForKeys: nil) else { return [] }
        return files.compactMap { try? JSONDecoder().decode(SharedJob.self, from: Data(contentsOf: $0)) }.sorted { $0.createdAt > $1.createdAt }
    }
    static func remove(_ item: SharedJob) throws { try FileManager.default.removeItem(at: directory().appendingPathComponent("\(item.id).json")) }
}
