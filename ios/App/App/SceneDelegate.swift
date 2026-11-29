import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = CAPBridgeViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)

        // Cold start from a home screen quick action: wait until plugins are registered.
        if let shortcutItem = connectionOptions.shortcutItem {
            var token: NSObjectProtocol?
            token = NotificationCenter.default.addObserver(forName: .capacitorViewDidAppear, object: nil, queue: .main) { _ in
                if let token {
                    NotificationCenter.default.removeObserver(token)
                }
                _ = self.handleShortcutItem(shortcutItem)
            }
        }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }

    func windowScene(_ windowScene: UIWindowScene, performActionFor shortcutItem: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) {
        completionHandler(handleShortcutItem(shortcutItem))
    }

    private func handleShortcutItem(_ shortcutItem: UIApplicationShortcutItem) -> Bool {
        var urlString: String?
        switch shortcutItem.type {
        case "com.ghassanelgendy.lifeos.dashboard":
            urlString = "lifeos://dashboard"
        case "com.ghassanelgendy.lifeos.tasks":
            urlString = "lifeos://tasks?action=new"
        case "com.ghassanelgendy.lifeos.braindump":
            urlString = "lifeos://braindump"
        case "com.ghassanelgendy.lifeos.calendar":
            urlString = "lifeos://calendar"
        case "com.ghassanelgendy.lifeos.addexpense":
            urlString = "lifeos://finance?action=new"
        default:
            return false
        }

        guard let urlStr = urlString, let url = URL(string: urlStr) else {
            return false
        }

        return ApplicationDelegateProxy.shared.application(UIApplication.shared, open: url, options: [:])
    }
}
