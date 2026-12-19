import SwiftUI
import WebKit

@main struct TalentKwaraApp: App {
    var body: some Scene { WindowGroup { SavedJobsView() } }
}
struct SavedJobsView: View {
    @Environment(\.scenePhase) private var phase
    @State private var jobs: [SharedJob] = []
    @State private var selection: SharedJob?
    var body: some View {
        NavigationStack {
            List {
                Section("Shared jobs waiting for review") {
                    if jobs.isEmpty { Text("Share a job link or text to TalentKwara from Safari or another app.") }
                    ForEach(jobs) { job in Button { selection = job } label: {
                        VStack(alignment: .leading) { Text(job.title); Text(job.url.isEmpty ? job.text : job.url).font(.caption).lineLimit(2) }
                    } }
                    .onDelete { offsets in for index in offsets { try? SharedJobQueue.remove(jobs[index]) }; jobs = SharedJobQueue.pending() }
                }
            }.navigationTitle("TalentKwara")
            .onAppear { jobs = SharedJobQueue.pending() }
            .onChange(of: phase) { if phase == .active { jobs = SharedJobQueue.pending() } }
            .sheet(item: $selection) { JobReviewWebView(job: $0) }
        }
    }
}
struct JobReviewWebView: UIViewRepresentable {
    final class Coordinator: NSObject, WKNavigationDelegate {
        var allowedHost: String?
        var allowedPort = 443
        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = action.request.url else { decisionHandler(.cancel); return }
            decisionHandler(url.scheme == "https" && url.host == allowedHost && (url.port ?? 443) == allowedPort ? .allow : .cancel)
        }
    }
    func makeCoordinator() -> Coordinator { Coordinator() }
    let job: SharedJob
    func makeUIView(context: Context) -> WKWebView {
        let view = WKWebView()
        guard let value = Bundle.main.object(forInfoDictionaryKey: "TalentKwaraBaseURL") as? String,
              let base = URL(string: value), base.scheme == "https", let host = base.host, !host.isEmpty else { view.loadHTMLString("<h1>Connect TalentKwara</h1><p>Set TALENTKWARA_BASE_URL to your deployed HTTPS app origin in Xcode build settings.</p>", baseURL: nil); return view }
        context.coordinator.allowedHost = host
        context.coordinator.allowedPort = base.port ?? 443
        view.navigationDelegate = context.coordinator
        var request = URLRequest(url: base.appendingPathComponent("share"))
        request.httpMethod = "POST"
        request.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        var components = URLComponents()
        components.queryItems = [URLQueryItem(name: "title", value: job.title), URLQueryItem(name: "text", value: job.text), URLQueryItem(name: "url", value: job.url)]
        request.httpBody = components.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B").data(using: .utf8)
        view.load(request)
        return view
    }
    func updateUIView(_ view: WKWebView, context: Context) {}
}
