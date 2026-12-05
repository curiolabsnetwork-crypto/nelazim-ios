import UIKit
import Capacitor

/// Capacitor köprüsü + liste kimliğini paylaşım eklentisine veren yerel eklenti.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(ListeKoprusu())
        NotificationCenter.default.addObserver(self, selector: #selector(listeyiEsitle),
                                               name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in self?.listeyiEsitle() }
    }

    /// Yedek yol: liste kimliğini doğrudan web görünümünün localStorage'ından okuyup eklentiye ver.
    @objc func listeyiEsitle() {
        webView?.evaluateJavaScript("localStorage.getItem('listeId')") { sonuc, _ in
            if let id = sonuc as? String, id.count >= 16 { OrtakAnahtarlik.yaz(id) }
        }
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
