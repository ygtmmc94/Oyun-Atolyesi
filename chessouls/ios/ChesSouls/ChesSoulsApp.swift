import SwiftUI
import WebKit

@main
struct ChesSoulsApp: App {
    var body: some Scene {
        WindowGroup {
            GameScreen()
                .statusBarHidden()
                .preferredColorScheme(.dark)
        }
    }
}

struct GameScreen: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> GameViewController { GameViewController() }
    func updateUIViewController(_ controller: GameViewController, context: Context) {}
}

final class GameViewController: UIViewController, WKNavigationDelegate {
    private let webView = WKWebView(frame: .zero)
    private var gameURL: URL?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.04, green: 0.05, blue: 0.07, alpha: 1)
        webView.backgroundColor = view.backgroundColor
        webView.isOpaque = false
        webView.navigationDelegate = self
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsBackForwardNavigationGestures = false
        webView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(webView)
        let area = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            webView.topAnchor.constraint(equalTo: area.topAnchor),
            webView.bottomAnchor.constraint(equalTo: area.bottomAnchor),
            webView.leadingAnchor.constraint(equalTo: area.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: area.trailingAnchor)
        ])
        NotificationCenter.default.addObserver(
            self, selector: #selector(suspend), name: UIApplication.willResignActiveNotification, object: nil
        )
        loadGame()
    }

    private func loadGame() {
        guard let url = Bundle.main.url(forResource: "Game", withExtension: "html") else {
            showFailure()
            return
        }
        gameURL = url
        webView.loadFileURL(url, allowingReadAccessTo: url)
    }

    @objc private func suspend() {
        webView.evaluateJavaScript("if (typeof state !== 'undefined' && state === 'play') pause()")
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if url.isFileURL, url.path == gameURL?.path {
            decisionHandler(.allow)
        } else {
            decisionHandler(.cancel)
            if action.navigationType == .linkActivated, url.scheme == "https" {
                UIApplication.shared.open(url)
            }
        }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { showFailure() }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { showFailure() }

    private func showFailure() {
        guard presentedViewController == nil else { return }
        let alert = UIAlertController(title: "ChesSouls", message: "Oyun açılamadı.", preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Tekrar dene", style: .default) { [weak self] _ in self?.loadGame() })
        present(alert, animated: true)
    }
}
