import SwiftUI
import WidgetKit

enum Ink {
    static let gold = Color(red: 1, green: 0.788, blue: 0.224)
    static let night = Color(red: 0.114, green: 0.086, blue: 0.22)
    static let dusk = Color(red: 0.2, green: 0.102, blue: 0.482)
    static let violet = Color(red: 0.357, green: 0.18, blue: 0.878)
    static let soft = Color(red: 0.886, green: 0.859, blue: 1)
}
extension Font {
    static func game(_ size: CGFloat, _ weight: Font.Weight = .heavy) -> Font { .system(size: size, weight: weight, design: .rounded) }
}

struct TodayEntry: TimelineEntry {
    let date: Date
    let card: TodayCard?
    let picture: UIImage?
    var page: StampPage { StampPage(card: card, date: date) }
}

/// Now, then every midnight in Istanbul: the stamp row turns to the new day without opening the game.
struct TodayProvider: TimelineProvider {
    static let sample = TodayCard(v: 1, world: "Amsterdam'da Bahar", scene: "amsterdam", focus: 14, number: 321, piece: "Peynir tekeri", left: 1, done: 9, total: 20,
        line: "Peynir tekeri için 1 bölüm kaldı", days: [], opened: [], chests: [5, 10, 15, 20])
    private func entry(_ date: Date, sample: Bool = false) -> TodayEntry {
        let card = PhoneCards.load(), picture = PhoneCards.pictureURL.flatMap { UIImage(contentsOfFile: $0.path) }
        return TodayEntry(date: date, card: card ?? (sample ? Self.sample : nil), picture: card == nil ? nil : picture)
    }
    func placeholder(in context: Context) -> TodayEntry { TodayEntry(date: Date(), card: Self.sample, picture: nil) }
    func getSnapshot(in context: Context, completion: @escaping (TodayEntry) -> Void) { completion(entry(Date(), sample: context.isPreview)) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<TodayEntry>) -> Void) {
        let now = Date(), calendar = StampPage.calendar, midnight = calendar.startOfDay(for: now)
        let nights = (1...4).compactMap { calendar.date(byAdding: .day, value: $0, to: midnight) }
        completion(Timeline(entries: ([now] + nights).map { entry($0) }, policy: .atEnd))
    }
}

/// Pictures keep their own colors when the player tints the Home Screen.
extension Image {
    @ViewBuilder func fullColor() -> some View {
        if #available(iOS 18.0, *) { self.resizable().widgetAccentedRenderingMode(.fullColor) } else { self.resizable() }
    }
}

// MARK: Bugünkü dünya

struct WorldBackground: View {
    let entry: TodayEntry
    var body: some View {
        ZStack {
            LinearGradient(colors: [Ink.violet, Color("WidgetBackground")], startPoint: .top, endPoint: .bottom)
            if let picture = entry.picture { Image(uiImage: picture).resizable().scaledToFill() }
            LinearGradient(stops: [.init(color: Ink.dusk.opacity(0.96), location: 0), .init(color: Ink.dusk.opacity(0.84), location: 0.42), .init(color: Ink.dusk.opacity(0.3), location: 0.72), .init(color: .clear, location: 1)],
                startPoint: .leading, endPoint: .trailing)
        }
    }
}
struct WeekRow: View {
    let page: StampPage
    private let letters = ["P", "S", "Ç", "P", "C", "C", "P"]
    var body: some View {
        HStack(spacing: 5) {
            ForEach(Array(page.week.enumerated()), id: \.offset) { index, day in
                VStack(spacing: 3) {
                    Text(letters[index]).font(.game(10, .bold)).foregroundStyle(day.today ? Ink.gold : Ink.soft)
                    ZStack {
                        Circle().fill(day.stamped ? Ink.gold : Color.white.opacity(day.future ? 0.1 : 0.2))
                        if day.today && !day.stamped { Circle().strokeBorder(Ink.gold, lineWidth: 2) }
                        if day.stamped { Image(systemName: "star.fill").font(.system(size: 11, weight: .black)).foregroundStyle(Color(red: 0.42, green: 0.27, blue: 0.02)) }
                    }.frame(width: 23, height: 23)
                }
            }
        }.accessibilityElement(children: .ignore).accessibilityLabel("Bu hafta \(page.week.filter { $0.stamped }.count) gün damga")
    }
}
struct WorldView: View {
    @Environment(\.widgetFamily) private var family
    let entry: TodayEntry
    var body: some View {
        switch family {
        case .accessoryRectangular: lock
        default: wide
        }
    }
    private var title: String { entry.card?.world ?? "Kelime Teneffüsü" }
    private var line: String { (entry.card?.line ?? "İlk bölümünü bitir, dünyan burada görünsün").replacingOccurrences(of: " bölüm kaldı", with: "\u{00A0}bölüm\u{00A0}kaldı") }
    private var wide: some View {
        GeometryReader { box in
            // On the narrowest phones the bird steps back so the week row stays whole.
            let bird: CGFloat = box.size.width < 280 ? 84 : box.size.width < 315 ? 94 : 106
            ZStack(alignment: .bottomTrailing) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.game(19, .black)).foregroundStyle(.white).lineLimit(1).minimumScaleFactor(0.75)
                    Text(line).font(.game(13, .bold)).foregroundStyle(Ink.gold).lineLimit(2).minimumScaleFactor(0.85).fixedSize(horizontal: false, vertical: true).widgetAccentable()
                    Spacer(minLength: 4)
                    WeekRow(page: entry.page)
                }.padding(.trailing, 60).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
                Image(entry.page.week.contains { $0.today && $0.stamped } ? "bird-fly" : "bird-wave").fullColor().scaledToFit().frame(width: bird, height: bird).offset(x: 14, y: 15).accessibilityHidden(true)
            }
        }.widgetURL(URL(string: "kelimeteneffusu://yolculuk"))
            .containerBackground(for: .widget) { WorldBackground(entry: entry) }
    }
    private var lock: some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(title).font(.game(15, .bold)).lineLimit(1).widgetAccentable()
            Text(line).font(.game(13, .semibold)).lineLimit(2).minimumScaleFactor(0.85)
        }.frame(maxWidth: .infinity, alignment: .leading)
            .widgetURL(URL(string: "kelimeteneffusu://yolculuk"))
            .containerBackground(for: .widget) { Color.clear }
    }
}
struct WorldWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "kelime.world", provider: TodayProvider()) { WorldView(entry: $0) }
            .configurationDisplayName("Bugünkü dünyan")
            .description("Neredesin, sıradaki çıkartmaya kaç bölüm kaldı ve bu haftaki damgaların.")
            .supportedFamilies([.systemMedium, .accessoryRectangular])
    }
}

