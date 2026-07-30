// Best-effort WidgetKit implementation — written without access to Xcode or
// a macOS build in this environment, so it has not been compiled or run.
// Review against a real build before shipping.
import WidgetKit
import SwiftUI

struct WidgetData: Codable {
    var name: String
    var clockedIn: Bool
    var unreadCount: Int
    var streakCurrent: Int
    var nextTask: String?

    static let placeholder = WidgetData(name: "Staff", clockedIn: false, unreadCount: 0, streakCurrent: 0, nextTask: nil)
}

// Must match the App Group configured in targets/widget/expo-target.config.js
// and the group the main app writes widget-data.json into.
let appGroupId = "group.com.veltronpartners.app.widget"

func loadWidgetData() -> WidgetData {
    guard
        let containerURL = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroupId),
        let data = try? Data(contentsOf: containerURL.appendingPathComponent("widget-data.json")),
        let decoded = try? JSONDecoder().decode(WidgetData.self, from: data)
    else {
        return .placeholder
    }
    return decoded
}

struct VeltronEntry: TimelineEntry {
    let date: Date
    let data: WidgetData
}

struct VeltronProvider: TimelineProvider {
    func placeholder(in context: Context) -> VeltronEntry {
        VeltronEntry(date: Date(), data: .placeholder)
    }

    func getSnapshot(in context: Context, completion: @escaping (VeltronEntry) -> Void) {
        completion(VeltronEntry(date: Date(), data: loadWidgetData()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<VeltronEntry>) -> Void) {
        let entry = VeltronEntry(date: Date(), data: loadWidgetData())
        // Refresh every 15 minutes — the platform maximum WidgetKit allows.
        let nextRefresh = Calendar.current.date(byAdding: .minute, value: 15, to: Date())!
        completion(Timeline(entries: [entry], policy: .after(nextRefresh)))
    }
}

struct VeltronWidgetEntryView: View {
    @Environment(\.widgetFamily) var family
    var entry: VeltronProvider.Entry

    var body: some View {
        ZStack {
            Color(red: 0.204, green: 0.2, blue: 0.122) // #34331F

            VStack(alignment: .leading, spacing: 6) {
                Text("VELTRON")
                    .font(.system(size: 10, weight: .bold))
                    .foregroundColor(Color(red: 0.89, green: 0.639, blue: 0.114)) // #E3A31D

                Text(entry.data.name)
                    .font(.system(size: 16, weight: .bold))
                    .foregroundColor(.white)
                    .lineLimit(1)

                HStack(spacing: 6) {
                    Circle()
                        .fill(entry.data.clockedIn ? Color.green : Color.gray)
                        .frame(width: 8, height: 8)
                    Text(entry.data.clockedIn ? "Clocked in" : "Not clocked in")
                        .font(.system(size: 11))
                        .foregroundColor(.white.opacity(0.7))
                }

                HStack(spacing: 12) {
                    if entry.data.unreadCount > 0 {
                        Text("\(entry.data.unreadCount) unread")
                            .font(.system(size: 11, weight: .semibold))
                            .padding(.horizontal, 6)
                            .padding(.vertical, 2)
                            .background(Color(red: 0.89, green: 0.639, blue: 0.114))
                            .foregroundColor(Color(red: 0.204, green: 0.2, blue: 0.122))
                            .cornerRadius(6)
                    }
                    Text("🔥 \(entry.data.streakCurrent)")
                        .font(.system(size: 11))
                        .foregroundColor(.white.opacity(0.7))
                }

                if family == .systemMedium, let nextTask = entry.data.nextTask {
                    Text(nextTask)
                        .font(.system(size: 12))
                        .foregroundColor(.white.opacity(0.85))
                        .lineLimit(2)
                        .padding(.top, 4)
                }
            }
            .padding(12)
        }
    }
}

struct VeltronWidget: Widget {
    let kind: String = "VeltronWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: VeltronProvider()) { entry in
            VeltronWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("Veltron")
        .description("Clock-in status, unread messages, and streak at a glance.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
