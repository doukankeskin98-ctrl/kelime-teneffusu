import UIKit
import WidgetKit
import ActivityKit
import Capacitor

/// The game's card on the Home Screen and a private room on the Lock Screen.
/// JavaScript sends finished sentences and numbers; nothing here reads the save or talks to the server.
@objc(GamePhonePlugin)
public class GamePhonePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GamePhonePlugin"
    public let jsName = "GamePhone"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "today", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "room", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "closeRoom", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "comfort", returnType: CAPPluginReturnPromise)
    ]
    private let io = DispatchQueue(label: "kelime.phone", qos: .utility)
    private var openRoom: (id: String, code: String, since: Double)?
    private var background = UIBackgroundTaskIdentifier.invalid
    /// Card changes run one after the other: "open" and "close" sent together never overtake each other.
    private var lane: Task<Void, Never>?
    private func inOrder(_ work: @escaping () async -> Void) {
        DispatchQueue.main.async {
            let before = self.lane
            self.lane = Task { await before?.value; await work() }
        }
    }
    private static func fresh(_ ends: Date?) -> Date { ends ?? Date().addingTimeInterval(120) }

    public override func load() {
        for name in [UIAccessibility.voiceOverStatusDidChangeNotification, UIContentSizeCategory.didChangeNotification,
                     UIAccessibility.differentiateWithoutColorDidChangeNotification] {
            NotificationCenter.default.addObserver(self, selector: #selector(comfortChanged), name: name, object: nil)
        }
        // A room left on the Lock Screen by a killed app has nobody to update it. The card itself needs iOS 17.
        if #available(iOS 17.0, *) {
            inOrder { for old in Activity<RoomAttributes>.activities { await old.end(nil, dismissalPolicy: .immediate) } }
            NotificationCenter.default.addObserver(self, selector: #selector(keepWatching), name: UIApplication.didEnterBackgroundNotification, object: nil)
            NotificationCenter.default.addObserver(self, selector: #selector(stopWatching), name: UIApplication.willEnterForegroundNotification, object: nil)
        }
    }

    @objc func today(_ call: CAPPluginCall) {
        guard let raw = call.getString("card"), raw.utf8.count < 16_000, let data = raw.data(using: .utf8),
              let card = try? JSONDecoder().decode(TodayCard.self, from: data), card.v == 1 else { call.reject("Invalid card"); return }
        io.async {
            guard let defaults = PhoneCards.defaults else { call.resolve(["shown": false]); return }
            let spoken = defaults.string(forKey: Say.key)
            Say.remember(call.getString("language"))
            let old = PhoneCards.load()
            if old == card, spoken == defaults.string(forKey: Say.key), let url = PhoneCards.pictureURL, FileManager.default.fileExists(atPath: url.path) { call.resolve(["shown": true]); return }
            if old?.scene != card.scene || PhoneCards.pictureURL.map({ !FileManager.default.fileExists(atPath: $0.path) }) ?? true { self.paint(card) }
            defaults.set(data, forKey: PhoneCards.key)
            WidgetCenter.shared.reloadAllTimelines()
            call.resolve(["shown": true])
        }
    }

    /// The world's own scene, cut to the widget's wide shape. Read from the game's files, never from an address.
    private func paint(_ card: TodayCard) {
        guard let url = PhoneCards.pictureURL else { return }
        guard card.scene.range(of: "^[a-z-]{2,40}$", options: .regularExpression) != nil,
              let path = Bundle.main.path(forResource: card.scene + "-v1", ofType: "webp", inDirectory: "public/art/scenes"),
              let image = UIImage(contentsOfFile: path), image.size.width > 0 else { try? FileManager.default.removeItem(at: url); return }
        let size = CGSize(width: 1092, height: 520), scale = size.width / image.size.width, height = image.size.height * scale
        let format = UIGraphicsImageRendererFormat.default()
        format.scale = 1; format.opaque = true
        // The same rule as the game's own round pictures (scripts/make-pins.mjs).
        let top = max(0, height - size.height) * CGFloat(min(100, max(0, card.focus)) / 100)
        let jpeg = UIGraphicsImageRenderer(size: size, format: format).jpegData(withCompressionQuality: 0.82) { _ in
            image.draw(in: CGRect(x: 0, y: -top, width: size.width, height: height))
        }
        try? jpeg.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }

    /// Account erasure: the phone forgets the journey together with the game.
    @objc func clear(_ call: CAPPluginCall) {
        io.async {
            PhoneCards.defaults?.removeObject(forKey: PhoneCards.key)
            if let url = PhoneCards.pictureURL { try? FileManager.default.removeItem(at: url) }
            WidgetCenter.shared.reloadAllTimelines()
            call.resolve()
        }
        closeAll()
    }

    // MARK: The phone's own accessibility choices

    private var comfortNow: [String: Any] {
        let body = UIFontMetrics(forTextStyle: .body).scaledValue(for: 100) / 100
        return ["reader": UIAccessibility.isVoiceOverRunning, "patterns": UIAccessibility.shouldDifferentiateWithoutColor, "text": Double(body)]
    }
    @objc func comfort(_ call: CAPPluginCall) { DispatchQueue.main.async { call.resolve(self.comfortNow) } }
    @objc private func comfortChanged() { DispatchQueue.main.async { self.notifyListeners("comfort", data: self.comfortNow) } }

    // MARK: Private room on the Lock Screen

    @objc func room(_ call: CAPPluginCall) {
        guard #available(iOS 17.0, *), ActivityAuthorizationInfo().areActivitiesEnabled else { call.resolve(["shown": false]); return }
        guard let code = call.getString("code"), code.range(of: "^[A-HJ-NP-Z2-9]{8}$", options: .regularExpression) != nil,
              let phase = call.getString("phase"), ["waiting", "ready", "active", "finished"].contains(phase),
              let since = call.getDouble("since"), let raw = call.getArray("seats") as? [[String: Any]], !raw.isEmpty, raw.count <= 12 else { call.reject("Invalid room"); return }
        let seats = raw.map { RoomAttributes.Seat(name: String((($0["name"] as? String) ?? "?").prefix(24)), ready: $0["ready"] as? Bool == true, you: $0["you"] as? Bool == true) }
        let state = RoomAttributes.ContentState(phase: phase, seats: seats, open: min(4, max(0, call.getInt("open") ?? 0)),
            since: Date(timeIntervalSince1970: since / 1000), ends: call.getDouble("ends").map { Date(timeIntervalSince1970: $0 / 1000) })
        if let id = call.getString("id"), id.range(of: "^[A-Za-z0-9-]{8,64}$", options: .regularExpression) != nil, ["waiting", "ready"].contains(phase) {
            DispatchQueue.main.async { self.openRoom = (id, code, since) }
        } else { DispatchQueue.main.async { self.openRoom = nil } }
        let language = Say(call.getString("language")).language
        // A room nobody refreshed for a while says so instead of showing an old list as if it were live.
        let content = ActivityContent(state: state, staleDate: Self.fresh(state.ends))
        inOrder {
            let running = Activity<RoomAttributes>.activities
            for other in running where other.attributes.code != code || other.attributes.language != language { await other.end(nil, dismissalPolicy: .immediate) }
            if let current = running.first(where: { $0.attributes.code == code && $0.attributes.language == language && $0.activityState != .dismissed && $0.activityState != .ended }) {
                if current.content.state != state || phase == "waiting" { await current.update(content) }
                call.resolve(["shown": true]); return
            }
            do { _ = try Activity.request(attributes: RoomAttributes(code: code, language: language), content: content, pushType: nil); call.resolve(["shown": true]) }
            catch { call.resolve(["shown": false]) }
        }
    }
    @objc func closeRoom(_ call: CAPPluginCall) { closeAll(); call.resolve() }
    private func closeAll() {
        DispatchQueue.main.async { self.openRoom = nil }
        guard #available(iOS 17.0, *) else { return }
        inOrder { for activity in Activity<RoomAttributes>.activities { await activity.end(nil, dismissalPolicy: .immediate) } }
    }

    // The player leaves to send the invitation: iOS lets the game finish what it is doing for about half a
    // minute. The room is read during that time so friends who sit down at once appear on the Lock Screen.
    @objc private func keepWatching() {
        guard #available(iOS 17.0, *), let room = openRoom, background == .invalid,
              let origin = getConfigOrigin(), let url = URL(string: origin + "/api/game?action=room&id=" + room.id) else { return }
        background = UIApplication.shared.beginBackgroundTask(withName: "Özel oda") { [weak self] in self?.stopWatching() }
        guard background != .invalid else { return }
        // The list on the card was right a moment ago: its two minutes start when the player leaves.
        inOrder {
            for activity in Activity<RoomAttributes>.activities where activity.attributes.code == room.code {
                await activity.update(ActivityContent(state: activity.content.state, staleDate: Self.fresh(activity.content.state.ends)))
            }
        }
        watch(url, room, origin)
    }
    @objc private func stopWatching() {
        guard background != .invalid else { return }
        let task = background; background = .invalid
        UIApplication.shared.endBackgroundTask(task)
    }
    private func getConfigOrigin() -> String? {
        guard let raw = getConfig().getString("publicOrigin"), let parts = URLComponents(string: raw), parts.scheme == "https", parts.host != nil, parts.user == nil else { return nil }
        return raw.hasSuffix("/") ? String(raw.dropLast()) : raw
    }
    @available(iOS 17.0, *)
    private func watch(_ url: URL, _ room: (id: String, code: String, since: Double), _ origin: String) {
        guard background != .invalid, openRoom?.id == room.id, UIApplication.shared.backgroundTimeRemaining > 6 else { stopWatching(); return }
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 5)
        request.setValue(origin, forHTTPHeaderField: "Origin")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        // The same cookie store the game's own requests use; the session never passes through JavaScript.
        URLSession.shared.dataTask(with: request) { [weak self] data, response, _ in
            DispatchQueue.main.async {
                guard let self = self, self.background != .invalid else { return }
                if (response as? HTTPURLResponse)?.statusCode == 200, let data = data,
                   let view = try? JSONDecoder().decode(RoomPeek.self, from: data) {
                    guard ["waiting", "ready", "active"].contains(view.phase) else { self.closeAll(); self.stopWatching(); return }
                    self.show(view, room)
                }
                DispatchQueue.main.asyncAfter(deadline: .now() + 3) { self.watch(url, room, origin) }
            }
        }.resume()
    }
    private struct RoomPeek: Decodable {
        struct Player: Decodable { var id: String; var name: String; var ready: Bool; var left: Bool? }
        var phase: String
        var you: Player
        var players: [Player]?
        var ends: Double?
        var serverNow: Double?
    }
    @available(iOS 17.0, *)
    private func show(_ view: RoomPeek, _ room: (id: String, code: String, since: Double)) {
        let players = (view.players ?? [view.you]).filter { $0.left != true }.sorted { a, _ in a.id == view.you.id }.prefix(12)
        // The phone's clock can differ from the server's; the card counts with the phone's.
        let ahead = view.serverNow.map { $0 - Date().timeIntervalSince1970 * 1000 } ?? 0
        let ends = view.ends.map { Date(timeIntervalSince1970: (($0 - ahead) / 1000).rounded()) }
        let state = RoomAttributes.ContentState(phase: view.phase, seats: players.map { .init(name: String($0.name.prefix(24)), ready: $0.ready, you: $0.id == view.you.id) },
            open: max(0, 4 - players.count), since: Date(timeIntervalSince1970: room.since / 1000), ends: ends)
        // Also when nobody came: a list that was just checked is not an old one.
        inOrder {
            for activity in Activity<RoomAttributes>.activities where activity.attributes.code == room.code {
                await activity.update(ActivityContent(state: state, staleDate: Self.fresh(state.ends)))
            }
        }
    }
}
