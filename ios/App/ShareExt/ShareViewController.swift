import UIKit
import ImageIO
import UniformTypeIdentifiers

/// WhatsApp'tan (ya da başka yerden) paylaşılan ekran görüntülerini / metni okuyup
/// uygulamayı açmadan doğrudan ortak listeye ekler. Kısa bir onay gösterip kendiliğinden kapanır.
final class ShareViewController: UIViewController {

    private let okuyucuURL = URL(string: "https://nelazim-okuyucu.netlify.app/api/oku")!
    private let proje = "market-listesi-md"
    private let apiAnahtari = "AIzaSyAEPb8LAUsv1K4Ofdt-1luG-QnF4QJoDtQ"
    private let trLocale = Locale(identifier: "tr_TR")

    // Renkler (uygulamayla aynı)
    private let krem = UIColor(red: 1.0, green: 0.98, blue: 0.965, alpha: 1)
    private let mercan = UIColor(red: 0.851, green: 0.282, blue: 0.059, alpha: 1)
    private let yesil = UIColor(red: 0.851, green: 0.282, blue: 0.059, alpha: 1)
    private let koyu = UIColor(red: 0.122, green: 0.137, blue: 0.157, alpha: 1)

    private let kart = UIView()
    private let baslik = UILabel()
    private let durum = UILabel()
    private let liste = UILabel()
    private let donen = UIActivityIndicatorView(style: .large)
    private let geriAlDugme = UIButton(type: .system)
    private let tamamDugme = UIButton(type: .system)
    private let not = UILabel()

    private var listeId: String?
    private var eklenenYeniler: [String] = []      // yeni eklenen ürün kimlikleri
    private var yenidenAcilanlar: [String] = []    // alınmış iken tekrar "alınacak" yapılanlar
    private var kapanisIsi: DispatchWorkItem?
    private var bitti = false

