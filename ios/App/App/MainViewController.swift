import UIKit
import Capacitor

/// Capacitor köprüsü + liste kimliğini paylaşım eklentisine veren yerel eklenti.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(ListeKoprusu())
    }
}

@objc(ListeKoprusu)
public class ListeKoprusu: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ListeKoprusu"
    public let jsName = "ListeKoprusu"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "listeKaydet", returnType: CAPPluginReturnPromise)
    ]

    @objc func listeKaydet(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), id.count >= 16 else {
            call.reject("liste kimliği yok"); return
        }
        OrtakAnahtarlik.yaz(id)
        call.resolve()
    }
}
