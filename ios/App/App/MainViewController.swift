import UIKit
import Capacitor

/// Capacitor köprüsü + liste kimliğini paylaşım eklentisine veren yerel eklenti.
class MainViewController: CAPBridgeViewController {
    private static weak var etkin: MainViewController?
    private static var bekleyenListe: String?

    /// Evrensel bağlantıyla gelen listeyi web görünümünde aç (uygulama soğuk açılıyorsa yüklenince açılır).
    static func listeAc(_ id: String) {
        guard id.range(of: "^[a-z0-9]{16,40}$", options: .regularExpression) != nil else { return }
        bekleyenListe = id
        etkin?.bekleyeniAc(deneme: 0)
    }

    private func bekleyeniAc(deneme: Int) {
        guard let id = MainViewController.bekleyenListe else { return }
        guard let wv = webView, wv.url != nil, !wv.isLoading else {
            if deneme < 20 {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in self?.bekleyeniAc(deneme: deneme + 1) }
            }
            return
        }
        MainViewController.bekleyenListe = nil
        wv.evaluateJavaScript("location.replace('/?l=\(id)')", completionHandler: nil)
    }

    override open func capacitorDidLoad() {
        MainViewController.etkin = self
        bridge?.registerPluginInstance(ListeKoprusu())
        NotificationCenter.default.addObserver(self, selector: #selector(listeyiEsitle),
                                               name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in self?.listeyiEsitle() }
        bekleyeniAc(deneme: 0)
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
