import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        // Info.plist'teki Main storyboard pencereyi (MainViewController) zaten kurar; ikinci bir köprü/web görünümü açma.
        if window == nil {
            window = UIWindow(windowScene: windowScene)
            window?.rootViewController = MainViewController()
            window?.makeKeyAndVisible()
        }

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
        connectionOptions.userActivities.forEach { baglantiyiIsle($0) }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
        baglantiyiIsle(userActivity)
    }

    /// WhatsApp'tan gelen https://market-listesi-md.web.app/?l=<liste> bağlantısı: listeyi uygulamada aç.
    private func baglantiyiIsle(_ etkinlik: NSUserActivity) {
        guard etkinlik.activityType == NSUserActivityTypeBrowsingWeb,
              let url = etkinlik.webpageURL,
              let id = URLComponents(url: url, resolvingAgainstBaseURL: false)?
                  .queryItems?.first(where: { $0.name == "l" })?.value
        else { return }
        MainViewController.listeAc(id)
    }
}
