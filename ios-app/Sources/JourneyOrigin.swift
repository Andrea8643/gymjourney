import Foundation

enum JourneyOrigin {
    static let home = URL(string: "https://andrea8643.github.io/gymjourney/")!
    static let callbackScheme = "gymjourney-personal"
    static let defaultShortcut = "Invia email"

    static func trusted(_ url: URL?) -> Bool {
        guard let url = url, let c = URLComponents(url: url, resolvingAgainstBaseURL: false),
              c.scheme == "https", c.host?.lowercased() == "andrea8643.github.io",
              c.user == nil, c.password == nil, c.port == nil || c.port == 443,
              c.path.hasPrefix("/gymjourney/"), !c.path.contains("\\") else { return false }
        return !c.path.split(separator: "/", omittingEmptySubsequences: false).contains(where: { $0 == "." || $0 == ".." })
    }
    static func trustedExport(_ url: URL?) -> Bool {
        if trusted(url) { return true }
        return url?.absoluteString.hasPrefix("blob:https://andrea8643.github.io/") == true
    }
    static func shortcutURL(_ name: String) -> URL? {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        var c = URLComponents()
        c.scheme = "shortcuts"; c.host = "x-callback-url"; c.path = "/run-shortcut"
        c.queryItems = [
            URLQueryItem(name: "name", value: trimmed),
            URLQueryItem(name: "x-success", value: "\(callbackScheme)://sync-complete"),
            URLQueryItem(name: "x-error", value: "\(callbackScheme)://sync-error"),
            URLQueryItem(name: "x-cancel", value: "\(callbackScheme)://sync-cancel")
        ]
        return c.url
    }
    static func callback(_ url: URL) -> String? {
        guard url.scheme == callbackScheme, let h = url.host,
              ["sync-complete", "sync-error", "sync-cancel"].contains(h) else { return nil }
        return h
    }
}
