import AppIntents

struct SaveJobIntent: AppIntent {
    static var title: LocalizedStringResource = "Save job to TalentKwara"
    static var description = IntentDescription("Queue a shared job link for review in TalentKwara.")
    static var openAppWhenRun = true
    @Parameter(title: "Job URL") var url: URL
    func perform() async throws -> some IntentResult {
        guard url.scheme == "https" else { throw NSError(domain: "TalentKwara", code: 1, userInfo: [NSLocalizedDescriptionKey: "Choose an HTTPS job URL."]) }
        try SharedJobQueue.save(title: "Shared job", text: "", url: url.absoluteString)
        return .result()
    }
}
struct TalentKwaraShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: SaveJobIntent(), phrases: ["Save job with \(.applicationName)"], shortTitle: "Save job", systemImageName: "briefcase")
    }
}
