import UIKit
import UserNotifications
import StoreKit
import Capacitor

/// Device-local, opt-in letters from the swallow and the system review sheet. No server or player ID.
@objc(GameEngagementPlugin)
public class GameEngagementPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GameEngagementPlugin"
    public let jsName = "GameEngagement"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setReminder", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setLetters", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "dismissOffer", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestReview", returnType: CAPPluginReturnPromise)
    ]
    /// Until 0.13 one sentence repeated every evening under this name. Letters replace it.
    private let reminderID = "kt.daily.reminder"
    private let letterIDs = ["kt.letter.0", "kt.letter.1", "kt.letter.2"]
    private let defaults = UserDefaults.standard
    private let prefix = "kt.engagement."
    private var reminderBusy = false
    private var reminderGeneration = 0
    private struct Letter: Codable { var at: Double; var title: String; var body: String }
    /// nil until the player (or an older build's reminder) has decided.
    private var wanted: Bool? {
        get { defaults.object(forKey: prefix + "letters") as? Bool }
        set { defaults.set(newValue, forKey: prefix + "letters") }
    }
    private var letters: [Letter] {
        guard let data = defaults.data(forKey: prefix + "letterText") else { return [] }
        return (try? JSONDecoder().decode([Letter].self, from: data)) ?? []
    }

    public override func load() { recordDay() }
    /// Replaces every waiting letter with the current ones: at most three, never repeating. Main thread only.
    private func deliver(_ generation: Int, done: @escaping (Error?) -> Void) {
        let center = UNUserNotificationCenter.current(), now = Date()
        let coming = letters.map { (Date(timeIntervalSince1970: $0.at / 1000), $0) }.filter { $0.0 > now && $0.0.timeIntervalSince(now) < 31 * 86400 }.prefix(letterIDs.count)
        center.removePendingNotificationRequests(withIdentifiers: letterIDs + [reminderID])
        let group = DispatchGroup()
        var failure: Error?
        for (id, item) in zip(letterIDs, coming) {
            let content = UNMutableNotificationContent()
            content.title = item.1.title
            content.body = item.1.body
            let parts = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: item.0)
            group.enter()
            center.add(UNNotificationRequest(identifier: id, content: content, trigger: UNCalendarNotificationTrigger(dateMatching: parts, repeats: false))) { error in
                DispatchQueue.main.async { failure = failure ?? error; group.leave() }
            }
        }
        group.notify(queue: .main) {
            // The player turned letters off meanwhile: OFF wins.
            if generation != self.reminderGeneration && self.wanted != true { center.removePendingNotificationRequests(withIdentifiers: self.letterIDs) }
            done(failure)
        }
    }
    /// New sentences from the game after every finished chapter. Never asks for permission.
    @objc func setLetters(_ call: CAPPluginCall) {
        guard let raw = call.getArray("letters") as? [[String: Any]], raw.count <= letterIDs.count else { call.reject("Invalid letters"); return }
        let next = raw.compactMap { item -> Letter? in
            guard let at = item["at"] as? Double, let title = item["title"] as? String, let body = item["body"] as? String,
                  (1...60).contains(title.count), (1...160).contains(body.count) else { return nil }
            return Letter(at: at, title: title, body: body)
        }
        guard next.count == raw.count, let data = try? JSONEncoder().encode(next) else { call.reject("Invalid letters"); return }
        DispatchQueue.main.async {
            self.defaults.set(data, forKey: self.prefix + "letterText")
            self.settle { on in
                guard on, !self.reminderBusy else { call.resolve(); return }
                self.deliver(self.reminderGeneration) { _ in call.resolve() }
            }
        }
    }
    /// Reads the player's choice; an evening reminder scheduled by an older build counts as a yes.
    private func settle(_ done: @escaping (Bool) -> Void) {
        let center = UNUserNotificationCenter.current()
        center.getNotificationSettings { settings in
            let granted = settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional
            center.getPendingNotificationRequests { requests in
                DispatchQueue.main.async {
                    if self.wanted == nil, requests.contains(where: { $0.identifier == self.reminderID }) { self.wanted = true }
                    done(granted && self.wanted == true)
                }
            }
        }
    }
    private func recordDay() {
        let day = Calendar.current.startOfDay(for: Date()).timeIntervalSince1970
        let days = defaults.array(forKey: prefix + "days") as? [Double] ?? []
        if !days.contains(day) { defaults.set(Array((days + [day]).suffix(3)), forKey: prefix + "days") }
    }
    private func state(_ call: CAPPluginCall) {
        settle { on in
            UNUserNotificationCenter.current().getNotificationSettings { settings in
                let granted = settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional
                call.resolve(["available": true, "enabled": on,
                    "permission": granted ? "granted" : settings.authorizationStatus == .denied ? "denied" : "unknown",
                    "offered": self.defaults.bool(forKey: self.prefix + "offered") || settings.authorizationStatus != .notDetermined])
            }
        }
    }
    @objc func status(_ call: CAPPluginCall) { state(call) }
    @objc func dismissOffer(_ call: CAPPluginCall) { defaults.set(true, forKey: prefix + "offered"); call.resolve() }
    @objc func setReminder(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let center = UNUserNotificationCenter.current()
            self.defaults.set(true, forKey: self.prefix + "offered")
            // OFF supersedes an in-flight permission/add request. A late callback
            // cannot re-arm a letter after account erasure or explicit opt-out.
            guard call.getBool("enabled") == true else {
                self.reminderGeneration += 1
                self.wanted = false
                center.removePendingNotificationRequests(withIdentifiers: self.letterIDs + [self.reminderID])
                center.removeDeliveredNotifications(withIdentifiers: self.letterIDs + [self.reminderID])
                self.state(call); return
            }
            guard !self.reminderBusy else { call.reject("Bir işlem sürüyor."); return }
            self.reminderBusy = true
            self.reminderGeneration += 1
            let generation = self.reminderGeneration
            center.requestAuthorization(options: [.alert]) { granted, error in
                DispatchQueue.main.async {
                    guard generation == self.reminderGeneration, granted, error == nil else {
                        self.reminderBusy = false; self.state(call); return
                    }
                    self.wanted = true
                    self.deliver(generation) { error in
                        self.reminderBusy = false
                        if let error = error { call.reject(error.localizedDescription) } else { self.state(call) }
                    }
                }
            }
        }
    }
    @objc func requestReview(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            defer { call.resolve() }
            guard UIApplication.shared.applicationState == .active,
                let scene = self.bridge?.viewController?.view.window?.windowScene,
                scene.activationState == .foregroundActive else { return }
            self.recordDay()
            let days = self.defaults.array(forKey: self.prefix + "days") as? [Double] ?? []
            let version = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? ""
            let last = self.defaults.double(forKey: self.prefix + "reviewAt")
            guard days.count >= 3, !version.isEmpty,
                self.defaults.string(forKey: self.prefix + "reviewVersion") != version,
                Date().timeIntervalSince1970 - last > 120 * 86400 else { return }
            self.defaults.set(version, forKey: self.prefix + "reviewVersion")
            self.defaults.set(Date().timeIntervalSince1970, forKey: self.prefix + "reviewAt")
            if #available(iOS 16.0, *) { AppStore.requestReview(in: scene) }
            else { SKStoreReviewController.requestReview(in: scene) }
        }
    }
}
