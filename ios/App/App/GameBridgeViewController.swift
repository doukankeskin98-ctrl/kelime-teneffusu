import Capacitor
import WebKit

// Keep the launch artwork visible while WebKit creates its first composited frame.
private final class LaunchCover: UIView, WKScriptMessageHandler {
    init(webView: WKWebView) {
        super.init(frame: webView.bounds)
        autoresizingMask = [.flexibleWidth, .flexibleHeight]
        backgroundColor = UIColor(red: 35/255, green: 29/255, blue: 64/255, alpha: 1)
        isAccessibilityElement = false
        isUserInteractionEnabled = false
        let mark = UIImageView(image: UIImage(named: "Splash"))
        mark.translatesAutoresizingMaskIntoConstraints = false
        mark.contentMode = .scaleAspectFit
        addSubview(mark)
        NSLayoutConstraint.activate([
            mark.centerXAnchor.constraint(equalTo: centerXAnchor),
            mark.centerYAnchor.constraint(equalTo: centerYAnchor),
            mark.widthAnchor.constraint(equalToConstant: 64),
            mark.heightAnchor.constraint(equalToConstant: 64)
        ])
        webView.addSubview(self)
        webView.configuration.userContentController.add(self, name: "ktBootPainted")
        // Allow the HTML retry prompt to show if the page cannot send its ready message.
        DispatchQueue.main.asyncAfter(deadline: .now() + 4) { [weak self] in self?.dismiss() }
    }
    required init?(coder: NSCoder) { nil }
    private func dismiss() {
        (superview as? WKWebView)?.configuration.userContentController.removeScriptMessageHandler(forName: "ktBootPainted")
        removeFromSuperview()
    }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.frameInfo.isMainFrame { dismiss() }
    }
}

class GameBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        if let webView {
            webView.isOpaque = false
            _ = LaunchCover(webView: webView)
        }
        bridge?.registerPluginInstance(GameHapticsPlugin())
        bridge?.registerPluginInstance(GameSharingPlugin())
        bridge?.registerPluginInstance(GameCenterPlugin())
        bridge?.registerPluginInstance(GameEngagementPlugin())
        bridge?.registerPluginInstance(GameProgressPlugin())
    }
}
