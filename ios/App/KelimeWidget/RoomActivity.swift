import ActivityKit
import SwiftUI
import WidgetKit

/// A private room on the Lock Screen and in the Dynamic Island. Seats use the match's own ink colors.
struct RoomActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: RoomAttributes.self) { context in
            RoomBanner(context: context)
                .activityBackgroundTint(Ink.night.opacity(0.92)).activitySystemActionForegroundColor(.white)
                .widgetURL(URL(string: "kelimeteneffusu://arena"))
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label { Text("Özel oda").font(.game(15)) } icon: { Image("AppMark").resizable().frame(width: 26, height: 26).clipShape(RoundedRectangle(cornerRadius: 7)) }
                }
                DynamicIslandExpandedRegion(.trailing) { RoomClock(state: context.state).font(.game(20, .black)).foregroundStyle(Ink.gold) }
                DynamicIslandExpandedRegion(.bottom) { SeatRow(state: context.state) }
            } compactLeading: {
                // The small slot takes a picture of its own size: a larger one can keep the whole card from opening.
                Image("bird-mini").resizable().scaledToFit().frame(width: 26, height: 26)
            } compactTrailing: {
                Text("\(context.state.seats.count)/\(context.state.seats.count + context.state.open)").font(.game(15, .black)).foregroundStyle(Ink.gold)
            } minimal: {
                Text("\(context.state.seats.count)").font(.game(15, .black)).foregroundStyle(Ink.gold)
            }.widgetURL(URL(string: "kelimeteneffusu://arena")).keylineTint(Ink.gold)
        }
    }
}
private struct RoomBanner: View {
    let context: ActivityViewContext<RoomAttributes>
    private var state: RoomAttributes.ContentState { context.state }
    private var note: String {
        if context.isStale { return "Oyuna dönüp odana bak" }
        switch state.phase {
        case "active": return "Maç başladı, sahaya çık"
        case "finished": return "Maç bitti"
        case "ready": return state.seats.allSatisfy(\.ready) ? "Herkes hazır" : "Oyuncular hazırlanıyor"
        default: return "Arkadaşların bekleniyor"
        }
    }
    var body: some View {
        VStack(spacing: 11) {
            HStack(spacing: 9) {
                Image("AppMark").resizable().frame(width: 30, height: 30).clipShape(RoundedRectangle(cornerRadius: 8)).accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 0) {
                    Text("Özel oda · \(context.attributes.code)").font(.game(15)).foregroundStyle(.white).lineLimit(1).minimumScaleFactor(0.8)
                    Text(note).font(.game(13, .semibold)).foregroundStyle(Ink.soft).lineLimit(1)
                }
                Spacer(minLength: 6)
                if !context.isStale { RoomClock(state: state).font(.game(23, .black)).foregroundStyle(Ink.gold) }
            }
            SeatRow(state: state)
        }.padding(15)
    }
}
private struct RoomClock: View {
    let state: RoomAttributes.ContentState
    var body: some View {
        if state.phase == "active", let ends = state.ends, ends > Date() {
            Text(timerInterval: Date()...ends, countsDown: true).modifier(ClockFace())
        } else if state.phase == "waiting" || state.phase == "ready" {
            Text(state.since, style: .timer).modifier(ClockFace())
        }
    }
}
/// On the dimmed always-on screen the system writes "1 dakika" where "1:30" stood: it stays on one line and shrinks.
private struct ClockFace: ViewModifier {
    func body(content: Content) -> some View {
        content.monospacedDigit().lineLimit(1).minimumScaleFactor(0.45).multilineTextAlignment(.trailing).frame(maxWidth: 84, alignment: .trailing)
    }
}
private struct SeatRow: View {
    let state: RoomAttributes.ContentState
    /// The same order as the shared board: purple, orange, turquoise, pink.
    private let inks: [Color] = [Color(red: 0.655, green: 0.545, blue: 1), Color(red: 1, green: 0.627, blue: 0.227), Color(red: 0.2, green: 0.8, blue: 0.78), Color(red: 1, green: 0.51, blue: 0.71)]
    private var shown: ArraySlice<RoomAttributes.Seat> { state.seats.prefix(state.seats.count > 5 ? 4 : 5) }
    var body: some View {
        HStack(alignment: .top, spacing: 8) {
            ForEach(Array(shown.enumerated()), id: \.offset) { index, seat in
                chair(name: seat.you ? "Sen" : seat.name) {
                    ZStack {
                        Circle().fill(inks[index % inks.count])
                        if seat.you { Image("bird-wave").resizable().scaledToFit().padding(3) }
                        else { Text(seat.name.first.map { String($0).uppercased(with: Locale(identifier: "tr")) } ?? "?").font(.game(18, .black)).foregroundStyle(Ink.night) }
                        Circle().strokeBorder(seat.ready ? Ink.gold : .white.opacity(0.85), lineWidth: 2.5)
                    }
                }
            }
            if state.seats.count > shown.count {
                chair(name: "oyuncu") { ZStack { Circle().fill(.white.opacity(0.16)); Text("+\(state.seats.count - shown.count)").font(.game(15, .black)).foregroundStyle(.white) } }
            }
            ForEach(0..<max(0, min(state.open, 4 - shown.count)), id: \.self) { _ in
                chair(name: "bekleniyor") {
                    ZStack { Circle().strokeBorder(.white.opacity(0.6), style: StrokeStyle(lineWidth: 2, dash: [4, 3])); Text("?").font(.game(16, .black)).foregroundStyle(.white.opacity(0.8)) }
                }.opacity(0.8)
            }
        }.frame(maxWidth: .infinity)
    }
    private func chair<Face: View>(name: String, @ViewBuilder face: () -> Face) -> some View {
        VStack(spacing: 4) {
            face().frame(width: 40, height: 40)
            Text(name).font(.game(12, .bold)).foregroundStyle(Ink.soft).lineLimit(1).minimumScaleFactor(0.75)
        }.frame(maxWidth: .infinity)
    }
}
