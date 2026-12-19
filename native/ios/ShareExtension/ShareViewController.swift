import Social
import UniformTypeIdentifiers

final class ShareViewController: SLComposeServiceViewController {
    private var sourceURL = ""
    private var sharedText = ""
    private var loading = true
    override func viewDidLoad() {
        super.viewDidLoad()
        title = "Save to TalentKwara"
        let attachments = (extensionContext?.inputItems as? [NSExtensionItem] ?? []).flatMap { $0.attachments ?? [] }
        let group = DispatchGroup()
        for provider in attachments {
            let type = provider.hasItemConformingToTypeIdentifier(UTType.url.identifier) ? UTType.url.identifier : UTType.plainText.identifier
            guard provider.hasItemConformingToTypeIdentifier(type) else { continue }
            group.enter()
            provider.loadItem(forTypeIdentifier: type, options: nil) { [weak self] item, _ in
                DispatchQueue.main.async {
                    if let url = item as? URL, url.scheme == "https" { self?.sourceURL = url.absoluteString }
                    else if let text = item as? String { self?.sharedText += text + "\n" }
                    group.leave()
                }
            }
        }
        group.notify(queue: .main) { [weak self] in
            self?.loading = false
            self?.textView.text = self?.sharedText
            self?.validateContent()
        }
    }
    override func isContentValid() -> Bool { !loading && (!sourceURL.isEmpty || !(contentText ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty) }
    override func didSelectPost() {
        do {
            try SharedJobQueue.save(title: "Shared job", text: contentText ?? sharedText, url: sourceURL)
            extensionContext?.completeRequest(returningItems: nil)
        } catch {
            let alert = UIAlertController(title: "Couldn’t save this job", message: "Open TalentKwara and check its App Group configuration. Your source is unchanged.", preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "OK", style: .default))
            present(alert, animated: true)
        }
    }
}
