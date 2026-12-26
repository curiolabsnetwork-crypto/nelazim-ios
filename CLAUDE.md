# Ne Lazım? — Claude notları

## SONRAKİ MAĞAZA SÜRÜMÜ ŞARTI (Dündar, 12 Ara 2026)

> DURUM (12 Ara): ölçüm dalı main'e birleşti, 1.0.6 TestFlight derlemesine girdi. Gönderimden önce aşağıdaki kontrol listesi yine yapılır.

> Dündar: "Sırf ölçüm için mağazada ayrı sürüme gerek yok. Ama başka sebeple eklenecek ilk sürüme bu ölçüm detaylı girsin."

- **Kural:** Ölçüm için ayrı sürüm çıkılmaz. Başka sebeple hazırlanan İLK iOS/Android sürümüne Mendebur ortak ölçüm entegrasyonu (oyun kodu `nelazim`) eksiksiz girer.
- **Nerede:** Repo `C:\Dev\MarketListesi` (nelazim-ios), dal `claude/olcum-entegrasyon`, commit ceac5c6 (`www/app.js`, `www/index.html`, `www/sw.js`, `www/mendebur-olcum.js` ve `ios/App/App/public` kopyaları).
- **Birleştirme:** Sürüm dalına `git merge claude/olcum-entegrasyon`, sonra `npx cap copy ios`.
- **Gönderimden önce kontrol listesi:**
  - [ ] Kit yükleniyor ve açılışta `MendeburOlcum` başlatılıyor (`baslat` / `Kur`).
  - [ ] Oyun kodu doğru: `nelazim`; sürüm alanı yeni sürüm numarası.
  - [ ] Zorunlu olaylar gidiyor: oturum_basla, ekran, bolum_basla, bolum_bitti, ftue_bitti, ayar (+ urun_eklendi, urun_alindi, liste_olusturuldu/katildi/paylasildi/tamamlandi; ürün adı ve liste kimliği GİTMEZ). Kontrol: `?olcumtest=1` ya da test panelindeki test cihazı açıkken `olcumYaz` isteğini yakala (Playwright ya da cihaz ağ günlüğü).
  - [ ] Mevcut kendi ölçüm/CRM akışı bozulmadı.
- **Yayından sonra:** mendeburgames.com/pano/nelazim/ panosunda ilk gerçek verinin (açan > 0) görüldüğünü doğrula ve Dündar'a raporla.
- Ayrıntı: `C:\Dev\_ortak\zorunlu-moduller\gorevler\nelazim.md`, `C:\Dev\_ortak\olcum\README.md`.

## Ortak tercihlerden öğrenen öneriler (Dündar, 12 Ara 2026)
- Firestore `ortak/urunler`: `listeSayisi` (ev sayısı) ve `say.<ürün>` (o ürünü en az bir kez ekleyen ev sayısı). Bir ev bir ürüne bir oy; yalnız katalog ürünleri; liste kimliği/serbest yazı gitmez. Liste belgesinde `ortak: 2` = bu ev sayıldı (`true` = 26 Ara 2026 öncesi, uygulamada sayaca yazılmadan işaretlenmiş olabilir; bir kez yeniden sayılır).
- Eşikler uzak ayarda: ortakEsik (30 ev), ortakMinOran (0,1), ortakMinEv (5). Eşik altı: urunler.js BASLANGIC sırası.
- Tarayıcıda localhost'ta sayıma yazılmaz; uygulama içi (Capacitor) sayfa da localhost olduğundan önce `YERLI` kontrol edilir (`?ortakyaz=1` hariç). Kurallar: listeSayisi en çok +1, yalnız iki alan.
