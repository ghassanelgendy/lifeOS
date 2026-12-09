import Foundation

final class LifeOSNativeSession {
    static let shared = LifeOSNativeSession()
    private init() {}

    struct Auth {
        let supabaseUrl: String
        let anonKey: String
        let accessToken: String
        let userId: String
    }

    func fetchValidAuth(completion: @escaping (Auth?) -> Void) {
        guard let config = LifeOSKeychainStore.loadConfig(),
              let rawSession = LifeOSKeychainStore.loadSessionJson(),
              let data = rawSession.data(using: .utf8),
              let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else {
            completion(nil)
            return
        }

        let accessToken = json["access_token"] as? String ?? ""
        let refreshToken = json["refresh_token"] as? String ?? ""
        let expiresAt = (json["expires_at"] as? NSNumber)?.doubleValue ?? 0
        let now = Date().timeIntervalSince1970

        if !accessToken.isEmpty && expiresAt > now + 120 {
            completion(Auth(
                supabaseUrl: config.supabaseUrl,
                anonKey: config.supabaseAnonKey,
                accessToken: accessToken,
                userId: config.userId
            ))
            return
        }

        guard !refreshToken.isEmpty,
              let url = URL(string: "\(config.supabaseUrl)/auth/v1/token?grant_type=refresh_token") else {
            completion(accessToken.isEmpty ? nil : Auth(
                supabaseUrl: config.supabaseUrl,
                anonKey: config.supabaseAnonKey,
                accessToken: accessToken,
                userId: config.userId
            ))
            return
        }

        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue(config.supabaseAnonKey, forHTTPHeaderField: "apikey")
        req.timeoutInterval = 15
        req.httpBody = try? JSONSerialization.data(withJSONObject: ["refresh_token": refreshToken])

        URLSession.shared.dataTask(with: req) { respData, resp, _ in
            guard let http = resp as? HTTPURLResponse,
                  (200..<300).contains(http.statusCode),
                  let respData,
                  let refreshed = (try? JSONSerialization.jsonObject(with: respData)) as? [String: Any],
                  let newAccess = refreshed["access_token"] as? String, !newAccess.isEmpty else {
                completion(nil)
                return
            }

            var merged = json
            for (k, v) in refreshed { merged[k] = v }
            if let mergedData = try? JSONSerialization.data(withJSONObject: merged),
               let mergedStr = String(data: mergedData, encoding: .utf8) {
                LifeOSKeychainStore.saveSessionJson(mergedStr)
            }

            completion(Auth(
                supabaseUrl: config.supabaseUrl,
                anonKey: config.supabaseAnonKey,
                accessToken: newAccess,
                userId: config.userId
            ))
        }.resume()
    }
}
