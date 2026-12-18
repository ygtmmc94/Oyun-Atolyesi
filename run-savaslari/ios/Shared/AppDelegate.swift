import UIKit
import AVFoundation

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Game sounds respect the silent switch and do not interrupt other audio.
        try? AVAudioSession.sharedInstance().setCategory(.ambient, mode: .default)
        return true
    }
}
