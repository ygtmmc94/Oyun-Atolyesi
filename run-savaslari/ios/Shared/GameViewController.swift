import UIKit
import WebKit
import AVFoundation
import os

private final class WeakMessageHandler: NSObject, WKScriptMessageHandler {
    weak var owner: GameViewController?
    init(owner: GameViewController) { self.owner = owner }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        owner?.receive(message)
    }
}

final class GameViewController: UIViewController, WKNavigationDelegate, WKUIDelegate {
    private let logger = Logger(subsystem: Bundle.main.bundleIdentifier ?? "com.yigitmmc.runsavaslari", category: "GameRuntime")
    private var webView: WKWebView!
    private var localEntry: URL?
    private var watchdog: DispatchWorkItem?
    private var isPlaying = false
    private let cover = UIView()
    private let message = UILabel()
    private let retry = UIButton(type: .system)

    override var prefersStatusBarHidden: Bool { true }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { isPlaying ? .bottom : [] }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .portrait }
    override var shouldAutorotate: Bool { false }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.063, green: 0.11, blue: 0.188, alpha: 1)
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.allowsInlineMediaPlayback = true
        configuration.userContentController.add(WeakMessageHandler(owner: self), name: "runeApp")
        webView = WKWebView(frame: .zero, configuration: configuration)
        webView.translatesAutoresizingMaskIntoConstraints = false
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = view.backgroundColor
        // There is no Safari navigation stack or interactive swipe-back gesture.
        webView.allowsBackForwardNavigationGestures = false
        webView.allowsLinkPreview = false
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.keyboardDismissMode = .none
        view.addSubview(webView)
        // UIKit owns the system safe area. Web content never overlaps the home
        // indicator/notch; the drawing pad has its additional existing margins.
        NSLayoutConstraint.activate([
            webView.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor),
            webView.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            webView.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor)
        ])
        buildCover()
        NotificationCenter.default.addObserver(self, selector: #selector(suspendGame), name: UIApplication.willResignActiveNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(suspendGame), name: AVAudioSession.interruptionNotification, object: nil)
        loadGame()
    }

    private func buildCover() {
        cover.backgroundColor = view.backgroundColor
        cover.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(cover)
        NSLayoutConstraint.activate([
            cover.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            cover.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            cover.topAnchor.constraint(equalTo: view.topAnchor),
            cover.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        ])
        let title = UILabel()
        title.text = Bundle.main.object(forInfoDictionaryKey: "CFBundleDisplayName") as? String
        title.font = .systemFont(ofSize: 28, weight: .bold)
        title.textColor = .white
        title.textAlignment = .center
        title.numberOfLines = 0
        message.font = .systemFont(ofSize: 17)
        message.textColor = .white
        message.textAlignment = .center
        message.numberOfLines = 0
        retry.setTitle("Yeniden aç", for: .normal)
        retry.titleLabel?.font = .systemFont(ofSize: 18, weight: .semibold)
        retry.addTarget(self, action: #selector(loadGame), for: .touchUpInside)
        retry.heightAnchor.constraint(greaterThanOrEqualToConstant: 48).isActive = true
        let stack = UIStackView(arrangedSubviews: [title, message, retry])
        stack.axis = .vertical
        stack.spacing = 20
        stack.translatesAutoresizingMaskIntoConstraints = false
        cover.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.centerYAnchor.constraint(equalTo: cover.centerYAnchor),
            stack.leadingAnchor.constraint(equalTo: cover.safeAreaLayoutGuide.leadingAnchor, constant: 28),
            stack.trailingAnchor.constraint(equalTo: cover.safeAreaLayoutGuide.trailingAnchor, constant: -28)
        ])
    }

    @objc private func loadGame() {
        logger.info("Loading bundled offline game")
        watchdog?.cancel()
        setPlaying(false)
        cover.isHidden = false
        message.text = "Oyun açılıyor…"
        retry.isHidden = true
        guard let entry = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Game") else {
            showFailure("Oyun dosyası uygulama paketinde bulunamadı.")
            return
        }
        localEntry = entry.standardizedFileURL
        webView.loadFileURL(entry, allowingReadAccessTo: entry.deletingLastPathComponent())
        let watchdog = DispatchWorkItem { [weak self] in
            self?.showFailure("Oyun açılamadı. Yeniden açmayı deneyebilirsin; cihazdaki kaydın silinmez.")
        }
        self.watchdog = watchdog
        DispatchQueue.main.asyncAfter(deadline: .now() + 15, execute: watchdog)
    }

    private func showFailure(_ text: String) {
        logger.error("Game could not be loaded")
        watchdog?.cancel()
        setPlaying(false)
        cover.isHidden = false
        message.text = text
        retry.isHidden = false
    }

    func receive(_ message: WKScriptMessage) {
        guard message.webView === webView, message.frameInfo.isMainFrame,
              let url = message.frameInfo.request.url, isLocalEntry(url),
              let body = message.body as? [String: Any], let kind = body["kind"] as? String else { return }
        if kind == "ready" {
            logger.info("Game JavaScript reported ready")
            watchdog?.cancel()
            cover.isHidden = true
        } else if kind == "playing", let active = body["active"] as? Bool {
            setPlaying(active)
        } else if kind == "failed" {
            showFailure("Oyun başlatılamadı. Yeniden açmayı deneyebilirsin.")
        }
    }

    private func setPlaying(_ active: Bool) {
        isPlaying = active
        webView?.scrollView.isScrollEnabled = !active
        UIApplication.shared.isIdleTimerDisabled = active && UIApplication.shared.applicationState == .active
        setNeedsUpdateOfScreenEdgesDeferringSystemGestures()
    }

    @objc func suspendGame() {
        UIApplication.shared.isIdleTimerDisabled = false
        webView.evaluateJavaScript("if(typeof runeIOSSuspend==='function')runeIOSSuspend();", completionHandler: nil)
    }

    private func isLocalEntry(_ url: URL) -> Bool {
        // Strip fragments/query when comparing with the single bundled document.
        url.isFileURL && url.standardizedFileURL.path == localEntry?.path
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url, isLocalEntry(url),
              navigationAction.targetFrame?.isMainFrame == true else {
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? { nil }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.evaluateJavaScript("window.runWebReady===true") { [weak self] result, error in
            guard let self = self else { return }
            if error == nil, result as? Bool == true {
                self.logger.info("Bundled game ready; native loading cover dismissed")
                self.watchdog?.cancel()
                self.cover.isHidden = true
            } else {
                self.showFailure("Oyun başlatılamadı. Yeniden açmayı deneyebilirsin.")
            }
        }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { showFailure("Oyun açılamadı. Yeniden deneyebilirsin.") }
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { showFailure("Oyun dosyası açılamadı. Yeniden deneyebilirsin.") }
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        showFailure("Oyun durdu. Yeniden açtığında kayıtlı ilerlemen korunur.")
    }
    deinit {
        watchdog?.cancel()
        NotificationCenter.default.removeObserver(self)
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: "runeApp")
        UIApplication.shared.isIdleTimerDisabled = false
    }
}
