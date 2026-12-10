import UIKit
import QuartzCore
import CoreHaptics
import Capacitor

/// Short, prepared impacts. No timers or pulse queue: feedback never owns input.
@objc(GameHapticsPlugin)
public class GameHapticsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GameHapticsPlugin"
    public let jsName = "GameHaptics"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "selectionStart", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "selectionChanged", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "selectionEnd", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "word", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "landing", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "complete", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "menu", returnType: CAPPluginReturnPromise)
    ]
    private var letter: UIImpactFeedbackGenerator?
    private var wordImpact: UIImpactFeedbackGenerator?
    private var menuImpact: UIImpactFeedbackGenerator?
    private var landingImpact: UIImpactFeedbackGenerator?
    private var success: UINotificationFeedbackGenerator?
    private var selecting = false
    private var lastLetter = -Double.infinity
    private var inactiveObserver: NSObjectProtocol?
    // Word reward ("Güm-güm"): two deep beats, the second stronger, with a short ring.
    // Core Haptics only for the reward; letter ticks keep their original generator and strength.
    private let supportsCore = CHHapticEngine.capabilitiesForHardware().supportsHaptics
    private var engine: CHHapticEngine?
    private var rewardPlayer: CHHapticPatternPlayer?

    public override func load() {
        inactiveObserver = NotificationCenter.default.addObserver(
            forName: UIApplication.willResignActiveNotification, object: nil, queue: .main
        ) { [weak self] _ in self?.reset() }
    }
    deinit { if let observer = inactiveObserver { NotificationCenter.default.removeObserver(observer) } }

    private func reset() {
        stopReward(); engine?.stop(completionHandler: nil); engine = nil
        selecting = false
        letter = nil; wordImpact = nil; menuImpact = nil; landingImpact = nil; success = nil
        lastLetter = -Double.infinity
    }
    private func onMain(_ call: CAPPluginCall, pulse: Bool = false, _ action: @escaping () -> Void) {
        let requested = CACurrentMediaTime()
        DispatchQueue.main.async { [weak self] in
            defer { call.resolve() }
            guard let self = self else { return }
            guard UIApplication.shared.applicationState == .active else { self.reset(); return }
            // A delayed main-thread pulse feels detached from the finger. Drop it.
            guard !pulse || CACurrentMediaTime() - requested < 0.10 else { return }
            action()
        }
    }
    @objc func selectionStart(_ call: CAPPluginCall) {
        onMain(call) {
            // A new drag always wins: cut the rest of a reward still ringing.
            self.stopReward()
            self.selecting = true
            self.letter = self.letter ?? UIImpactFeedbackGenerator(style: .rigid)
            self.wordImpact = self.wordImpact ?? UIImpactFeedbackGenerator(style: .medium)
            self.success = self.success ?? UINotificationFeedbackGenerator()
            self.letter?.prepare(); self.wordImpact?.prepare(); self.success?.prepare()
            // Warm the reward engine off the main thread so the word reward never waits for it.
            self.coreEngine()?.start(completionHandler: nil)
        }
    }
    @objc func selectionChanged(_ call: CAPPluginCall) {
        onMain(call, pulse: true) {
            let now = CACurrentMediaTime()
            guard self.selecting, now - self.lastLetter >= 0.045 else { return }
            self.lastLetter = now
            self.letter?.impactOccurred(intensity: 0.78)
            self.letter?.prepare(); self.wordImpact?.prepare()
        }
    }
    @objc func selectionEnd(_ call: CAPPluginCall) {
        onMain(call) { self.selecting = false; self.letter = nil }
    }
    @objc func word(_ call: CAPPluginCall) {
        onMain(call, pulse: true) {
            self.selecting = false
            self.wordImpact = self.wordImpact ?? UIImpactFeedbackGenerator(style: .medium)
            self.landingImpact = self.landingImpact ?? UIImpactFeedbackGenerator(style: .light)
            self.landingImpact?.prepare()
            let level = min(2, max(0, call.getInt("level") ?? 0))
            if !self.playPattern(self.wordReward(level: level)) {
                self.wordImpact?.impactOccurred(intensity: 1)
                self.wordImpact?.prepare()
            }
        }
    }
    @objc func landing(_ call: CAPPluginCall) {
        onMain(call, pulse: true) {
            self.landingImpact = self.landingImpact ?? UIImpactFeedbackGenerator(style: .light)
            self.landingImpact?.impactOccurred(intensity: 0.95)
            self.landingImpact?.prepare()
        }
    }
    @objc func complete(_ call: CAPPluginCall) {
        onMain(call, pulse: true) {
            self.selecting = false
            if !self.playPattern(self.completeReward()) {
                self.success = self.success ?? UINotificationFeedbackGenerator()
                self.success?.notificationOccurred(.success)
            }
        }
    }
    @objc func menu(_ call: CAPPluginCall) {
        onMain(call, pulse: true) {
            self.menuImpact = self.menuImpact ?? UIImpactFeedbackGenerator(style: .light)
            self.menuImpact?.impactOccurred(intensity: 0.85)
            self.menuImpact?.prepare()
        }
    }

    // MARK: Core Haptics reward patterns (each at most 0.35 s)
    private func coreEngine() -> CHHapticEngine? {
        guard supportsCore else { return nil }
        if let engine = engine { return engine }
        do {
            let created = try CHHapticEngine()
            created.playsHapticsOnly = true
            created.isAutoShutdownEnabled = true
            // A late callback from an old engine must not drop a newer one.
            let forget: () -> Void = { [weak self, weak created] in
                DispatchQueue.main.async {
                    guard let self = self, self.engine === created else { return }
                    self.engine = nil; self.rewardPlayer = nil
                }
            }
            created.resetHandler = { forget() }
            created.stoppedHandler = { _ in forget() }
            engine = created
            return created
        } catch { return nil }
    }
    private func stopReward() {
        try? rewardPlayer?.stop(atTime: CHHapticTimeImmediate)
        rewardPlayer = nil
    }
    private func playPattern(_ events: [CHHapticEvent]) -> Bool {
        guard let engine = coreEngine() else { return false }
        do {
            try engine.start()
            let player = try engine.makePlayer(with: try CHHapticPattern(events: events, parameters: []))
            stopReward()
            try player.start(atTime: CHHapticTimeImmediate)
            rewardPlayer = player
            return true
        } catch {
            self.engine = nil
            return false
        }
    }
    private func beat(_ time: TimeInterval, intensity: Float, sharpness: Float, ring: TimeInterval) -> [CHHapticEvent] {
        [
            CHHapticEvent(eventType: .hapticTransient, parameters: [
                CHHapticEventParameter(parameterID: .hapticIntensity, value: intensity),
                CHHapticEventParameter(parameterID: .hapticSharpness, value: sharpness)
            ], relativeTime: time),
            CHHapticEvent(eventType: .hapticContinuous, parameters: [
                CHHapticEventParameter(parameterID: .hapticIntensity, value: intensity * 0.5),
                CHHapticEventParameter(parameterID: .hapticSharpness, value: 0.06),
                CHHapticEventParameter(parameterID: .sustained, value: 0),
                CHHapticEventParameter(parameterID: .decayTime, value: Float(ring))
            ], relativeTime: time, duration: ring)
        ]
    }
    private func spark(_ time: TimeInterval, intensity: Float) -> CHHapticEvent {
        CHHapticEvent(eventType: .hapticTransient, parameters: [
            CHHapticEventParameter(parameterID: .hapticIntensity, value: intensity),
            CHHapticEventParameter(parameterID: .hapticSharpness, value: 0.9)
        ], relativeTime: time)
    }
    /// 0: Güm-güm. 1: plus one spark (two quick words). 2: plus two sparks (a run).
    private func wordReward(level: Int) -> [CHHapticEvent] {
        var events = beat(0, intensity: 0.72, sharpness: 0.2, ring: 0.05) + beat(0.12, intensity: 1, sharpness: 0.32, ring: 0.12)
        if level >= 1 { events.append(spark(0.25, intensity: 0.6)) }
        if level >= 2 { events.append(spark(0.31, intensity: 0.75)) }
        return events
    }
    /// Last word: Güm-güm, then a rising swell into the chapter celebration.
    private func completeReward() -> [CHHapticEvent] {
        let swell = CHHapticEvent(eventType: .hapticContinuous, parameters: [
            CHHapticEventParameter(parameterID: .hapticIntensity, value: 0.9),
            CHHapticEventParameter(parameterID: .hapticSharpness, value: 0.25),
            CHHapticEventParameter(parameterID: .attackTime, value: 0.1),
            CHHapticEventParameter(parameterID: .decayTime, value: 0.06),
            CHHapticEventParameter(parameterID: .sustained, value: 0)
        ], relativeTime: 0.2, duration: 0.15)
        return beat(0, intensity: 0.8, sharpness: 0.22, ring: 0.05) + beat(0.11, intensity: 1, sharpness: 0.35, ring: 0.08) + [swell]
    }
}
