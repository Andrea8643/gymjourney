import Foundation
@main struct OriginTests {
    static func main() {
        let good = ["https://andrea8643.github.io/gymjourney/", "https://andrea8643.github.io/gymjourney/index.html?new=1#oggi", "https://andrea8643.github.io/gymjourney/privacy.html"]
        let bad = ["http://andrea8643.github.io/gymjourney/", "https://andrea8643.github.io.evil.test/gymjourney/", "https://andrea8643.github.io@evil.test/gymjourney/", "https://evil.test@andrea8643.github.io/gymjourney/", "https://andrea8643.github.io:444/gymjourney/", "https://andrea8643.github.io/gymjourney/../other", "https://andrea8643.github.io/gymjourney/%2e%2e/other", "https://andrea8643.github.io/another/", "file:///gymjourney/index.html"]
        for u in good { precondition(JourneyOrigin.trusted(URL(string:u)), u) }
        for u in bad { precondition(!JourneyOrigin.trusted(URL(string:u)), u) }
        let url = JourneyOrigin.shortcutURL("Invia email")!
        let c = URLComponents(url:url,resolvingAgainstBaseURL:false)!
        precondition(c.scheme == "shortcuts" && c.host == "x-callback-url" && c.path == "/run-shortcut")
        precondition(c.queryItems?.first(where:{$0.name=="name"})?.value == "Invia email")
        precondition(c.queryItems?.first(where:{$0.name=="x-success"})?.value == "gymjourney-personal://sync-complete")
        precondition(JourneyOrigin.shortcutURL(" ") == nil)
        precondition(JourneyOrigin.callback(URL(string:"gymjourney-personal://sync-complete?result=ignored")!) == "sync-complete")
        precondition(JourneyOrigin.callback(URL(string:"https://andrea8643.github.io/gymjourney/")!) == nil)
        precondition(JourneyOrigin.trustedExport(URL(string:"blob:https://andrea8643.github.io/123")))
        precondition(!JourneyOrigin.trustedExport(URL(string:"blob:https://evil.test/123")))
        print("iOS origin, export and Shortcuts callback tests: PASS")
    }
}
