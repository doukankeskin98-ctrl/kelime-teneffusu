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

/// The few sentences the phone writes itself. They follow the language the game is played in, which the game
/// writes next to its card; a phone where the game was never opened shows its own language.
struct Say {
    enum Line: Int, CaseIterable {
        case room, stale, active, finished, allReady, preparing, waiting, you, others, free
        case empty, week, chestReady, chestDays, chestDone, stamps, chest
        case worldName, worldNote, chestName, chestNote, sampleWorld, samplePiece, sampleLine
    }
    static let languages = ["tr", "en", "de", "es", "fr"]
    static let key = "language"
    let language: String
    init(_ language: String?) { self.language = language.flatMap { Say.languages.contains($0) ? $0 : nil } ?? "tr" }
    /// The language of the game on this phone.
    static var now: Say {
        if let chosen = PhoneCards.defaults?.string(forKey: key) { return Say(chosen) }
        let device = Locale.preferredLanguages.first.map { String($0.prefix(2)) } ?? "tr"
        return Say(languages.contains(device) ? device : "en")
    }
    static func remember(_ language: String?) {
        guard let language = language, languages.contains(language) else { return }
        PhoneCards.defaults?.set(language, forKey: key)
    }
    /// Monday first.
    var weekdays: [String] { (Say.days[language] ?? "PSÇPCCP").map { String($0) } }
    private static let days = ["tr": "PSÇPCCP", "en": "MTWTFSS", "de": "MDMDFSS", "es": "LMXJVSD", "fr": "LMMJVSD"]
    /// `n` stands where the sentence says "#"; "one/many" picks the word that goes with it.
    func callAsFunction(_ line: Line, _ n: Int = 0) -> String {
        let text = (Say.lines[language] ?? Say.lines["tr"]!)[line.rawValue].replacingOccurrences(of: "#", with: String(n))
        guard let open = text.firstIndex(of: "["), let close = text.firstIndex(of: "]"), open < close else { return text }
        let forms = text[text.index(after: open)..<close].split(separator: "/", omittingEmptySubsequences: false)
        let one = language == "fr" ? n < 2 : n == 1
        return text[..<open] + String(one ? forms[0] : forms[forms.count - 1]) + text[text.index(after: close)...]
    }
    /// In the order of `Line`.
    static let lines: [String: [String]] = [
        "tr": ["Özel oda", "Oyuna dönüp odana bak", "Maç başladı, sahaya çık", "Maç bitti", "Herkes hazır", "Oyuncular hazırlanıyor", "Arkadaşların bekleniyor", "Sen", "oyuncu", "bekleniyor",
               "İlk bölümünü bitir, dünyan burada görünsün", "Bu hafta # gün damga", "Sandığın hazır", "Sandığa # gün", "Bu ay tamam", "Bu ay # damga", "Yol sandığı",
               "Bugünkü dünyan", "Neredesin, sıradaki çıkartmaya kaç bölüm kaldı ve bu haftaki damgaların.", "Yol sandığı", "Bir sonraki sandığa kaç damga kaldı.",
               "Amsterdam'da Bahar", "Peynir tekeri", "Peynir tekeri için 1 bölüm kaldı"],
        "en": ["Private room", "Open the game to see your room", "The match is on, jump in", "Match over", "Everyone is ready", "Players are getting ready", "Waiting for your friends", "You", "players", "free",
               "Finish your first level and your world appears here", "# [stamp/stamps] this week", "Your chest is ready", "# [day/days] to a chest", "All done this month", "# [stamp/stamps] this month", "Travel chest",
               "Your world today", "Where you are, how close the next sticker is, and this week’s stamps.", "Travel chest", "How many stamps to the next chest.",
               "Spring in Amsterdam", "Cheese wheel", "1 level to Cheese wheel"],
        "de": ["Privater Raum", "Öffne das Spiel für deinen Raum", "Das Match läuft, los geht’s", "Match beendet", "Alle sind bereit", "Alle machen sich bereit", "Warten auf deine Freunde", "Du", "Spieler", "frei",
               "Schaffe dein erstes Level, dann erscheint deine Welt hier", "# Stempel diese Woche", "Deine Truhe ist bereit", "Noch # [Tag/Tage] bis zur Truhe", "Diesen Monat geschafft", "# Stempel im Monat", "Reisetruhe",
               "Deine Welt heute", "Wo du bist, wie nah der nächste Sticker ist und deine Stempel dieser Woche.", "Reisetruhe", "Wie viele Stempel noch bis zur nächsten Truhe.",
               "Frühling in Amsterdam", "Käselaib", "Noch 1 Level bis Käselaib"],
        "es": ["Sala privada", "Abre el juego para ver tu sala", "La partida ha empezado", "Partida terminada", "Todo el mundo está listo", "Se están preparando", "Esperando a tus amigos", "Tú", "jugadores", "libre",
               "Termina tu primer nivel y tu mundo aparecerá aquí", "# [sello/sellos] esta semana", "Tu cofre está listo", "[Falta/Faltan] # d. para el cofre", "Este mes, completo", "# [sello/sellos] este mes", "Cofre de viaje",
               "Tu mundo de hoy", "Dónde estás, cuánto falta para la próxima pegatina y tus sellos de la semana.", "Cofre de viaje", "Cuántos sellos faltan para el próximo cofre.",
               "Primavera en Ámsterdam", "Rueda de queso", "1 nivel para Rueda de queso"],
        "fr": ["Salon privé", "Ouvre le jeu pour voir ton salon", "Le match a commencé", "Match terminé", "Tout le monde est prêt", "Tout le monde se prépare", "En attente de tes amis", "Toi", "joueurs", "libre",
               "Termine ton premier niveau et ton monde apparaîtra ici", "# [tampon/tampons] cette semaine", "Ton coffre est prêt", "Coffre dans # [jour/jours]", "Mois terminé", "# [tampon/tampons] ce mois-ci", "Coffre de voyage",
               "Ton monde du jour", "Où tu es, combien de niveaux avant le prochain autocollant et tes tampons de la semaine.", "Coffre de voyage", "Combien de tampons avant le prochain coffre.",
               "Printemps à Amsterdam", "Meule de fromage", "1 niveau avant Meule de fromage"]
    ]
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
    /// The language the game is played in.
    var language: String?
}
#endif
