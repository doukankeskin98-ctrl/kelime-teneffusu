import Capacitor
import WebKit

// Keep the launch artwork visible while WebKit creates its first composited frame.
private final class LaunchCover: UIView, WKScriptMessageHandler {
    private weak var messages: WKUserContentController?
    private let restoreStatusBar: () -> Void

    init(webView: WKWebView, restoreStatusBar: @escaping () -> Void) {
        self.restoreStatusBar = restoreStatusBar
        super.init(frame: webView.bounds)
        autoresizingMask = [.flexibleWidth, .flexibleHeight]
        backgroundColor = UIColor(red: 61/255, green: 34/255, blue: 150/255, alpha: 1)
        isAccessibilityElement = false
        isUserInteractionEnabled = false
        let mark = UIImageView(image: UIImage(named: "Splash"))
        mark.translatesAutoresizingMaskIntoConstraints = false
        mark.contentMode = .scaleAspectFit
        addSubview(mark)
        NSLayoutConstraint.activate([
            mark.centerXAnchor.constraint(equalTo: centerXAnchor),
            mark.centerYAnchor.constraint(equalTo: centerYAnchor, constant: -100),
            mark.widthAnchor.constraint(equalToConstant: 220),
            mark.heightAnchor.constraint(equalToConstant: 220)
        ])
        webView.addSubview(self)
        let messages = webView.configuration.userContentController
        self.messages = messages
        messages.add(self, name: "ktBootPainted")
        let notifyReady = "window.addEventListener('kt-game-ready',()=>window.webkit?.messageHandlers?.ktBootPainted?.postMessage('ready'),{once:true})"
        messages.addUserScript(WKUserScript(source: notifyReady, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        // The page says when it has painted, and also when it shows its retry button. This is only for a
        // page that says nothing: an earlier limit left a slow phone looking at an empty purple screen.
        DispatchQueue.main.asyncAfter(deadline: .now() + 9) { [weak self] in self?.removeFromSuperview() }
        DispatchQueue.main.asyncAfter(deadline: .now() + 16) { [weak self] in self?.finish() }
    }
    required init?(coder: NSCoder) { nil }
    private func finish() {
        guard let messages else { return }
        self.messages = nil
        messages.removeScriptMessageHandler(forName: "ktBootPainted")
        removeFromSuperview()
        restoreStatusBar()
    }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame else { return }
        if message.body as? String == "ready" { finish() }
        else { removeFromSuperview() }
    }
}

class GameBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        if let webView {
            webView.isOpaque = false
            _ = LaunchCover(webView: webView) { [weak self] in
                self?.setStatusBarStyle(.default)
            }
        }
        bridge?.registerPluginInstance(GameHapticsPlugin())
        bridge?.registerPluginInstance(GameSharingPlugin())
        bridge?.registerPluginInstance(GameCenterPlugin())
        bridge?.registerPluginInstance(GameEngagementPlugin())
        bridge?.registerPluginInstance(GameProgressPlugin())
        bridge?.registerPluginInstance(GamePhonePlugin())
    }
}