    // MARK: - Arayüz

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor.black.withAlphaComponent(0.25)
        kurArayuz()
        listeId = OrtakAnahtarlik.oku()
        guard let id = listeId, id.count >= 16 else {
            goster(hata: "Önce Ne Lazım? uygulamasını bir kez açın; sonra paylaşım buradan doğrudan listeye eklenir.")
            return
        }
        listeId = id
        Task { await calis() }
    }

    private func kurArayuz() {
        kart.backgroundColor = krem
        kart.layer.cornerRadius = 24
        kart.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(kart)

        baslik.text = "🛒 Ne Lazım?"
        baslik.font = .systemFont(ofSize: 22, weight: .heavy)
        baslik.textColor = mercan

        durum.text = "Liste okunuyor…"
        durum.font = .systemFont(ofSize: 17, weight: .semibold)
        durum.textColor = koyu
        durum.numberOfLines = 0

        liste.font = .systemFont(ofSize: 17, weight: .regular)
        liste.textColor = koyu
        liste.numberOfLines = 14

        donen.color = mercan
        donen.startAnimating()

        not.text = "Görsel, ürünleri çıkarmak için okunur; saklanmaz."
        not.font = .systemFont(ofSize: 14)
        not.textColor = UIColor(red: 0.294, green: 0.333, blue: 0.388, alpha: 1)
        not.numberOfLines = 0

        geriAlDugme.setTitle("Geri al", for: .normal)
        geriAlDugme.titleLabel?.font = .systemFont(ofSize: 17, weight: .semibold)
        geriAlDugme.setTitleColor(mercan, for: .normal)
        geriAlDugme.addTarget(self, action: #selector(geriAl), for: .touchUpInside)
        geriAlDugme.isHidden = true

        tamamDugme.setTitle("Tamam", for: .normal)
        tamamDugme.titleLabel?.font = .systemFont(ofSize: 17, weight: .bold)
        tamamDugme.setTitleColor(.white, for: .normal)
        tamamDugme.backgroundColor = yesil
        tamamDugme.layer.cornerRadius = 14
        tamamDugme.addTarget(self, action: #selector(kapat), for: .touchUpInside)
        tamamDugme.isHidden = true

        let dugmeler = UIStackView(arrangedSubviews: [geriAlDugme, tamamDugme])
        dugmeler.axis = .horizontal
        dugmeler.spacing = 12
        dugmeler.distribution = .fillEqually

        let yigin = UIStackView(arrangedSubviews: [baslik, donen, durum, liste, not, dugmeler])
        yigin.axis = .vertical
        yigin.spacing = 12
        yigin.alignment = .fill
        yigin.translatesAutoresizingMaskIntoConstraints = false
        kart.addSubview(yigin)

        NSLayoutConstraint.activate([
            kart.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 16),
            kart.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -16),
            kart.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            yigin.topAnchor.constraint(equalTo: kart.topAnchor, constant: 22),
            yigin.leadingAnchor.constraint(equalTo: kart.leadingAnchor, constant: 20),
            yigin.trailingAnchor.constraint(equalTo: kart.trailingAnchor, constant: -20),
            yigin.bottomAnchor.constraint(equalTo: kart.bottomAnchor, constant: -20),
            tamamDugme.heightAnchor.constraint(equalToConstant: 50)
        ])
    }

    private func goster(hata: String) {
        DispatchQueue.main.async {
            self.donen.stopAnimating()
            self.donen.isHidden = true
            self.durum.text = hata
            self.liste.text = nil
            self.geriAlDugme.isHidden = true
            self.tamamDugme.isHidden = false
            self.bitti = true
        }
    }

    // MARK: - Akış

    private func calis() async {
        let (gorseller, metin) = await paylasilanlariTopla()
        if gorseller.isEmpty && metin.isEmpty {
            goster(hata: "Paylaşılan şeyde görsel ya da yazı bulamadım.")
            return
        }
        // App Store 5.1.2(i): içerik üçüncü taraf yapay zekâya gitmeden önce açık izin
        if !UserDefaults.standard.bool(forKey: "yzIzin") {
            let izin = await yapayZekaIzniSor()
            if !izin {
                goster(hata: "Gönderilmedi. İzin vermeden de uygulamada listeyi elle yazabilirsiniz.")
                return
            }
            UserDefaults.standard.set(true, forKey: "yzIzin")
        }
        do {
            let urunler = try await oku(gorseller: gorseller, metin: metin)
            if urunler.isEmpty {
                goster(hata: "Bu paylaşımda alınacak ürün bulamadım.")
                return
            }
            let eklenen = try await listeyeEkle(urunler)
            await MainActor.run { self.basari(eklenen: eklenen, toplam: urunler.count) }
        } catch {
            goster(hata: "Eklenemedi: internet bağlantısını kontrol edip tekrar paylaşın.")
        }
    }

    @MainActor
    private func yapayZekaIzniSor() async -> Bool {
        await withCheckedContinuation { devam in
            let uyari = UIAlertController(
                title: "Yapay zekâ ile okuma",
                message: "Paylaştığın görsel ya da yazı, içindeki ürünleri ayıklamak için sunucumuza ve oradan yapay zekâ hizmeti Anthropic'e (Claude) gönderilir. İçerik saklanmaz; yalnız bulunan ürün adları listene eklenir. İzin veriyor musun?",
                preferredStyle: .alert)
            uyari.addAction(UIAlertAction(title: "Vazgeç", style: .cancel) { _ in devam.resume(returning: false) })
            uyari.addAction(UIAlertAction(title: "İzin ver", style: .default) { _ in devam.resume(returning: true) })
            self.present(uyari, animated: true)
        }
    }

    @MainActor
    private func basari(eklenen: [String], toplam: Int) {
        donen.stopAnimating()
        donen.isHidden = true
        bitti = true
        if eklenen.isEmpty {
            durum.text = "✓ Bu ürünler zaten listende"
            not.text = "Görmek için Ne Lazım? uygulamasını aç."
        } else {
            durum.text = "✓ \(eklenen.count) ürün listene eklendi"
            not.text = "Listen hazır: Ne Lazım? uygulamasını açınca görürsün."
            geriAlDugme.isHidden = false
        }
        liste.text = eklenen.map { "• " + $0 }.joined(separator: "\n")
        tamamDugme.isHidden = false
        UINotificationFeedbackGenerator().notificationOccurred(.success)
        // Okunacak kadar bekle, sonra kendiliğinden kapan (dokunulursa beklemeyi uzat)
        let sure = min(8.0, 4.0 + Double(eklenen.count) * 0.3)
        let is_ = DispatchWorkItem { [weak self] in self?.kapat() }
        kapanisIsi = is_
        DispatchQueue.main.asyncAfter(deadline: .now() + sure, execute: is_)
    }

    @objc private func kapat() {
        kapanisIsi?.cancel()
        extensionContext?.completeRequest(returningItems: nil, completionHandler: nil)
    }

    @objc private func geriAl() {
        kapanisIsi?.cancel()
        geriAlDugme.isEnabled = false
        durum.text = "Geri alınıyor…"
        Task {
            do {
                try await geriAlYaz()
                await MainActor.run {
                    self.durum.text = "Geri alındı."
                    self.not.text = nil
                    self.liste.text = nil
                    self.geriAlDugme.isHidden = true
                }
                try? await Task.sleep(nanoseconds: 900_000_000)
                await MainActor.run { self.kapat() }
            } catch {
                await MainActor.run {
                    self.durum.text = "Geri alınamadı; uygulamadan silebilirsiniz."
                    self.geriAlDugme.isEnabled = true
                }
            }
        }
    }

    // MARK: - Paylaşılanları okuma

    private func paylasilanlariTopla() async -> ([String], String) {
        var gorseller: [String] = []
        var metinler: [String] = []
        let ogeler = (extensionContext?.inputItems as? [NSExtensionItem]) ?? []
        for oge in ogeler {
            for saglayici in oge.attachments ?? [] {
                if gorseller.count < 6, saglayici.hasItemConformingToTypeIdentifier(UTType.image.identifier) {
                    if let g = await gorselYukle(saglayici) { gorseller.append(g) }
                } else if saglayici.hasItemConformingToTypeIdentifier(UTType.plainText.identifier) {
                    if let t = try? await saglayici.loadItem(forTypeIdentifier: UTType.plainText.identifier, options: nil) {
                        if let s = t as? String { metinler.append(s) }
                        else if let d = t as? Data, let s = String(data: d, encoding: .utf8) { metinler.append(s) }
                        else if let u = t as? URL, let s = try? String(contentsOf: u, encoding: .utf8) { metinler.append(s) }
                    }
                }
            }
            if gorseller.isEmpty, let t = oge.attributedContentText?.string, !t.isEmpty, metinler.isEmpty {
                metinler.append(t)
            }
        }
        return (gorseller, metinler.joined(separator: "\n"))
    }

    /// Görseli belleği şişirmeden en fazla 1600 px'e küçültüp JPEG data URL'e çevirir.
    private func gorselYukle(_ saglayici: NSItemProvider) async -> String? {
        guard let oge = try? await saglayici.loadItem(forTypeIdentifier: UTType.image.identifier, options: nil) else { return nil }
        var kaynak: CGImageSource?
        if let url = oge as? URL { kaynak = CGImageSourceCreateWithURL(url as CFURL, nil) }
        else if let d = oge as? Data { kaynak = CGImageSourceCreateWithData(d as CFData, nil) }
        else if let img = oge as? UIImage, let d = img.jpegData(compressionQuality: 0.9) {
            kaynak = CGImageSourceCreateWithData(d as CFData, nil)
        }
        guard let k = kaynak else { return nil }
        let secenek: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: 1600
        ]
        guard let cg = CGImageSourceCreateThumbnailAtIndex(k, 0, secenek as CFDictionary),
              let jpeg = UIImage(cgImage: cg).jpegData(compressionQuality: 0.82) else { return nil }
        return "data:image/jpeg;base64," + jpeg.base64EncodedString()
    }

    private func oku(gorseller: [String], metin: String) async throws -> [String] {
        var istek = URLRequest(url: okuyucuURL, timeoutInterval: 45)
        istek.httpMethod = "POST"
        istek.setValue("application/json", forHTTPHeaderField: "Content-Type")
        var govde: [String: Any] = [:]
        if !gorseller.isEmpty { govde["gorseller"] = gorseller }
        if !metin.isEmpty { govde["metin"] = metin }
        istek.httpBody = try JSONSerialization.data(withJSONObject: govde)
        let (veri, yanit) = try await URLSession.shared.data(for: istek)
        guard (yanit as? HTTPURLResponse)?.statusCode == 200,
              let j = try JSONSerialization.jsonObject(with: veri) as? [String: Any] else {
            throw URLError(.badServerResponse)
        }
        return (j["urunler"] as? [String] ?? []).map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }.filter { !$0.isEmpty }
    }

    // MARK: - Firestore (REST)

    private var belgeAdi: String { "projects/\(proje)/databases/(default)/documents/listeler/\(listeId ?? "")" }

    private func kucuk(_ s: String) -> String {
        s.lowercased(with: trLocale).trimmingCharacters(in: .whitespaces)
    }

    private func buyukHarf(_ s: String) -> String {
        let t = s.split(whereSeparator: { $0.isWhitespace }).joined(separator: " ")
        guard let ilk = t.first else { return t }
        return String(ilk).uppercased(with: trLocale) + t.dropFirst()
    }

    /// Alan yolu parçasını Firestore biçiminde tırnaklar: items.`abc`
    private func yol(_ parcalar: String...) -> String {
        parcalar.enumerated().map { i, p in
            i == 0 ? p : "`" + p.replacingOccurrences(of: "\\", with: "\\\\").replacingOccurrences(of: "`", with: "\\`") + "`"
        }.joined(separator: ".")
    }

    private func rastgele(_ n: Int) -> String {
        let a = Array("abcdefghijkmnpqrstuvwxyz23456789")
        return String((0..<n).map { _ in a.randomElement()! })
    }

    private func mevcutUrunler() async throws -> [(id: String, ad: String, alindi: Bool)] {
        let url = URL(string: "https://firestore.googleapis.com/v1/\(belgeAdi)?key=\(apiAnahtari)&mask.fieldPaths=items")!
        let (veri, yanit) = try await URLSession.shared.data(from: url)
        let kod = (yanit as? HTTPURLResponse)?.statusCode ?? 0
        if kod == 404 { return [] }
        guard kod == 200, let j = try JSONSerialization.jsonObject(with: veri) as? [String: Any] else {
            throw URLError(.badServerResponse)
        }
        let items = ((((j["fields"] as? [String: Any])?["items"] as? [String: Any])?["mapValue"] as? [String: Any])?["fields"] as? [String: Any]) ?? [:]
        return items.compactMap { (id, deger) in
            guard let f = ((deger as? [String: Any])?["mapValue"] as? [String: Any])?["fields"] as? [String: Any],
                  let ad = (f["ad"] as? [String: Any])?["stringValue"] as? String else { return nil }
            let alindi = (f["alindi"] as? [String: Any])?["booleanValue"] as? Bool ?? false
            return (id, ad, alindi)
        }
    }

    private func commit(_ yazim: [String: Any]) async throws {
        let url = URL(string: "https://firestore.googleapis.com/v1/projects/\(proje)/databases/(default)/documents:commit?key=\(apiAnahtari)")!
        var istek = URLRequest(url: url, timeoutInterval: 20)
        istek.httpMethod = "POST"
        istek.setValue("application/json", forHTTPHeaderField: "Content-Type")
        istek.httpBody = try JSONSerialization.data(withJSONObject: ["writes": [yazim]])
        let (_, yanit) = try await URLSession.shared.data(for: istek)
        guard (yanit as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
    }

    /// Uygulamadaki ekleCoklu ile aynı mantık: listede alınacak olarak varsa atla,
    /// alınmışsa yeniden "alınacak" yap, yoksa yeni ekle; sık alınanlar sayacını artır.
    private func listeyeEkle(_ urunler: [String]) async throws -> [String] {
        let mevcut = try await mevcutUrunler()
        let simdi = Int64(Date().timeIntervalSince1970 * 1000)
        var itemsAlanlari: [String: Any] = [:]
        var sonAlanlari: [String: Any] = [:]
        var maske: [String] = []
        var donusumler: [[String: Any]] = []
        var gorulen = Set<String>()
        var eklenen: [String] = []

        for ham in urunler {
            let ad = buyukHarf(ham)
            let k = kucuk(ad)
            if ad.isEmpty || gorulen.contains(k) { continue }
            gorulen.insert(k)
            if let v = mevcut.first(where: { kucuk($0.ad) == k }) {
                if !v.alindi { continue }
                itemsAlanlari[v.id] = ["mapValue": ["fields": [
                    "ad": ["stringValue": v.ad], "alindi": ["booleanValue": false],
                    "t": ["integerValue": String(simdi)], "at": ["integerValue": "0"]]]]
                yenidenAcilanlar.append(v.id)
                maske.append(yol("items", v.id))
            } else {
                let id = rastgele(10)
                itemsAlanlari[id] = ["mapValue": ["fields": [
                    "ad": ["stringValue": ad], "alindi": ["booleanValue": false],
                    "t": ["integerValue": String(simdi)], "at": ["integerValue": "0"]]]]
                eklenenYeniler.append(id)
                maske.append(yol("items", id))
            }
            sonAlanlari[k] = ["integerValue": String(simdi)]
            maske.append(yol("son", k))
            donusumler.append(["fieldPath": yol("sayac", k), "increment": ["integerValue": "1"]])
            eklenen.append(ad)
        }
        if eklenen.isEmpty { return [] }

        var alanlar: [String: Any] = ["items": ["mapValue": ["fields": itemsAlanlari]]]
        if !sonAlanlari.isEmpty { alanlar["son"] = ["mapValue": ["fields": sonAlanlari]] }
        try await commit([
            "update": ["name": belgeAdi, "fields": alanlar],
            "updateMask": ["fieldPaths": maske],
            "updateTransforms": donusumler
        ])
        return eklenen
    }

    private func geriAlYaz() async throws {
        // Yeni eklenenleri sil (maskede olup alanlarda olmayan yollar silinir),
        // yeniden açılanları tekrar "alındı" yap.
        var maske = eklenenYeniler.map { yol("items", $0) }
        maske += yenidenAcilanlar.map { yol("items", $0, "alindi") }
        var itemsAlanlari: [String: Any] = [:]
        for id in yenidenAcilanlar {
            itemsAlanlari[id] = ["mapValue": ["fields": ["alindi": ["booleanValue": true]]]]
        }
        try await commit([
            "update": ["name": belgeAdi, "fields": ["items": ["mapValue": ["fields": itemsAlanlari]]]],
            "updateMask": ["fieldPaths": maske]
        ])
    }
}
