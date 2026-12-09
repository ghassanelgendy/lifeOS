import Foundation
import Capacitor

@objc(LifeOSIosBridgePlugin)
public class LifeOSIosBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LifeOSIosBridgePlugin"
    public let jsName = "LifeOSIosBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "configure", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clearSession", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "drainCompletedLockscreenActions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "syncActionLabels", returnType: CAPPluginReturnPromise),
    ]

    @objc func configure(_ call: CAPPluginCall) {
        guard let userId = call.getString("userId"), !userId.isEmpty,
              let supabaseUrl = call.getString("supabaseUrl"), supabaseUrl.hasPrefix("https://"),
              let anonKey = call.getString("supabaseAnonKey"), !anonKey.isEmpty,
              let sessionJson = call.getString("sessionJson"), !sessionJson.isEmpty else {
            call.reject("userId, supabaseUrl, supabaseAnonKey, and sessionJson are required")
            return
        }

        LifeOSKeychainStore.save(
            config: .init(userId: userId, supabaseUrl: supabaseUrl, supabaseAnonKey: anonKey),
            sessionJson: sessionJson
        )
        LifeOSLockscreenNotificationHandler.shared.flushPendingQueue()
        call.resolve(["configured": true])
    }

    @objc func clearSession(_ call: CAPPluginCall) {
        LifeOSKeychainStore.clear()
        call.resolve()
    }

    @objc func drainCompletedLockscreenActions(_ call: CAPPluginCall) {
        let actions = LifeOSLockscreenNotificationHandler.shared.drainCompletedActions()
        call.resolve(["actions": actions])
    }

    @objc func syncActionLabels(_ call: CAPPluginCall) {
        let done = call.getString("done") ?? "Done"
        let skip = call.getString("skip") ?? "Skip"
        let postpone = call.getString("postpone") ?? "Postpone 1h"
        let snooze5 = call.getString("snooze5") ?? "+5 mins"
        LifeOSLockscreenNotificationHandler.shared.registerCategories(
            done: done,
            skip: skip,
            postpone: postpone,
            snooze5: snooze5
        )
        call.resolve()
    }
}
