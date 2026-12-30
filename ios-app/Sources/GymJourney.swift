import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: "GymJourney", sessionRole: session.role)
        config.delegateClass = SceneDelegate.self
        return config
    }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private var diary: JourneyViewController?
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession,
               options connectionOptions: UIScene.ConnectionOptions) {
        guard let ws = scene as? UIWindowScene else { return }
        let controller = JourneyViewController()
        let w = UIWindow(windowScene: ws)
        w.rootViewController = controller; window = w; diary = controller; w.makeKeyAndVisible()
        for context in connectionOptions.urlContexts { controller.handleCallback(context.url) }
    }
    func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) {
        for context in contexts { diary?.handleCallback(context.url) }
    }
}

final class JourneyViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    private let bg = UIColor(red: 17/255, green: 24/255, blue: 44/255, alpha: 1)
    private let accent = UIColor(red: 45/255, green: 76/255, blue: 151/255, alpha: 1)
    private let shortcutKey = "gymjourney.personal.shortcutName"
    private var shortcutName: String { UserDefaults.standard.string(forKey: shortcutKey) ?? JourneyOrigin.defaultShortcut }
    private var web: WKWebView!
    private var progress = UIActivityIndicatorView(style: .medium)
    private var downloads: [ObjectIdentifier: URL] = [:]
    private var runRequested = false
    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = bg
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.defaultWebpagePreferences.allowsContentJavaScript = true
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self; web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = true
        web.isOpaque = false; web.backgroundColor = bg
        web.scrollView.contentInsetAdjustmentBehavior = .never

        let title = UILabel()
        title.text = "GymJourney"; title.textColor = .white
        title.font = UIFont.systemFont(ofSize: 16, weight: .bold)
        title.setContentHuggingPriority(.defaultLow, for: .horizontal)
        title.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        title.adjustsFontSizeToFitWidth = true; title.minimumScaleFactor = 0.75
        let sync = button("Sincronizza ora", color: accent, action: #selector(startShortcut))
        let reload = button("↻", color: .clear, action: #selector(refreshDiary))
        reload.accessibilityLabel = "Aggiorna diario"
        reload.titleLabel?.font = UIFont.systemFont(ofSize: 22, weight: .medium)
        let settings = button("Impostazioni", color: .clear, action: #selector(editSettings))
        let bar = UIStackView(arrangedSubviews: [title, sync, reload, settings])
        bar.axis = .horizontal; bar.alignment = .center; bar.spacing = 4
        bar.layoutMargins = UIEdgeInsets(top: 0, left: 8, bottom: 0, right: 6)
        bar.isLayoutMarginsRelativeArrangement = true; bar.backgroundColor = bg
        let stack = UIStackView(arrangedSubviews: [bar, web])
        stack.axis = .vertical; stack.spacing = 0
        stack.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            stack.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor),
            stack.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor),
            stack.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor),
            bar.heightAnchor.constraint(equalToConstant: 46),
            reload.widthAnchor.constraint(equalToConstant: 34)
        ])
        progress.color = .white; progress.hidesWhenStopped = true
        progress.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(progress)
        NSLayoutConstraint.activate([
            progress.centerXAnchor.constraint(equalTo: web.centerXAnchor),
            progress.centerYAnchor.constraint(equalTo: web.centerYAnchor)
        ])
        web.load(URLRequest(url: JourneyOrigin.home))
    }

    private func button(_ title: String, color: UIColor, action: Selector) -> UIButton {
        let b = UIButton(type: .system)
        b.setTitle(title, for: .normal); b.setTitleColor(.white, for: .normal)
        b.titleLabel?.font = UIFont.systemFont(ofSize: 12, weight: .semibold)
        b.titleLabel?.numberOfLines = 1; b.titleLabel?.adjustsFontSizeToFitWidth = true
        b.titleLabel?.minimumScaleFactor = 0.7
        b.backgroundColor = color; b.layer.cornerRadius = 9
        b.contentEdgeInsets = UIEdgeInsets(top: 9, left: 5, bottom: 9, right: 5)
        b.addTarget(self, action: action, for: .touchUpInside)
        b.setContentHuggingPriority(.required, for: .horizontal)
        b.setContentCompressionResistancePriority(.defaultHigh, for: .horizontal)
        return b
    }
    @objc private func refreshDiary() {
        if JourneyOrigin.trusted(web.url) { web.reloadFromOrigin() }
        else { web.load(URLRequest(url: JourneyOrigin.home, cachePolicy: .reloadIgnoringLocalCacheData)) }
    }
    @objc private func startShortcut() {
        guard !runRequested, let url = JourneyOrigin.shortcutURL(shortcutName) else { return }
        runRequested = true
        UIApplication.shared.open(url, options: [:]) { [weak self] opened in
            guard let self = self else { return }
            if !opened {
                self.runRequested = false
                self.showMessage("Comandi Rapidi non disponibile", "Controlla che il comando «\(self.shortcutName)» sia presente sull’iPhone.")
            } else {
                // A manual return to the app (without a callback) must not permanently lock the button.
                DispatchQueue.main.asyncAfter(deadline: .now() + 90) { [weak self] in self?.runRequested = false }
            }
        }
    }
    @objc private func editSettings() {
        let alert = UIAlertController(title: "Sincronizzazione", message:
            "Il pulsante Sincronizza ora avvia il tuo comando rapido già configurato. Non modifica né sostituisce le automazioni di Yazio e Salute.", preferredStyle: .alert)
        alert.addTextField { field in field.text = self.shortcutName; field.placeholder = "Nome del comando rapido" }
        alert.addAction(UIAlertAction(title: "Annulla", style: .cancel))
        alert.addAction(UIAlertAction(title: "Salva", style: .default) { [weak self, weak alert] _ in
            guard let self = self, let text = alert?.textFields?.first?.text?.trimmingCharacters(in: .whitespacesAndNewlines), !text.isEmpty else { return }
            UserDefaults.standard.set(text, forKey: self.shortcutKey)
        })
        present(alert, animated: true)
    }
    func handleCallback(_ url: URL) {
        guard let result = JourneyOrigin.callback(url) else { return }
        // Never consume or display the shortcut's textual output or other query parameters.
        runRequested = false
        if result == "sync-complete" {
            if isViewLoaded { refreshDiary() }
        } else if result == "sync-error", isViewLoaded {
            showMessage("Sincronizzazione non completata", "Controlla il comando rapido e riprova.")
        }
    }
    private func showMessage(_ title: String, _ detail: String) {
        guard viewIfLoaded?.window != nil, presentedViewController == nil else { return }
        let a = UIAlertController(title: title, message: detail, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default))
        present(a, animated: true)
    }
    private func openExternal(_ url: URL) {
        guard let scheme = url.scheme?.lowercased(), ["https","http","mailto"].contains(scheme) else { return }
        UIApplication.shared.open(url)
    }

    // Only the first-party diary may replace the native web view.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if action.targetFrame?.isMainFrame == false { decisionHandler(.allow); return }
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if action.shouldPerformDownload && JourneyOrigin.trustedExport(url) { decisionHandler(.download); return }
        if JourneyOrigin.trusted(url) {
            if action.targetFrame == nil {
                decisionHandler(.cancel); webView.load(action.request); return
            }
            decisionHandler(.allow); return
        }
        decisionHandler(.cancel)
        if action.navigationType == .linkActivated { openExternal(url) }
    }
    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        if !response.isForMainFrame { decisionHandler(.allow); return }
        if JourneyOrigin.trustedExport(response.response.url) {
            decisionHandler(response.canShowMIMEType ? .allow : .download)
        } else { decisionHandler(.cancel) }
    }
    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) { progress.startAnimating() }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { progress.stopAnimating() }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        progress.stopAnimating()
        if (error as NSError).code != NSURLErrorCancelled { showMessage("Diario non raggiungibile", "Controlla la rete e tocca ↻ per riprovare.") }
    }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { progress.stopAnimating() }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { refreshDiary() }

    // Existing app flows use JavaScript confirmations/prompts; keep them functional within the trusted origin.
    private func ownFrame(_ frame: WKFrameInfo) -> Bool {
        frame.securityOrigin.protocol == "https" && frame.securityOrigin.host == "andrea8643.github.io"
    }
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        guard ownFrame(frame), presentedViewController == nil else { completionHandler(); return }
        let a = UIAlertController(title: "GymJourney", message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() }); present(a, animated: true)
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        guard ownFrame(frame), presentedViewController == nil else { completionHandler(false); return }
        let a = UIAlertController(title: "GymJourney", message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Annulla", style: .cancel) { _ in completionHandler(false) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) }); present(a, animated: true)
    }
    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String,
                 defaultText: String?, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping (String?) -> Void) {
        guard ownFrame(frame), presentedViewController == nil else { completionHandler(nil); return }
        let a = UIAlertController(title: "GymJourney", message: prompt, preferredStyle: .alert)
        a.addTextField { $0.text = defaultText }
        a.addAction(UIAlertAction(title: "Annulla", style: .cancel) { _ in completionHandler(nil) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { [weak a] _ in completionHandler(a?.textFields?.first?.text) })
        present(a, animated: true)
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse,
                  suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        // Exports are written only to a new temporary directory and then offered to the user's share sheet.
        guard JourneyOrigin.trustedExport(response.url) || response.url == nil else { completionHandler(nil); return }
        let name = (suggestedFilename as NSString).lastPathComponent
        let safeName = name.isEmpty || name == "." || name == ".." ? "GymJourney-export" : name
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("gj-" + UUID().uuidString, isDirectory: true)
        do {
            try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: false)
            let url = dir.appendingPathComponent(safeName, isDirectory: false)
            downloads[ObjectIdentifier(download)] = url
            completionHandler(url)
        } catch { completionHandler(nil) }
    }
    func downloadDidFinish(_ download: WKDownload) {
        guard let url = downloads.removeValue(forKey: ObjectIdentifier(download)) else { return }
        guard presentedViewController == nil else { showMessage("File pronto", "Riprova l’esportazione dopo aver chiuso il pannello aperto."); try? FileManager.default.removeItem(at: url.deletingLastPathComponent()); return }
        let share = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        if let pop = share.popoverPresentationController { pop.sourceView = view; pop.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1) }
        share.completionWithItemsHandler = { _,_,_,_ in try? FileManager.default.removeItem(at: url.deletingLastPathComponent()) }
        present(share, animated: true)
    }
    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        if let url = downloads.removeValue(forKey: ObjectIdentifier(download)) { try? FileManager.default.removeItem(at: url.deletingLastPathComponent()) }
        showMessage("Esportazione non riuscita", "Riprova dal diario.")
    }
}