// MARK: Yol sandığı

struct ChestView: View {
    @Environment(\.widgetFamily) private var family
    let entry: TodayEntry
    private var page: StampPage { entry.page }
    private var lead: String {
        switch page.chest {
        case .ready: return "Sandığın hazır"
        case .days(let n): return "Sandığa \(n) gün"
        case .finished: return "Bu ay tamam"
        }
    }
    var body: some View {
        switch family {
        case .accessoryCircular:
            Gauge(value: page.progress) { Image(systemName: "suitcase.fill") } currentValueLabel: {
                if case .days(let n) = page.chest { Text("\(n)").font(.game(20, .black)) } else { Image(systemName: "star.fill") }
            }.gaugeStyle(.accessoryCircular).widgetAccentable().accessibilityLabel("Yol sandığı. " + lead)
                .widgetURL(URL(string: "kelimeteneffusu://sandik")).containerBackground(for: .widget) { Color.clear }
        default:
            VStack(alignment: .leading, spacing: 0) {
                Text(lead).font(.game(16, .black)).foregroundStyle(Ink.gold).lineLimit(1).minimumScaleFactor(0.75).widgetAccentable()
                Image(page.chest == .ready ? "suitcase-open" : "suitcase").fullColor().scaledToFit().padding(.vertical, page.chest == .ready ? -5 : -12).frame(maxWidth: .infinity, maxHeight: .infinity).accessibilityHidden(true)
                GeometryReader { box in
                    ZStack(alignment: .leading) {
                        Capsule().fill(Color.white.opacity(0.24))
                        Capsule().fill(Ink.gold).frame(width: max(10, box.size.width * page.progress))
                    }
                }.frame(height: 9).accessibilityHidden(true)
                Text("Bu ay \(page.stamps) damga").font(.game(12, .bold)).foregroundStyle(Ink.soft).padding(.top, 5).lineLimit(1)
            }.widgetURL(URL(string: "kelimeteneffusu://sandik"))
                .containerBackground(for: .widget) { LinearGradient(colors: [Color(red: 0.494, green: 0.314, blue: 0.965), Color(red: 0.204, green: 0.114, blue: 0.537)], startPoint: .top, endPoint: .bottom) }
        }
    }
}
struct ChestWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "kelime.chest", provider: TodayProvider()) { ChestView(entry: $0) }
            .configurationDisplayName("Yol sandığı")
            .description("Bir sonraki sandığa kaç damga kaldı.")
            .supportedFamilies([.systemSmall, .accessoryCircular])
    }
}

@main
struct KelimeWidgets: WidgetBundle {
    var body: some Widget {
        WorldWidget()
        ChestWidget()
        RoomActivity()
    }
}
