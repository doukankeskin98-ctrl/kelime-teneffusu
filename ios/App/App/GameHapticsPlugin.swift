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
    // Word reward: a light ripple that runs through the word's letters on the same beat as the
    // on-screen letter wave, then "Güm-güm" (two beats, the second stronger) as the ink settles.
    // Core Haptics only for the reward; letter ticks keep their original generator and strength.
    private let supportsCore = CHHapticEngine.capabilitiesForHardware().supportsHaptics
    // Creating, starting and loading the engine are blocking calls to the haptic server. They used to run
    // on the main thread at the very moment a finger went down, so the first drawing after a pause for
    // thought waited for them. Everything about the engine now lives on this queue, and only there.
    private let core = DispatchQueue(label: "chat.healica.kelime.haptics", qos: .userInteractive)
    private var engine: CHHapticEngine?
    private var engineRunning = false
    private var rewardPlayer: CHHapticPatternPlayer?
    /// Media time until which the reward's Güm-güm must not be cut by the next drag.
    private var rewardBeatsEnd: CFTimeInterval = 0

    public override func load() {
        inactiveObserver = NotificationCenter.default.addObserver(
            forName: UIApplication.willResignActiveNotification, object: nil, queue: .main
        ) { [weak self] _ in self?.reset() }
    }
    deinit { if let observer = inactiveObserver { NotificationCenter.default.removeObserver(observer) } }

    private func reset() {
        core.async { self.stopReward(); self.engine?.stop(completionHandler: nil); self.engineRunning = false }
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
            // A new drag cuts the rest of a reward still ringing, but never its Güm-güm:
            // a fast player starts the next word before the ripple's beats have landed.
            self.selecting = true
            self.letter = self.letter ?? UIImpactFeedbackGenerator(style: .rigid)
            self.letter?.prepare()
            guard self.supportsCore else {
                // Without Core Haptics these two are the word reward itself; keep them ready.
                self.wordImpact = self.wordImpact ?? UIImpactFeedbackGenerator(style: .medium)
                self.success = self.success ?? UINotificationFeedbackGenerator()
                self.wordImpact?.prepare(); self.success?.prepare()
                return
            }
            self.core.async {
                self.stopRewardAfterBeats()
                // Warm here, so the word reward never waits for the engine.
                self.runEngine()
            }
        }
    }
    @objc func selectionChanged(_ call: CAPPluginCall) {
        onMain(call, pulse: true) {
            let now = CACurrentMediaTime()
            guard self.selecting, now - self.lastLetter >= 0.045 else { return }
            self.lastLetter = now
            self.letter?.impactOccurred(intensity: 0.78)
            self.letter?.prepare(); if !self.supportsCore { self.wordImpact?.prepare() }
        }
    }
    @objc func selectionEnd(_ call: CAPPluginCall) {
        // The generator is kept: the next stroke only prepares it again instead of building a new one.
        onMain(call) { self.selecting = false }
    }
    @objc func word(_ call: CAPPluginCall) {
        onMain(call, pulse: true) {
            self.selecting = false
            self.wordImpact = self.wordImpact ?? UIImpactFeedbackGenerator(style: .medium)
            self.landingImpact = self.landingImpact ?? UIImpactFeedbackGenerator(style: .light)
            self.landingImpact?.prepare()
            let level = min(2, max(0, call.getInt("level") ?? 0))
            let letters = min(13, max(0, call.getInt("letters") ?? 0))
            let accent = call.getBool("accent") ?? false
            self.playReward(keep: Self.beatsEnd(letters: letters), { self.wordReward(level: level, letters: letters, accent: accent) }) {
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
            let letters = min(13, max(0, call.getInt("letters") ?? 0))
            self.playReward(keep: Self.beatsEnd(letters: letters), { self.completeReward(letters: letters) }) {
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

    // MARK: Core Haptics reward patterns (ripple ≤ 0.48 s, then at most 0.48 s)
    /// Plays the pattern from the haptics queue; `fallback` runs on the main thread if the engine cannot.
    private func playReward(keep: TimeInterval, _ events: @escaping () -> [CHHapticEvent], fallback: @escaping () -> Void) {
        guard supportsCore else { fallback(); return }
        core.async { [weak self] in
            guard let self = self else { return }
            if !self.playPattern(events(), keep: keep) { DispatchQueue.main.async(execute: fallback) }
        }
    }
    // Everything below down to `beatsEnd` runs on `core` only.
    /// One engine for the life of the app. An idle stop or a trip to the background only stops it;
    /// it is started again, not rebuilt. A reset of the haptic server is the one case that drops it.
    private func coreEngine() -> CHHapticEngine? {
        if let engine = engine { return engine }
        guard supportsCore, let created = try? CHHapticEngine() else { return nil }
        created.playsHapticsOnly = true
        created.isAutoShutdownEnabled = true
        // A late callback from an old engine must not touch a newer one.
        created.stoppedHandler = { [weak self, weak created] _ in
            self?.core.async {
                guard let self = self, self.engine === created else { return }
                self.engineRunning = false; self.rewardPlayer = nil
            }
        }
        created.resetHandler = { [weak self, weak created] in
            self?.core.async {
                guard let self = self, self.engine === created else { return }
                self.engine = nil; self.engineRunning = false; self.rewardPlayer = nil
            }
        }
        engine = created
        return created
    }
    /// The running engine, started if it was idle; nil when the phone refuses it.
    @discardableResult private func runEngine() -> CHHapticEngine? {
        guard let engine = coreEngine() else { return nil }
        if engineRunning { return engine }
        do { try engine.start(); engineRunning = true; return engine } catch { self.engine = nil; return nil }
    }
    private func stopReward() {
        try? rewardPlayer?.stop(atTime: CHHapticTimeImmediate)
        rewardPlayer = nil
    }
    private func stopRewardAfterBeats() {
        let wait = rewardBeatsEnd - CACurrentMediaTime()
        guard wait > 0, let player = rewardPlayer else { stopReward(); return }
        core.asyncAfter(deadline: .now() + wait) { [weak self] in
            guard let self = self, self.rewardPlayer === player else { return }
            self.stopReward()
        }
    }
    private func playPattern(_ events: [CHHapticEvent], keep: TimeInterval) -> Bool {
        // The engine may have stopped a moment ago without its callback having arrived yet: a failed
        // first try starts it again once before giving up.
        for _ in 0..<2 {
            guard let engine = runEngine() else { return false }
            do {
                let player = try engine.makePlayer(with: try CHHapticPattern(events: events, parameters: []))
                stopReward()
                try player.start(atTime: CHHapticTimeImmediate)
                rewardPlayer = player
                rewardBeatsEnd = CACurrentMediaTime() + keep
                return true
            } catch { engineRunning = false }
        }
        engine = nil
        return false
    }
    /// When the reward's two beats have rung out: thunk + second beat + its ring.
    static func beatsEnd(letters: Int) -> TimeInterval {
        let step = waveStep(letters: letters)
        return (step > 0 ? Double(letters - 1) * step + 0.05 : 0) + 0.11 + 0.12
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
    /// Same rhythm as lib/game/word-celebration.ts waveStep: about 280 ms across the word,
    /// 40–70 ms per letter. 0 for a word too short to ripple.
    static func waveStep(letters: Int) -> TimeInterval {
        guard letters >= 2 else { return 0 }
        let ms = min(70.0, max(40.0, (280.0 / Double(letters)).rounded()))
        return ms / 1000
    }
    /// One light tap per letter, rising a little, sharp enough to read as "clicking into place".
    private func ripple(letters: Int) -> (events: [CHHapticEvent], thunk: TimeInterval) {
        let step = Self.waveStep(letters: letters)
        guard step > 0 else { return ([], 0) }
        var events: [CHHapticEvent] = []
        for i in 0..<letters {
            let rise = Float(i) / Float(max(1, letters - 1))
            events.append(CHHapticEvent(eventType: .hapticTransient, parameters: [
                CHHapticEventParameter(parameterID: .hapticIntensity, value: 0.34 + 0.26 * rise),
                CHHapticEventParameter(parameterID: .hapticSharpness, value: 0.55)
            ], relativeTime: Double(i) * step))
        }
        // The thunk lands 50 ms after the last letter starts its pop (THUNK_AFTER_WAVE_MS).
        return (events, Double(letters - 1) * step + 0.05)
    }
    /// Ripple, then Güm-güm. accent (long or hidden word): a short crackle like the sparks on screen.
    /// level 1 / 2 (quick consecutive words): one or two bright sparks after it.
    private func wordReward(level: Int, letters: Int, accent: Bool) -> [CHHapticEvent] {
        let (rippleEvents, t) = ripple(letters: letters)
        var events = rippleEvents
            + beat(t, intensity: 0.85, sharpness: 0.32, ring: 0.05)
            + beat(t + 0.11, intensity: 1, sharpness: 0.42, ring: 0.12)
        var after = t + 0.25
        if accent {
            for (i, intensity) in [Float(0.5), 0.42, 0.34].enumerated() { events.append(spark(after + Double(i) * 0.05, intensity: intensity)) }
            after += 0.17
        }
        if level >= 1 { events.append(spark(after, intensity: 0.6)) }
        if level >= 2 { events.append(spark(after + 0.06, intensity: 0.75)) }
        return events
    }
    /// Last word: ripple, Güm-güm, then a rising swell into the chapter celebration.
    private func completeReward(letters: Int) -> [CHHapticEvent] {
        let (rippleEvents, t) = ripple(letters: letters)
        let swell = CHHapticEvent(eventType: .hapticContinuous, parameters: [
            CHHapticEventParameter(parameterID: .hapticIntensity, value: 0.9),
            CHHapticEventParameter(parameterID: .hapticSharpness, value: 0.25),
            CHHapticEventParameter(parameterID: .attackTime, value: 0.1),
            CHHapticEventParameter(parameterID: .decayTime, value: 0.06),
            CHHapticEventParameter(parameterID: .sustained, value: 0)
        ], relativeTime: t + 0.2, duration: 0.15)
        return rippleEvents + beat(t, intensity: 0.85, sharpness: 0.3, ring: 0.05) + beat(t + 0.11, intensity: 1, sharpness: 0.4, ring: 0.08) + [swell]
    }
}
