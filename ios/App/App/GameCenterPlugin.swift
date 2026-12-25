import UIKit
import GameKit
import Capacitor

/// Game Center is an optional, silent sign-in. The server verifies Apple's signature and maps the
/// team-scoped player id to our own player id; Game Center never becomes the player id itself.
@objc(GameCenterPlugin)
public class GameCenterPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GameCenterPlugin"
    public let jsName = "GameCenter"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "authenticate", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openDashboard", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "identityProof", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "report", returnType: CAPPluginReturnPromise)
    ]
    private var pending: CAPPluginCall?
    private var timeout: DispatchWorkItem?
    private var attempted = false
    private var operation = UUID()
    private var asked = false
    private var signInSheet: UIViewController?
    private var configured: Bool { Bundle.main.object(forInfoDictionaryKey: "KTGameCenterEnabled") as? Bool == true }
    private func result(_ status: String) -> [String: Any] {
        ["configured": configured, "authenticated": configured && GKLocalPlayer.local.isAuthenticated, "status": status]
    }
    private func finish(_ status: String, token: UUID) {
        guard token == operation else { return }
        timeout?.cancel(); timeout = nil
        let call = pending; pending = nil
        call?.resolve(result(status))
    }
    @objc func status(_ call: CAPPluginCall) {
        DispatchQueue.main.async { call.resolve(self.result(self.configured ? (GKLocalPlayer.local.isAuthenticated ? "authenticated" : "signedOut") : "notConfigured")) }
    }
    @objc func authenticate(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { call.resolve(["configured": false, "authenticated": false, "status": "unavailable"]); return }
            guard self.configured else { call.resolve(self.result("notConfigured")); return }
            guard !GKLocalPlayer.local.isAuthenticated else { call.resolve(self.result("authenticated")); return }
            let interactive = call.getBool("interactive") == true
            guard !self.attempted || interactive else { call.resolve(self.result("signedOut")); return }
            guard UIApplication.shared.applicationState == .active, self.presenter != nil else { call.resolve(self.result("busy")); return }
            if self.pending != nil {
                // The player's own tap does not wait for the silent launch attempt to give up.
                guard interactive else { call.resolve(self.result("busy")); return }
                self.finish("signedOut", token: self.operation)
            }
            self.attempted = true; self.asked = interactive
            self.pending = call; self.operation = UUID()
            if interactive, let sheet = self.signInSheet { self.signInSheet = nil; self.open(sheet); return }
            // Apple may stay silent when the player turned Game Center down before: a tap gets its answer in seconds.
            self.giveUp(after: interactive ? 8 : 60, as: "signedOut")
            GKLocalPlayer.local.authenticateHandler = { [weak self] controller, error in
                DispatchQueue.main.async { self?.heard(controller, error) }
            }
        }
    }
    private var presenter: UIViewController? {
        guard let presenter = bridge?.viewController, presenter.viewIfLoaded?.window != nil, presenter.presentedViewController == nil else { return nil }
        return presenter
    }
    private func giveUp(after seconds: Double, as status: String) {
        timeout?.cancel()
        let token = operation
        let deadline = DispatchWorkItem { [weak self] in self?.finish(status, token: token) }
        timeout = deadline
        DispatchQueue.main.asyncAfter(deadline: .now() + seconds, execute: deadline)
    }
    /// Apple answers here whenever it likes: at launch, after its sheet closes, or when the player signs in from Settings.
    private func heard(_ controller: UIViewController?, _ error: Error?) {
        if GKLocalPlayer.local.isAuthenticated { signInSheet = nil; finish("authenticated", token: operation); return }
        if let controller = controller {
            // Launch-time sign-in stays silent: Apple's sheet only opens when the player taps Game Center.
            // Apple hands the sheet over once, so it is kept for that tap.
            guard pending != nil, asked else { signInSheet = controller; finish("signedOut", token: operation); return }
            open(controller); return
        }
        let failure = error as NSError?
        finish(failure == nil ? "signedOut" : failure?.domain == GKErrorDomain && failure?.code == GKError.Code.cancelled.rawValue ? "cancelled" : "unavailable", token: operation)
    }
    private func open(_ sheet: UIViewController) {
        guard UIApplication.shared.applicationState == .active, let presenter = presenter else { signInSheet = sheet; finish("busy", token: operation); return }
        giveUp(after: 180, as: "cancelled")
        presenter.present(sheet, animated: true)
    }
    @objc func openDashboard(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { call.resolve(["status": "unavailable"]); return }
            guard self.configured else { call.resolve(self.result("notConfigured")); return }
            guard GKLocalPlayer.local.isAuthenticated else { call.resolve(self.result("signedOut")); return }
            guard self.pending == nil, UIApplication.shared.applicationState == .active,
                  let presenter = self.bridge?.viewController, let window = presenter.viewIfLoaded?.window,
                  presenter.presentedViewController == nil, !GKAccessPoint.shared.isPresentingGameCenter else { call.resolve(self.result("busy")); return }
            self.pending = call
            let token = UUID(); self.operation = token
            let deadline = DispatchWorkItem { [weak self] in self?.finish("timedOut", token: token) }
            self.timeout = deadline
            DispatchQueue.main.asyncAfter(deadline: .now() + 10, execute: deadline)
            GKAccessPoint.shared.parentWindow = window
            // Keep the floating access point off the board. This completion means opened, not dismissed.
            GKAccessPoint.shared.isActive = false
            GKAccessPoint.shared.trigger { self.finish("opened", token: token) }
        }
    }
    /// Apple-signed identity proof, verified on our server. Contains no e-mail, name or contacts.
    @objc func identityProof(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self, self.configured else { call.reject("notConfigured"); return }
            let player = GKLocalPlayer.local
            guard player.isAuthenticated else { call.reject("signedOut"); return }
            guard let bundleId = Bundle.main.bundleIdentifier else { call.reject("unavailable"); return }
            player.fetchItems(forIdentityVerificationSignature: { url, signature, salt, timestamp, error in
                DispatchQueue.main.async {
                    guard error == nil, let url = url, let signature = signature, let salt = salt, GKLocalPlayer.local.isAuthenticated else {
                        call.reject("unavailable"); return
                    }
                    call.resolve([
                        "publicKeyUrl": url.absoluteString,
                        "signature": signature.base64EncodedString(),
                        "salt": salt.base64EncodedString(),
                        "timestamp": String(timestamp),
                        "teamPlayerID": GKLocalPlayer.local.teamPlayerID,
                        "gamePlayerID": GKLocalPlayer.local.gamePlayerID,
                        "bundleId": bundleId
                    ])
                }
            })
        }
    }
    /// Medals and best scores. Rejects as a whole when Apple does not take them, so the game sends them again later.
    @objc func report(_ call: CAPPluginCall) {
        let medals = (call.getArray("medals") ?? []).compactMap { item -> GKAchievement? in
            guard let item = item as? [String: Any], let id = item["id"] as? String, id.hasPrefix("kt.medal."), let percent = item["percent"] as? Double, (0...100).contains(percent) else { return nil }
            let medal = GKAchievement(identifier: id)
            medal.percentComplete = percent
            medal.showsCompletionBanner = call.getBool("banner") == true && percent == 100
            return medal
        }
        let scores = (call.getArray("scores") ?? []).compactMap { item -> (String, Int)? in
            guard let item = item as? [String: Any], let id = item["id"] as? String, id.hasPrefix("kt.board."), let value = item["value"] as? Int, value > 0 else { return nil }
            return (id, value)
        }
        DispatchQueue.main.async { [weak self] in
            guard let self = self, self.configured, GKLocalPlayer.local.isAuthenticated else { call.reject("signedOut"); return }
            let player = GKLocalPlayer.local
            Task { @MainActor in
                do {
                    if !medals.isEmpty { try await GKAchievement.report(medals) }
                    for (id, value) in scores { try await GKLeaderboard.submitScore(value, context: 0, player: player, leaderboardIDs: [id]) }
                    call.resolve()
                } catch { call.reject("unavailable") }
            }
        }
    }
}
