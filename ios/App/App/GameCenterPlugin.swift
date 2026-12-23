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
            guard self.pending == nil else { call.resolve(self.result("busy")); return }
            let interactive = call.getBool("interactive") == true
            guard !self.attempted || interactive else { call.resolve(self.result("signedOut")); return }
            guard UIApplication.shared.applicationState == .active, let presenter = self.bridge?.viewController,
                  presenter.viewIfLoaded?.window != nil, presenter.presentedViewController == nil else { call.resolve(self.result("busy")); return }
            self.attempted = true
            self.pending = call
            let token = UUID(); self.operation = token
            let deadline = DispatchWorkItem { [weak self] in self?.finish("timedOut", token: token) }
            self.timeout = deadline
            DispatchQueue.main.asyncAfter(deadline: .now() + 60, execute: deadline)
            GKLocalPlayer.local.authenticateHandler = { [weak self] controller, error in
                DispatchQueue.main.async {
                    guard let self = self, self.pending != nil, self.operation == token else { return }
                    if GKLocalPlayer.local.isAuthenticated { self.finish("authenticated", token: token); return }
                    if let error = error as NSError? {
                        self.finish(error.domain == GKErrorDomain && error.code == GKError.Code.cancelled.rawValue ? "cancelled" : "unavailable", token: token); return
                    }
                    // Launch-time sign-in stays silent: Apple's sheet only opens when the player taps Game Center.
                    guard let controller = controller, interactive else { self.finish("signedOut", token: token); return }
                    guard UIApplication.shared.applicationState == .active, let presenter = self.bridge?.viewController,
                          presenter.viewIfLoaded?.window != nil, presenter.presentedViewController == nil else { self.finish("busy", token: token); return }
                    presenter.present(controller, animated: true)
                }
            }
        }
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
