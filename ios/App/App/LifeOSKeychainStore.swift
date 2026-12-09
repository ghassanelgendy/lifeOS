import Foundation
import Security

enum LifeOSKeychainStore {
    private static let service = "com.ghassanelgendy.lifeos.native"

    private enum Key {
        static let config = "native_config_json"
        static let session = "supabase_session_json"
    }

    struct Config: Codable {
        let userId: String
        let supabaseUrl: String
        let supabaseAnonKey: String
    }

    static func save(config: Config, sessionJson: String) {
        if let data = try? JSONEncoder().encode(config) {
            setData(data, account: Key.config)
        }
        if let sData = sessionJson.data(using: .utf8) {
            setData(sData, account: Key.session)
        }
    }

    static func loadConfig() -> Config? {
        guard let data = getData(account: Key.config) else { return nil }
        return try? JSONDecoder().decode(Config.self, from: data)
    }

    static func loadSessionJson() -> String? {
        guard let data = getData(account: Key.session) else { return nil }
        return String(data: data, encoding: .utf8)
    }

    static func saveSessionJson(_ json: String) {
        guard let data = json.data(using: .utf8) else { return }
        setData(data, account: Key.session)
    }

    static func clear() {
        delete(account: Key.config)
        delete(account: Key.session)
    }

    private static func setData(_ data: Data, account: String) {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
        SecItemDelete(query as CFDictionary)
        var attrs = query
        attrs[kSecValueData as String] = data
        attrs[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        SecItemAdd(attrs as CFDictionary, nil)
    }

    private static func getData(account: String) -> Data? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]
        var result: AnyObject?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        guard status == errSecSuccess else { return nil }
        return result as? Data
    }

    private static func delete(account: String) {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
        SecItemDelete(query as CFDictionary)
    }
}
