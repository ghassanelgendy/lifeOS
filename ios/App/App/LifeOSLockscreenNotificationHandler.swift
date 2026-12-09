import Foundation
import UIKit
import UserNotifications

final class LifeOSLockscreenNotificationHandler: NSObject, UNUserNotificationCenterDelegate {
    static let shared = LifeOSLockscreenNotificationHandler()

    private weak var originalDelegate: UNUserNotificationCenterDelegate?
    private let lock = NSLock()
    private let completedKey = "LifeOSCompletedLockscreenActions"
    private let pendingKey = "LifeOSPendingLockscreenActions"

    private override init() {
        super.init()
    }

    func install() {
        let center = UNUserNotificationCenter.current()
        if center.delegate !== self {
            if let current = center.delegate {
                originalDelegate = current
            }
            center.delegate = self
        }
    }

    func registerDefaultCategories() {
        registerCategories(done: "Done", skip: "Skip", postpone: "Postpone 1h", snooze5: "+5 mins")
    }

    func registerCategories(done: String, skip: String, postpone: String, snooze5: String) {
        let doneAction = UNNotificationAction(identifier: "done", title: done, options: [])
        let skipAction = UNNotificationAction(identifier: "skip", title: skip, options: [])
        let postponeAction = UNNotificationAction(identifier: "postpone", title: postpone, options: [])
        let snooze5Action = UNNotificationAction(identifier: "snooze5", title: snooze5, options: [])

        let taskCategory = UNNotificationCategory(
            identifier: "task-actions",
            actions: [doneAction, skipAction, postponeAction],
            intentIdentifiers: [],
            options: []
        )
        let habitCategory = UNNotificationCategory(
            identifier: "habit-actions",
            actions: [doneAction, skipAction, snooze5Action],
            intentIdentifiers: [],
            options: []
        )
        let prayerCategory = UNNotificationCategory(
            identifier: "prayer-actions",
            actions: [doneAction, skipAction, snooze5Action],
            intentIdentifiers: [],
            options: []
        )

        UNUserNotificationCenter.current().getNotificationCategories { existing in
            let managedIds: Set<String> = ["task-actions", "habit-actions", "prayer-actions"]
            let preserved = existing.filter { !managedIds.contains($0.identifier) }
            UNUserNotificationCenter.current().setNotificationCategories(
                preserved.union([taskCategory, habitCategory, prayerCategory])
            )
        }
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        if let orig = originalDelegate,
           orig.responds(to: #selector(UNUserNotificationCenterDelegate.userNotificationCenter(_:willPresent:withCompletionHandler:))) {
            orig.userNotificationCenter?(center, willPresent: notification, withCompletionHandler: completionHandler)
        } else {
            if #available(iOS 14.0, *) {
                completionHandler([.banner, .sound, .badge])
            } else {
                completionHandler([.alert, .sound, .badge])
            }
        }
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping () -> Void
    ) {
        let actionId = response.actionIdentifier
        let userInfo = response.notification.request.content.userInfo
        let extra = parseExtra(from: userInfo)

        let isLockscreenEntity = extra["planSource"] == nil &&
            (extra["taskId"] != nil || extra["habitId"] != nil || extra["prayerHabitId"] != nil)

        if isLockscreenEntity && (actionId == "postpone" || actionId == "snooze5") {
            let seconds: TimeInterval = actionId == "postpone" ? 3600 : 300
            let content = response.notification.request.content.mutableCopy() as! UNMutableNotificationContent
            var updatedExtra = extra
            updatedExtra["snoozed"] = true
            var newUserInfo = content.userInfo
            newUserInfo["extra"] = updatedExtra
            content.userInfo = newUserInfo

            let trigger = UNTimeIntervalNotificationTrigger(timeInterval: seconds, repeats: false)
            let snoozeReq = UNNotificationRequest(
                identifier: "\(response.notification.request.identifier)-snooze-\(Int(Date().timeIntervalSince1970))",
                content: content,
                trigger: trigger
            )
            center.removeDeliveredNotifications(withIdentifiers: [response.notification.request.identifier])
            center.add(snoozeReq) { _ in
                completionHandler()
            }
            return
        }

        if isLockscreenEntity && (actionId == "done" || actionId == "skip") {
            if let payload = buildActionPayload(action: actionId, extra: extra) {
                center.removeDeliveredNotifications(withIdentifiers: [response.notification.request.identifier])
                recordCompleted(payload)

                var bgTask: UIBackgroundTaskIdentifier = .invalid
                bgTask = UIApplication.shared.beginBackgroundTask(withName: "LifeOSLockscreenAction") {
                    if bgTask != .invalid {
                        UIApplication.shared.endBackgroundTask(bgTask)
                        bgTask = .invalid
                    }
                }

                sendAction(payload) { success in
                    if !success {
                        self.enqueuePending(payload)
                    }
                    if bgTask != .invalid {
                        UIApplication.shared.endBackgroundTask(bgTask)
                        bgTask = .invalid
                    }
                    completionHandler()
                }
                return
            }
        }

        if let orig = originalDelegate,
           orig.responds(to: #selector(UNUserNotificationCenterDelegate.userNotificationCenter(_:didReceive:withCompletionHandler:))) {
            orig.userNotificationCenter?(center, didReceive: response, withCompletionHandler: completionHandler)
        } else {
            completionHandler()
        }
    }

    func drainCompletedActions() -> [[String: Any]] {
        lock.lock()
        defer { lock.unlock() }
        let arr = UserDefaults.standard.array(forKey: completedKey) as? [[String: Any]] ?? []
        UserDefaults.standard.removeObject(forKey: completedKey)
        return arr
    }

    func flushPendingQueue() {
        lock.lock()
        let pending = UserDefaults.standard.array(forKey: pendingKey) as? [[String: Any]] ?? []
        lock.unlock()
        guard !pending.isEmpty else { return }

        for item in pending {
            sendAction(item) { success in
                if success {
                    self.removePending(item)
                }
            }
        }
    }

    private func parseExtra(from userInfo: [AnyHashable: Any]) -> [String: Any] {
        if let dict = userInfo["extra"] as? [String: Any] {
            return dict
        }
        if let str = userInfo["extra"] as? String,
           let data = str.data(using: .utf8),
           let dict = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] {
            return dict
        }
        return [:]
    }

    private func buildActionPayload(action: String, extra: [String: Any]) -> [String: Any]? {
        let today = Self.localTodayIso()
        if let taskId = extra["taskId"] as? String, !taskId.isEmpty {
            return ["entity": "task", "action": action, "id": taskId, "date": today]
        }
        if let prayerHabitId = extra["prayerHabitId"] as? String, !prayerHabitId.isEmpty {
            let date = (extra["date"] as? String)?.prefix(10).description ?? today
            var payload: [String: Any] = [
                "entity": "prayer",
                "action": action,
                "id": prayerHabitId,
                "date": date,
            ]
            if let habitId = extra["habitId"] as? String, !habitId.isEmpty {
                payload["habitId"] = habitId
            }
            return payload
        }
        if let habitId = extra["habitId"] as? String, !habitId.isEmpty {
            let date = (extra["date"] as? String)?.prefix(10).description ?? today
            return ["entity": "habit", "action": action, "id": habitId, "date": date]
        }
        return nil
    }

    private func sendAction(_ payload: [String: Any], completion: @escaping (Bool) -> Void) {
        LifeOSNativeSession.shared.fetchValidAuth { auth in
            guard let auth,
                  let entity = payload["entity"] as? String,
                  let action = payload["action"] as? String,
                  let id = payload["id"] as? String,
                  let url = URL(string: "\(auth.supabaseUrl)/rest/v1/rpc/perform_notification_action") else {
                completion(false)
                return
            }

            var body: [String: Any] = [
                "p_entity": entity,
                "p_action": action,
                "p_id": id,
            ]
            if let date = payload["date"] as? String {
                body["p_date"] = date
            }
            if let habitId = payload["habitId"] as? String {
                body["p_habit_id"] = habitId
            }

            var req = URLRequest(url: url)
            req.httpMethod = "POST"
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.setValue(auth.anonKey, forHTTPHeaderField: "apikey")
            req.setValue("Bearer \(auth.accessToken)", forHTTPHeaderField: "Authorization")
            req.timeoutInterval = 15
            req.httpBody = try? JSONSerialization.data(withJSONObject: body)

            URLSession.shared.dataTask(with: req) { _, resp, _ in
                if let http = resp as? HTTPURLResponse, (200..<300).contains(http.statusCode) {
                    completion(true)
                    return
                }
                if let http = resp as? HTTPURLResponse, http.statusCode == 404 {
                    self.sendDirectFallback(auth: auth, payload: payload, completion: completion)
                    return
                }
                completion(false)
            }.resume()
        }
    }

    private func sendDirectFallback(
        auth: LifeOSNativeSession.Auth,
        payload: [String: Any],
        completion: @escaping (Bool) -> Void
    ) {
        guard let entity = payload["entity"] as? String,
              let action = payload["action"] as? String,
              let id = payload["id"] as? String else {
            completion(false)
            return
        }
        let nowIso = ISO8601DateFormatter().string(from: Date())
        let date = (payload["date"] as? String) ?? Self.localTodayIso()

        if entity == "task", let url = URL(string: "\(auth.supabaseUrl)/rest/v1/tasks?id=eq.\(id)") {
            var req = URLRequest(url: url)
            req.httpMethod = "PATCH"
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.setValue("return=minimal", forHTTPHeaderField: "Prefer")
            req.setValue(auth.anonKey, forHTTPHeaderField: "apikey")
            req.setValue("Bearer \(auth.accessToken)", forHTTPHeaderField: "Authorization")
            req.httpBody = try? JSONSerialization.data(withJSONObject: [
                "is_completed": true,
                "is_wont_do": action == "skip",
                "completed_at": nowIso,
            ])
            URLSession.shared.dataTask(with: req) { _, resp, _ in
                let ok = (resp as? HTTPURLResponse).map { (200..<300).contains($0.statusCode) } ?? false
                completion(ok)
            }.resume()
            return
        }

        if entity == "prayer",
           let url = URL(string: "\(auth.supabaseUrl)/rest/v1/prayer_logs?on_conflict=user_id,prayer_habit_id,date") {
            var req = URLRequest(url: url)
            req.httpMethod = "POST"
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.setValue("resolution=merge-duplicates,return=minimal", forHTTPHeaderField: "Prefer")
            req.setValue(auth.anonKey, forHTTPHeaderField: "apikey")
            req.setValue("Bearer \(auth.accessToken)", forHTTPHeaderField: "Authorization")
            var body: [String: Any] = [
                "user_id": auth.userId,
                "prayer_habit_id": id,
                "date": date,
                "status": action == "done" ? "Prayed" : "Skipped",
                "updated_at": nowIso,
            ]
            body["prayed_at"] = action == "done" ? nowIso : NSNull()
            req.httpBody = try? JSONSerialization.data(withJSONObject: body)
            URLSession.shared.dataTask(with: req) { _, resp, _ in
                let ok = (resp as? HTTPURLResponse).map { (200..<300).contains($0.statusCode) } ?? false
                completion(ok)
            }.resume()
            return
        }

        completion(false)
    }

    private func recordCompleted(_ payload: [String: Any]) {
        lock.lock()
        defer { lock.unlock() }
        var arr = UserDefaults.standard.array(forKey: completedKey) as? [[String: Any]] ?? []
        arr.append(payload)
        if arr.count > 100 {
            arr = Array(arr.suffix(100))
        }
        UserDefaults.standard.set(arr, forKey: completedKey)
    }

    private func enqueuePending(_ payload: [String: Any]) {
        lock.lock()
        defer { lock.unlock() }
        var arr = UserDefaults.standard.array(forKey: pendingKey) as? [[String: Any]] ?? []
        arr.append(payload)
        UserDefaults.standard.set(arr, forKey: pendingKey)
    }

    private func removePending(_ payload: [String: Any]) {
        lock.lock()
        defer { lock.unlock() }
        let arr = UserDefaults.standard.array(forKey: pendingKey) as? [[String: Any]] ?? []
        let e = payload["entity"] as? String
        let i = payload["id"] as? String
        let d = payload["date"] as? String
        let filtered = arr.filter { item in
            !(item["entity"] as? String == e && item["id"] as? String == i && item["date"] as? String == d)
        }
        UserDefaults.standard.set(filtered, forKey: pendingKey)
    }

    private static func localTodayIso() -> String {
        let fmt = DateFormatter()
        fmt.calendar = Calendar(identifier: .gregorian)
        fmt.locale = Locale(identifier: "en_US_POSIX")
        fmt.dateFormat = "yyyy-MM-dd"
        return fmt.string(from: Date())
    }
}
