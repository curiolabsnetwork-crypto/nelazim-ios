import Foundation
import Security

/// Uygulama ile paylaşım eklentisi arasında liste kimliğini paylaşılan anahtarlıkla taşır.
enum OrtakAnahtarlik {
    static let grup = "F5XQNUNHRF.com.mendeburstudios.nelazim.ortak"

    private static func sorgu() -> [String: Any] {
        [kSecClass as String: kSecClassGenericPassword,
         kSecAttrService as String: "nelazim",
         kSecAttrAccount as String: "listeId",
         kSecAttrAccessGroup as String: grup]
    }

    static func yaz(_ id: String) {
        let veri = Data(id.utf8)
        var q = sorgu()
        let durum = SecItemUpdate(q as CFDictionary, [kSecValueData as String: veri] as CFDictionary)
        if durum == errSecItemNotFound {
            q[kSecValueData as String] = veri
            q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock
            SecItemAdd(q as CFDictionary, nil)
        }
    }

    static func oku() -> String? {
        var q = sorgu()
        q[kSecReturnData as String] = true
        q[kSecMatchLimit as String] = kSecMatchLimitOne
        var sonuc: AnyObject?
        guard SecItemCopyMatching(q as CFDictionary, &sonuc) == errSecSuccess,
              let d = sonuc as? Data else { return nil }
        return String(data: d, encoding: .utf8)
    }
}
