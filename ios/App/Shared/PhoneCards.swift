import Foundation
#if canImport(ActivityKit)
import ActivityKit
#endif

/// Shared by the game and its widget extension. The game writes one small card into the app group;
/// the extension only reads it. The card holds no name, no account and no word of a puzzle.
enum PhoneCards {
    static let group = "group.com.kelimeteneffusu.game"
    static let key = "today.card"
    static let picture = "today-scene.jpg"
    static var defaults: UserDefaults? { UserDefaults(suiteName: group) }
    static var folder: URL? { FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) }
    static var pictureURL: URL? { folder?.appendingPathComponent(picture) }
    static func load() -> TodayCard? {
        guard let data = defaults?.data(forKey: key) else { return nil }
        return try? JSONDecoder().decode(TodayCard.self, from: data)
    }
}

struct TodayCard: Codable, Equatable {
    var v: Int
    var world: String
    var scene: String
    var focus: Double
    var number: Int?
    var piece: String?
    var left: Int
    var done: Int
    var total: Int
    var line: String
    var days: [String]
    var opened: [String]
    var chests: [Int]
}

/// The month's stamps, read for any day: the widget turns the page at midnight without the game.
/// The game counts days in Istanbul, so this does too.
struct StampPage {
    static let calendar: Calendar = {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = TimeZone(identifier: "Europe/Istanbul")!
        c.firstWeekday = 2
        return c
    }()
    static func id(_ date: Date) -> String {
        let p = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", p.year!, p.month!, p.day!)
    }
    enum Chest: Equatable { case ready, days(Int), finished }
    let stamps: Int
    let next: Int
    let from: Int
    let chest: Chest
    let week: [(id: String, stamped: Bool, today: Bool, future: Bool)]

    init(card: TodayCard?, date: Date) {
        let today = StampPage.id(date), month = String(today.prefix(7))
        let days = Set(card?.days ?? []), chests = (card?.chests ?? [5, 10, 15, 20]).sorted(), opened = Set(card?.opened ?? [])
        let count = days.filter { $0.hasPrefix(month) && $0 <= today }.count
        stamps = count
        next = chests.first { $0 > count } ?? chests.last ?? 20
        from = chests.last { $0 <= count } ?? 0
        if chests.contains(where: { $0 <= count && !opened.contains("\(month):\($0)") }) { chest = .ready }
        else if let goal = chests.first(where: { $0 > count }) { chest = .days(goal - count) }
        else { chest = .finished }
        let c = StampPage.calendar, start = c.dateInterval(of: .weekOfYear, for: date)?.start ?? date
        week = (0..<7).map { i in
            let id = StampPage.id(c.date(byAdding: .day, value: i, to: start.addingTimeInterval(43_200)) ?? date)
            return (id, days.contains(id), id == today, id > today)
        }
    }
    /// 0…1 from the last chest to the next one.
    var progress: Double { chest == .ready || chest == .finished ? 1 : Double(stamps - from) / Double(max(1, next - from)) }
}

#if canImport(ActivityKit)
/// A private room on the Lock Screen. Only nicknames the room already shows to everyone in it.
struct RoomAttributes: ActivityAttributes {
    struct Seat: Codable, Hashable {
        var name: String
        var ready: Bool
        var you: Bool
    }
    struct ContentState: Codable, Hashable {
        /// waiting · ready · active · finished
        var phase: String
        var seats: [Seat]
        /// Empty chairs still drawn, so the row does not jump when a friend sits down.
        var open: Int
        var since: Date
        var ends: Date?
    }
    var code: String
}
#endif
