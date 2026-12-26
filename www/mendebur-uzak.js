/* Mendebur uzak ayar istemcisi 2.2 (web + Capacitor) - tum oyunlarda AYNI dosya, degistirmeden kopyala.
 * Kaynak: C:\Dev\_ortak\uzak-ayar\mendebur-uzak.js   Talimat: C:\Dev\_ortak\uzak-ayar\README.md
 * Panel: https://mendeburgames.com/dashboard/  (parametre, push izni ani, puan kurallari, popup ve push kampanyalari)
 *
 * Store kurali: uzaktan yalniz VERI gelir (sayi, metin, acik/kapali). Kod indirilmez, calistirilmaz.
 *
 * Acilista bir kez (await sart degil; ayar gelene kadar varsayilanlar ve son onbellek kullanilir):
 *   UzakAyar.kur({
 *     oyun: "duzenek", surum: "1.2.0",
 *     olay: function (ad, p) { MendeburOlcum.olay(ad, p); },
 *     gercekler: function () { return {ilerleme: 12, ftueBitti: true, sonSonuc: "kazandi"}; }, // kosullar icin
 *     pushIzinIste: function () { return MendeburCRM.izinIste(); },   // sistem izin penceresini acan fonksiyon
 *     pushIzinDurum: function () { return MendeburCRM.izinDurum(); }, // "granted" | "denied" | "prompt" (2.1, istege bagli)
 *     pushKart: {tr: {baslik, govde, evet, hayir}, en: {...}},      // 2.1: oyuna ozel yumusak kart metni (istege bagli)
 *     ekranAc: function (ad) { ... },                             // eylem "ekran:<ad>"
 *     oyunAc: function (kod) { MRM.oyunAc(kod); },               // eylem "oyun:<kod>" (cocuk oyununda gelmez)
 *     dil: "tr"
 *   });
 * Parametre okuma (her zaman senkron, asla bos donmez):
 *   var n = UzakAyar.al("ipucuParlaBasarisiz", 3);
 * Oyundaki anlar (tek sira: push izni -> puan istegi -> popup; bir anda en cok BIR kesinti):
 *   UzakAyar.an("bolum_bitti", {olumlu: true});   // tetikler: acilis, menu, oyun_sonu, bolum_bitti, gun_bitti, tur_bitti
 *   olumlu: true yalniz gercekten iyi anda (3 yildiz, rekor). Puan istegi yalniz o anlarda dusunulur.
 *   sessiz: true -> yalniz sayaclar (az once tanitim filmi ya da baska pencere gosterildiyse).
 *   oyunAc verilmezse "oyun:<kod>" eylemi MRM katalogundaki magaza linkini acar.
 * Tanitim push rizasi (ayarlar ekranindaki "Yeni oyun ve ozellik haberleri" anahtari):
 *   UzakAyar.riza(true|false);
 * Test paneli satiri: UzakAyar.test() -> {durum, surum, sayac...}; UzakAyar.zorla("kimlik") popup'i hemen gosterir;
 *   UzakAyar.sifirla() sayaclari temizler; UzakAyar.yenile() ayari hemen yeniden ceker.
 * Olaylar: uzak_yuklendi{surum,kaynak}, popup_gor{k,v}, popup_tik{k,v,eylem}, popup_kapat{k,v}, push_izin_soruldu{tetik},
 *   deney_grup{k,g,p} (ilk atamada), deney{d:"kimlik:grup,..."} (oturum basina 1), surum_karti{tur}.
 *
 * UZAK AYAR 2.0 (16 Ara 2026) - oyun koduna dokunmadan calisanlar:
 *   - Segment kurallari ve A/B deneyleri al()/pushAyar()/puan kurallari icinde otomatik uygulanir.
 *   - Onerilen/zorunlu surum karti ve bakim modu kartini kit kendisi gosterir (yalniz ios/android).
 *   - Onbellek 30 dk; uygulama one gelince de tazelenir.
 * Oyunda kucuk baglanti isteyenler:
 *   UzakAyar.an("bolum_bitti", {olumlu: ucYildiz, sonuc: "kazandi"|"kaybetti"})  -> "takilan oyuncu" sayaci (basarisizSeri)
 *   UzakAyar.kur({..., metinler: METIN})   // {tr:{anahtar:metin}, en:{...}} tablosu; panelden gelen metinler ustune yazilir
 *   UzakAyar.metin("anahtar", "varsayilan")  // tek metin
 *   UzakAyar.kapaliMi("liderlik"|"cevrimici"|"paylas"|"gunlukGorev"|"tanitim"|"etkinlik"|"ipucu")
 *   UzakAyar.bakimMi()  -> cevrimici ozellikleri (eslesme, liderlik) durdur; UzakAyar.bakimMetni()
 *   UzakAyar.carpan("altin")  -> suren etkinliklerin carpani (1 = etkinlik yok); UzakAyar.tema() -> "kis" | null
 *   UzakAyar.etkinlikler()  -> suren etkinlik listesi [{kimlik,tur,anahtar,kat,tema,bolumler,baslik,bitisMs}]
 *   window "uzakayar" olayi: yeni ayar uygulandiginda (ekrani yeniden cizmek icin)
 * Bagimli: puanlama.js (varsa, Puanlama.kurallar ile uzak kurallari alir).
 *
 * UZAK AYAR 2.1 (18 Ara 2026) - "Puan ve push izni standardi 2.0" (STANDART.md):
 *   - Push izni once kitin YUMUSAK KARTI ile sorulur ("Haber verelim mi?" Evet / Simdi degil). Evet -> sistem penceresi.
 *     Simdi degil -> kart kartAraGun1 (7) gun sonra, sonra kartAraGun2 (30) gun sonra tekrar; en cok kartEnFazla (3) kart.
 *     Sistem penceresi yalniz Evet'ten sonra ve bir kez acilir; izin "denied" ise kart hic gosterilmez.
 *     push.yumusakKart=false -> eski davranis (dogrudan sistem penceresi). Kendi karti olan oyun pushIzinIste vermez.
 *   - Push izni ya da ATT soruldugu oturumda puan istegi yapilmaz (Puanlama.kesinti()).
 *
 * UZAK AYAR 2.2 (26 Ara 2026) - "Oyunculara mesaj" (panel > Oyunculara mesaj, kampanyada duyuru:true):
 *   - Duyuruyu kit KENDISI gosterir; oyunun an() cagirmasi gerekmez, minOyun ve gunluk/haftalik popup sinirlari aranmaz.
 *     Siklik (varsayilan kisi basi 1), tarih, hedef ve "Popup kapali" anahtari aynen gecerli; iki duyuru arasi en az 1 saat; oyunu yeni kuran ilk 10 dk gormez.
 *   - kur({..., uygunMu: function () { return menudeMi && pencereYok; }}) : "simdi pencere acilabilir mi?" Verilirse kit
 *     sakin ani bekler (acilis, menuye donus, uygulamanin one gelmesi). Surum karti da artik bu ani bekler.
 *     Verilmezse duyuru yalniz acilistan hemen sonra denenir, oyun ortasinda asla cikmaz. HER OYUN uygunMu VERSIN.
 *   - Kendi izin/puan penceresini acan oyun once UzakAyar.acikMi() baksin (duyuru aciksa beklesin).
 */
(function (w) {
  "use strict";
  var URL_ = "https://europe-west1-mindsharp-af404.cloudfunctions.net/uzakAyar";
  var ONBELLEK_MS = 30 * 60e3, ZAMAN_ASIMI = 2500, GUN = 864e5;
  var VARS = {
    kapali: {popup: false, puan: false, pushIzin: false, pushKampanya: false},
    push: {izinAni: "bolum_bitti", izinEsik: 1, izinGecikmeMs: 800, yumusakKart: true, kartAraGun1: 7, kartAraGun2: 30, kartEnFazla: 3},
    puan: {minGun: 1, minAn: 3, minSureSn: 300, ilkAraGun: 10, sonrakiAraGun: 30, yillikSinir: 3, androidIlkAraGun: 30, androidAraGun: 60, androidYillik: 6, reklamSonrasiSn: 60},
    popup: {oturumBasina: 1, gunlukSinir: 1, haftalikSinir: 3, minOyun: 2},
    reklam: {kisiBasiEnFazla: 10},   /* MRM v3: kisi basi omur boyu tanitim filmi */
    surumAyar: {onerilen: "", zorunlu: "", bakim: false, bakimMetni: "", bakimMetniEn: ""},
    param: {}, kampanyalar: [], surum: 0, metinler: {tr: {}, en: {}}, deneyler: [], kurallar: [], etkinlikler: [], saatFark: 0
  };
  var A = {oyun: null, surum: "", dil: null, olay: function () {}, gercekler: null, pushIzinIste: null, pushIzinDurum: null, pushKart: null, ekranAc: null, oyunAc: null, metinler: null, uygunMu: null};
  var deneyOlayi = false, surumKartiGosterildi = false;
  var C = null, kaynak = "varsayilan", oturumPopup = 0, oturumOyun = 0, sayac = {}, mesgul = false, bekci = null;

  var yerli = function () { return !!(w.Capacitor && w.Capacitor.isNativePlatform && w.Capacitor.isNativePlatform()); };
  var plat = function () { return yerli() ? w.Capacitor.getPlatform() : "web"; };
  function kayit(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function jOku(k, vars) { try { var x = JSON.parse(kayit(k)); return x == null ? vars : x; } catch (e) { return vars; } }
  function jYaz(k, v) { kayit(k, JSON.stringify(v)); }
  function anahtar(s) { return "uzak_" + A.oyun + "_" + s; }
  function bugun(t) { var d = new Date(t || Date.now()), a = function (x) { return (x < 10 ? "0" : "") + x; }; return d.getFullYear() + "-" + a(d.getMonth() + 1) + "-" + a(d.getDate()); }
  function testMi() { return kayit("crm_test") === "1" || /[?&](crmtest|uzaktest)=1/.test(w.location ? w.location.search : ""); }
  function did() {
    var k = "crm_did_" + A.oyun, v = kayit(k);
    if (!v) { v = (w.crypto && w.crypto.randomUUID) ? w.crypto.randomUUID() : "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 12); kayit(k, v); }
    return v;
  }
  function dilAl() { var d = A.dil || (navigator.language || "tr").slice(0, 2).toLowerCase(); return d === "tr" ? "tr" : "en"; }
  function surumKarsilastir(a, b) {
    var x = String(a).split("."), y = String(b).split(".");
    for (var i = 0; i < Math.max(x.length, y.length); i++) { var d = (+x[i] || 0) - (+y[i] || 0); if (d) return d < 0 ? -1 : 1; }
    return 0;
  }
  function birlestir(ham) {
    var c = JSON.parse(JSON.stringify(VARS));
    if (!ham || typeof ham !== "object") return c;
    ["kapali", "push", "puan", "popup", "reklam", "param", "surumAyar"].forEach(function (b) { if (ham[b]) for (var k in ham[b]) c[b][k] = ham[b][k]; });
    c.kampanyalar = Array.isArray(ham.kampanyalar) ? ham.kampanyalar : [];
    c.surum = ham.surum || 0;
    c.magaza = typeof ham.magaza === "string" ? ham.magaza : "";   // bu oyunun magaza adresi (2.2)
    if (ham.metinler) ["tr", "en"].forEach(function (d) { c.metinler[d] = ham.metinler[d] || {}; });
    ["deneyler", "kurallar", "etkinlikler"].forEach(function (b) { c[b] = Array.isArray(ham[b]) ? ham[b] : []; });
    /* sunucu saati: onbellekteki fark korunur (ham.simdiMs cekildigi anin sunucu saati) */
    if (ham.simdiMs && ham._alindi) c.saatFark = ham.simdiMs - ham._alindi;
    return c;
  }
  function uygula(ham, kay) {
    C = birlestir(ham); kaynak = kay;
    if (w.Puanlama && w.Puanlama.kurallar) try { w.Puanlama.kurallar(bolumEtkin("puan")); } catch (e) {}
    if (A.metinler) metinUygula(A.metinler);
    try { w.dispatchEvent(new CustomEvent("uzakayar", {detail: {surum: C.surum, kaynak: kaynak}})); } catch (e) {}
  }

  /* ---------------- UZAK AYAR 2.0: kurallar, deneyler, metin, etkinlik, surum ---------------- */
  function ozet(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  function dilim(anahtar_) { return ozet(did() + "|" + anahtar_) % 100; }   // 0-99, ayni oyuncuda hep ayni
  function hedefTutar(h, g) {
    if (!h) return true;
    if (h.dil && h.dil.indexOf(g.dil) < 0) return false;
    if (h.test && !g.test) return false;
    return true;
  }
  function deneyGrubu(d) {
    if (d.sabit) return d.gruplar[0];
    var g = gercekler();
    if (!hedefTutar(d.hedef, g)) return null;
    sayac.deney = sayac.deney || {};
    var kay = sayac.deney[d.kimlik];
    if (kay === undefined) {
      if (d.hedef && d.hedef.yeniOyuncu && d.baslangicMs && sayac.ilk < d.baslangicMs) { sayac.deney[d.kimlik] = "-"; jYaz(anahtar("sayac"), sayac); return null; }
      var r = dilim("deney:" + d.kimlik), top = 0, sec = d.gruplar[d.gruplar.length - 1];
      for (var i = 0; i < d.gruplar.length; i++) { top += d.gruplar[i].pay; if (r < top) { sec = d.gruplar[i]; break; } }
      sayac.deney[d.kimlik] = sec.ad; jYaz(anahtar("sayac"), sayac);
      A.olay("deney_grup", {k: d.kimlik, g: sec.ad, p: d.param});
      return sec;
    }
    if (kay === "-") return null;
    for (var j = 0; j < d.gruplar.length; j++) if (d.gruplar[j].ad === kay) return d.gruplar[j];
    return null;   // grup silinmis: varsayilan
  }
  /* ad: "sureCarpani" (oyun parametresi) ya da "push.izinEsik"; temel: kuralsiz deger */
  function etkin(ad, temel) {
    if (!C) return temel;
    var v = temel, g = null, i;
    /* sira: temel -> A/B deneyi -> segment kurallari (oncelik kucukten buyuge; takilan oyuncu yardimi deneyi ezer) */
    for (i = 0; i < C.deneyler.length; i++) {
      var d = C.deneyler[i];
      if (d.param !== ad) continue;
      var gr = deneyGrubu(d);
      if (gr && gr.deger !== null && gr.deger !== undefined) v = gr.deger;
    }
    for (i = 0; i < C.kurallar.length; i++) {
      var k = C.kurallar[i];
      if (!(ad in (k.param || {}))) continue;
      if (!g) g = gercekler();
      if (!hedefTutar(k.hedef, g) || !kosulTutar(k.kosul, g)) continue;
      if ((k.yuzde || 100) < 100 && dilim("kural:" + k.kimlik) >= k.yuzde) continue;
      v = k.param[ad];
    }
    return v;
  }
  function bolumEtkin(b) {
    var o = {}, kaynak_ = (C && C[b]) || {};
    for (var k in kaynak_) o[k] = etkin(b + "." + k, kaynak_[k]);
    return o;
  }
  function deneyOzeti() {
    if (!C || !sayac.deney) return "";
    return C.deneyler.map(function (d) { var x = d.sabit ? null : sayac.deney[d.kimlik]; return x && x !== "-" ? d.kimlik + ":" + x : ""; })
      .filter(Boolean).join(",");
  }
  function metinUygula(tablo) {
    if (!tablo || !C) return tablo;
    ["tr", "en"].forEach(function (d) {
      var m = C.metinler[d] || {};
      if (tablo[d] && typeof tablo[d] === "object") { for (var k in m) tablo[d][k] = m[k]; }
    });
    return tablo;
  }
  function simdiS() { return Date.now() + ((C && C.saatFark) || 0); }
  function surenEtkinlikler() {
    if (!C || C.kapali.etkinlik) return [];
    var t = simdiS(), g = null;
    return C.etkinlikler.filter(function (e) {
      if (!(e.baslangicMs <= t && t <= e.bitisMs)) return false;
      if (!g) g = gercekler();
      return hedefTutar(e.hedef, g);
    });
  }
  function bakimMi() { return !!(C && C.surumAyar && C.surumAyar.bakim); }
  function surumKartiGerek() {
    if (!C || surumKartiGosterildi || plat() === "web" || !A.surum) return "";
    var s = C.surumAyar || {};
    if (s.zorunlu && surumKarsilastir(A.surum, s.zorunlu) < 0) return "zorunlu";
    return s.onerilen && surumKarsilastir(A.surum, s.onerilen) < 0 && jOku(anahtar("surumKarti"), "") !== bugun() ? "onerilen" : "";
  }
  function surumKarti() {
    var tur = surumKartiGerek(), zorunlu = tur === "zorunlu", oneri = tur === "onerilen";
    if (!tur || !document.body) return false;
    surumKartiGosterildi = true;
    if (oneri) jYaz(anahtar("surumKarti"), bugun());
    var k = {kimlik: zorunlu ? "_surum_zorunlu" : "_surum_onerilen", eylem: "oyun:" + A.oyun, icerik: {
      tr: {ikon: "\u2728", baslik: "Yeni sürüm hazır", evet: "Güncelle", hayir: "Sonra",
        govde: zorunlu ? "Oynamaya devam etmek için oyunu güncelle." : "Yeni sürümde düzeltmeler ve iyileştirmeler var."},
      en: {ikon: "\u2728", baslik: "A new version is ready", evet: "Update", hayir: "Later",
        govde: zorunlu ? "Please update the game to keep playing." : "The new version has fixes and improvements."}}};
    A.olay("surum_karti", {tur: zorunlu ? "zorunlu" : "onerilen"});
    return kartGoster(k, true, zorunlu);
  }

  /* --- yukleme: once onbellek (aninda), sonra ag (2,5 sn zaman asimi) --- */
  function cek(zorla) {
    var onb = jOku(anahtar("onbellek"), null);
    if (!zorla && onb && Date.now() - onb.t < ONBELLEK_MS) return Promise.resolve(onb.v);
    var u = URL_ + "?oyun=" + encodeURIComponent(A.oyun) + "&plat=" + plat() + "&surum=" + encodeURIComponent(A.surum || "");
    var kontrol = w.AbortController ? new AbortController() : null;
    var zs = setTimeout(function () { if (kontrol) kontrol.abort(); }, ZAMAN_ASIMI);
    return fetch(u, kontrol ? {signal: kontrol.signal} : {}).then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
      .then(function (v) { clearTimeout(zs); if (v) v._alindi = Date.now(); jYaz(anahtar("onbellek"), {t: Date.now(), v: v}); kaynak = "ag"; return v; })
      .catch(function () { clearTimeout(zs); kaynak = onb ? "eski_onbellek" : "varsayilan"; return onb ? onb.v : null; });
  }

  /* --- yerel sayaclar (kosul gercekleri) --- */
  function sayacOku() {
    var s = jOku(anahtar("sayac"), null) || {ilk: Date.now(), gunler: [], toplamOyun: 0, izinSoruldu: 0, izinAnSay: 0, gosterim: {}, popupGun: []};
    if (s.gunler.indexOf(bugun()) < 0) {
      var onceki = s.gunler.length ? s.gunler[s.gunler.length - 1] : null;   // "geri donen oyuncu": son gelisten bu yana gun
      s.sonGelisGun = onceki ? Math.round((Date.parse(bugun() + "T12:00:00") - Date.parse(onceki + "T12:00:00")) / GUN) : 0;
      s.gunler.push(bugun()); s.gunler = s.gunler.slice(-60);
    }
    return s;
  }
  function gercekler() {
    var ek = {}; try { ek = (A.gercekler && A.gercekler()) || {}; } catch (e) {}
    var g = {oturumOyun: oturumOyun, toplamOyun: sayac.toplamOyun, gunSayisi: sayac.gunler.length,
      kurulumGun: Math.floor((Date.now() - sayac.ilk) / GUN), dil: dilAl(), plat: plat(), surum: A.surum, test: testMi(),
      pushIzin: !!sayac.pushIzin, basarisizSeri: sayac.basarisizSeri || 0, sonGelisGun: sayac.sonGelisGun || 0};
    for (var k in ek) g[k] = ek[k];
    return g;
  }
  function kosulTutar(kosul, g) {
    if (!kosul) return true;
    for (var k in kosul) {
      var b = kosul[k], v = g[k];
      if (Array.isArray(b)) { if (b.indexOf(v) < 0) return false; continue; }
      if (b && typeof b === "object") {
        if (b.min !== undefined && !(v >= b.min)) return false;
        if (b.max !== undefined && !(v <= b.max)) return false;
        if (b.icinde && b.icinde.indexOf(v) < 0) return false;
        if (b.disinda && b.disinda.indexOf(v) >= 0) return false;
        continue;
      }
      if (v !== b) return false;
    }
    return true;
  }
  function tarihTutar(t) {
    if (!t) return true;
    var b = bugun(), x = t.yillik ? b.slice(5) : b;
    if (t.baslangic && t.bitis && t.yillik && t.bitis < t.baslangic) return x >= t.baslangic || x <= t.bitis; // yil donumu
    if (t.baslangic && x < t.baslangic) return false;
    if (t.bitis && x > t.bitis) return false;
    return true;
  }
  function varyantSec(k) {
    if (!k.varyant || !k.varyant.length) return null;
    var top = 0, i; for (i = 0; i < k.varyant.length; i++) top += k.varyant[i].pay;
    if (!top) return null;
    var s = did() + k.kimlik, h = 0; for (i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    var r = (h % 10000) / 10000 * top;
    for (i = 0; i < k.varyant.length; i++) { r -= k.varyant[i].pay; if (r < 0) return k.varyant[i]; }
    return k.varyant[k.varyant.length - 1];
  }

  /* --- popup secimi --- */
  var DUYURU = "_duyuru";
  function popupSec(tetik, zorlaKimlik) {
    if (!C || C.kapali.popup) return null;
    var g = gercekler(), p = bolumEtkin("popup"), simdi = Date.now();
    if (tetik === DUYURU) {
      if (!g.test && (simdi - sayac.ilk < 6e5 || (sayac.duyuruSon && simdi - sayac.duyuruSon < 36e5))) return null;   // yeni kuran ilk 10 dk gormez
    } else if (!zorlaKimlik) {
      if (oturumPopup >= p.oturumBasina) return null;
      if (sayac.toplamOyun < p.minOyun) return null;
      var gunluk = sayac.popupGun.filter(function (t) { return bugun(t) === bugun(); }).length;
      var haftalik = sayac.popupGun.filter(function (t) { return simdi - t < 7 * GUN; }).length;
      if (gunluk >= p.gunlukSinir || haftalik >= p.haftalikSinir) return null;
    }
    var adaylar = C.kampanyalar.filter(function (k) {
      if (zorlaKimlik) return k.kimlik === zorlaKimlik;
      if (k.kapali || (tetik === DUYURU ? !(k.duyuru && icerikAl(k, null)) : k.tetik !== tetik)) return false;
      var h = k.hedef || {};
      if (h.dil && h.dil.indexOf(g.dil) < 0) return false;
      if (h.test && !g.test) return false;
      if (!tarihTutar(k.tarih) || !kosulTutar(k.kosul, g)) return false;
      var gs = sayac.gosterim[k.kimlik] || {n: 0, son: 0};
      var s = k.siklik || {omurBoyu: 2, arayDk: 1440};
      if (gs.n >= s.omurBoyu) return false;
      if (gs.son && simdi - gs.son < s.arayDk * 60000) return false;
      return true;
    });
    adaylar.sort(function (a, b) { return (b.oncelik || 50) - (a.oncelik || 50); });
    return adaylar[0] || null;
  }

  /* --- duyuru + surum karti: sakin ani bekleyip kendisi gosterir (2.2) --- */
  function sakinMi() {
    if (mesgul || !C || !document.body || document.hidden) return false;
    if (!A.uygunMu) return true;
    try { return A.uygunMu() === true; } catch (e) { return false; }
  }
  /* true: is bitti (gosterildi ya da gosterilecek sey yok) */
  function bekleyeniGoster(duyuruSerbest) {
    var d = duyuruSerbest ? popupSec(DUYURU) : null;
    if (!d && !surumKartiGerek()) return true;
    if (!sakinMi()) return false;
    if (surumKarti()) return !d;
    if (d) kartGoster(d, false);
    return true;
  }
  function bekle(ilk, acilis) {
    if (!w.document) return;
    clearTimeout(bekci);
    bekci = setTimeout(function bak() {
      /* uygunMu yoksa duyuru yalniz acilista: sonraki turlar oyun ortasina denk gelebilir */
      var bitti = true; try { bitti = bekleyeniGoster(!!A.uygunMu || acilis); } catch (e) {}
      if (!bitti && (A.uygunMu || mesgul)) { acilis = false; bekci = setTimeout(bak, 2000); }
    }, ilk);
  }

  function icerikAl(k, v) {
    var d = dilAl(), ic = {}, kaynaklar = [k.icerik && k.icerik.tr, k.icerik && k.icerik[d], v && v.icerik && v.icerik.tr, v && v.icerik && v.icerik[d]];
    kaynaklar.forEach(function (x) { if (x) for (var a in x) ic[a] = x[a]; });
    if (d === "en" && !(k.icerik && k.icerik.en)) return null;   // ingilizce metni olmayan kampanya ingilizce cihazda gosterilmez
    return ic;
  }

  /* oyun:<kod> icin varsayilan: MRM katalogundaki magaza linki (utm kaynagi bu oyun, kreatif "popup") */
  function magazaAc(kod) {
    if (kod === A.oyun && C && C.magaza) { try { w.open(C.magaza, "_blank", "noopener"); } catch (e) {} return; }
    fetch("https://mindsharp.co/capraz/katalog.json").then(function (r) { return r.json(); }).then(function (k) {
      var o = (k.oyunlar || []).filter(function (x) { return x.id === kod; })[0], m = (o && o.magaza) || {};
      var u = m[plat()] || m.web || m.ios || "";
      if (!u) return;
      u = u.replace(/\{kaynak\}/g, encodeURIComponent(A.oyun)).replace(/\{kreatif\}/g, "popup").replace(/\{kid\}/g, "");
      w.open(u, "_blank", "noopener");
    }).catch(function () {});
  }
  function eylemYap(e) {
    if (!e || e === "kapat") return;
    if (e.indexOf("ekran:") === 0) { if (A.ekranAc) A.ekranAc(e.slice(6)); return; }
    if (e.indexOf("oyun:") === 0) { if (A.oyunAc) A.oyunAc(e.slice(5)); else magazaAc(e.slice(5)); return; }
    if (e.indexOf("link:") === 0) { try { w.open(e.slice(5), "_blank", "noopener"); } catch (x) {} }
  }

  function kartGoster(k, zorla, kapatilamaz) {
    var v = varyantSec(k), ic = icerikAl(k, v);
    if (!ic || !ic.baslik) return false;
    var vAd = v ? v.ad : "-";
    mesgul = true;
    var kok = document.createElement("div");
    kok.setAttribute("role", "dialog"); kok.setAttribute("aria-modal", "true");
    kok.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:24px;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
    var kart = document.createElement("div");
    kart.style.cssText = "background:#1c1006;border:3px solid #6e4a22;border-radius:20px;padding:22px 18px;max-width:320px;width:100%;text-align:center;color:#ffe082;box-shadow:0 10px 40px rgba(0,0,0,.5)";
    function ekle(et, css, metin) { var x = document.createElement(et); x.style.cssText = css; if (metin != null) x.textContent = metin; kart.appendChild(x); return x; }
    if (ic.gorsel) { var im = ekle("img", "max-width:100px;max-height:100px;border-radius:12px;display:block;margin:0 auto 6px"); im.alt = ""; im.src = ic.gorsel; im.onerror = function () { im.remove(); }; }
    else if (ic.ikon) ekle("div", "font-size:38px", ic.ikon);
    ekle("div", "font-weight:800;font-size:18px;margin:6px 0", ic.baslik);
    if (ic.govde) ekle("div", "color:rgba(255,244,222,.85);font-size:14px;line-height:1.45", ic.govde);
    var evet = ekle("button", "display:block;width:100%;background:linear-gradient(#33b35a,#1a7d3c);color:#fff;border:0;border-radius:12px;padding:12px;margin-top:14px;font:inherit;font-weight:800;font-size:15px", ic.evet || "Tamam");
    var hayir = kapatilamaz ? null : ekle("button", "display:block;width:100%;background:transparent;border:2px solid rgba(255,255,255,.3);color:#fff;border-radius:12px;padding:10px;margin-top:8px;font:inherit", ic.hayir || (dilAl() === "tr" ? "Kapat" : "Close"));
    kok.appendChild(kart); document.body.appendChild(kok);
    function kapat() { if (kok.parentNode) kok.parentNode.removeChild(kok); mesgul = false; }
    evet.onclick = function () { if (!kapatilamaz) kapat(); A.olay("popup_tik", {k: k.kimlik, v: vAd, eylem: k.eylem}); if (kapatilamaz && k.eylem.indexOf("oyun:") === 0) magazaAc(k.eylem.slice(5)); else eylemYap(k.eylem); };
    if (hayir) hayir.onclick = function () { kapat(); A.olay("popup_kapat", {k: k.kimlik, v: vAd}); };
    if (!zorla) {
      var gs = sayac.gosterim[k.kimlik] || {n: 0, son: 0}; gs.n++; gs.son = Date.now(); sayac.gosterim[k.kimlik] = gs;
      sayac.popupGun.push(Date.now()); sayac.popupGun = sayac.popupGun.slice(-20); oturumPopup++;
      if (k.duyuru) sayac.duyuruSon = Date.now();
      jYaz(anahtar("sayac"), sayac);
    }
    A.olay("popup_gor", {k: k.kimlik, v: vAd});
    return true;
  }

  /* --- push izni (2.1: yumusak kart -> sistem penceresi) --- */
  var KART_METNI = {
    tr: {baslik: "Haber verelim mi?", govde: "Yeni bölümler gelince ve günlük ödülün hazır olunca kısa bir bildirimle haber verelim.", evet: "Evet, haber ver", hayir: "Şimdi değil"},
    en: {baslik: "Want a heads-up?", govde: "We'll send a short notification when new levels arrive and your daily reward is ready.", evet: "Yes, notify me", hayir: "Not now"}
  };
  function kartMetni() {
    var d = dilAl() === "tr" ? "tr" : "en", m = {}, kaynak = [KART_METNI[d], A.pushKart && (A.pushKart[d] || A.pushKart.tr)];
    kaynak.forEach(function (x) { if (x) for (var a in x) m[a] = x[a]; });
    ["baslik", "govde", "evet", "hayir"].forEach(function (a) { var t = U.metin("push_kart_" + a, null); if (t) m[a] = t; });
    return m;
  }
  function sistemIzni(tetik) {
    sayac.izinSoruldu = Date.now(); jYaz(anahtar("sayac"), sayac);
    if (w.Puanlama && w.Puanlama.kesinti) try { w.Puanlama.kesinti(); } catch (e) {}
    A.olay("push_izin_soruldu", {tetik: tetik});
    var p; try { p = A.pushIzinIste(); } catch (e) { p = null; }
    return Promise.resolve(p).then(function (s) {
      if (s === true || s === "granted") { sayac.pushIzin = true; jYaz(anahtar("sayac"), sayac); }
      A.olay("push_izin_sonuc", {tetik: tetik, s: s === true ? "granted" : String(s || "?")});
    }).catch(function () {});
  }
  function yumusakKart(tetik, P_) {
    var m = kartMetni();
    var kok = document.createElement("div");
    kok.setAttribute("role", "dialog"); kok.setAttribute("aria-modal", "true");
    kok.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:24px;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
    var kart = document.createElement("div");
    kart.style.cssText = "background:#1c1006;border:3px solid #6e4a22;border-radius:20px;padding:22px 18px;max-width:320px;width:100%;text-align:center;color:#ffe082;box-shadow:0 10px 40px rgba(0,0,0,.5)";
    function ekle(et, css, metin) { var x = document.createElement(et); x.style.cssText = css; if (metin != null) x.textContent = metin; kart.appendChild(x); return x; }
    ekle("div", "font-size:38px", "\uD83D\uDD14");
    ekle("div", "font-weight:800;font-size:18px;margin:6px 0", m.baslik);
    ekle("div", "color:rgba(255,244,222,.85);font-size:14px;line-height:1.45", m.govde);
    var evet = ekle("button", "display:block;width:100%;background:linear-gradient(#33b35a,#1a7d3c);color:#fff;border:0;border-radius:12px;padding:12px;margin-top:14px;font:inherit;font-weight:800;font-size:15px", m.evet);
    var hayir = ekle("button", "display:block;width:100%;background:transparent;border:2px solid rgba(255,255,255,.3);color:#fff;border-radius:12px;padding:10px;margin-top:8px;font:inherit", m.hayir);
    kok.appendChild(kart); document.body.appendChild(kok);
    sayac.kartSay = (sayac.kartSay || 0) + 1; sayac.kartSon = Date.now(); jYaz(anahtar("sayac"), sayac);
    if (w.Puanlama && w.Puanlama.kesinti) try { w.Puanlama.kesinti(); } catch (e) {}
    A.olay("push_kart_gor", {tetik: tetik, n: sayac.kartSay});
    function kapat() { if (kok.parentNode) kok.parentNode.removeChild(kok); }
    evet.onclick = function () { kapat(); A.olay("push_kart_evet", {n: sayac.kartSay}); sistemIzni(tetik).then(function () { mesgul = false; }); };
    hayir.onclick = function () { kapat(); mesgul = false; A.olay("push_kart_hayir", {n: sayac.kartSay}); };
  }
  function kartZamaniMi(P_) {
    var n = sayac.kartSay || 0;
    if (n >= (P_.kartEnFazla || 3)) return false;
    if (!n) return true;
    var ara = n === 1 ? (P_.kartAraGun1 || 7) : (P_.kartAraGun2 || 30);
    return Date.now() - (sayac.kartSon || 0) >= ara * GUN;
  }
  function pushIzinDene(tetik) {
    if (!C || C.kapali.pushIzin || !A.pushIzinIste || sayac.izinSoruldu || sayac.pushIzin) return false;
    if (plat() === "web" && !testMi()) return false;   // bildirim izni yalniz iOS/Android uygulamasinda (web'de Evet bos kalir)
    var P_ = bolumEtkin("push");
    if (tetik !== P_.izinAni) return false;
    var kartli = P_.yumusakKart !== false && !!w.document;
    if (kartli && sayac.kartSay && !kartZamaniMi(P_)) return false;   // "simdi degil" denmis: bekleme suresi
    if (!sayac.kartSay) {
      sayac.izinAnSay = (sayac.izinAnSay || 0) + 1; jYaz(anahtar("sayac"), sayac);
      if (sayac.izinAnSay < P_.izinEsik) return false;
    }
    mesgul = true;
    var durumP; try { durumP = A.pushIzinDurum ? Promise.resolve(A.pushIzinDurum()) : Promise.resolve("prompt"); } catch (e) { durumP = Promise.resolve("prompt"); }
    durumP.catch(function () { return "prompt"; }).then(function (d) {
      if (d === "granted") { sayac.pushIzin = true; jYaz(anahtar("sayac"), sayac); mesgul = false; return; }
      if (d === "yok") { mesgul = false; return; }   // bildirim eklentisi yok (or. web): sorulmaz
      if (d === "denied") { sayac.izinSoruldu = sayac.izinSoruldu || Date.now(); jYaz(anahtar("sayac"), sayac); mesgul = false; return; }
      setTimeout(function () {
        if (document.hidden) { mesgul = false; return; }
        if (kartli) yumusakKart(tetik, P_);
        else sistemIzni(tetik).then(function () { mesgul = false; });
      }, Math.max(0, P_.izinGecikmeMs || 0));
    });
    return true;
  }

  var U = {
    kur: function (ayar) {
      for (var k in ayar) A[k] = ayar[k];
      sayac = sayacOku(); jYaz(anahtar("sayac"), sayac);
      var onb = jOku(anahtar("onbellek"), null);
      uygula(onb ? onb.v : null, onb ? "onbellek" : "varsayilan");
      if (!U._dinliyor && w.document) {
        U._dinliyor = true;
        document.addEventListener("visibilitychange", function () {
          if (document.visibilityState !== "visible") return;
          var o = jOku(anahtar("onbellek"), null);
          if (!o || Date.now() - o.t > ONBELLEK_MS) cek(true).then(function (v) { if (v) uygula(v, kaynak); bekle(1200, false); });
          else if (A.uygunMu) bekle(1200, false);
        });
      }
      return cek(false).then(function (v) {
        if (v) uygula(v, kaynak);
        A.olay("uzak_yuklendi", {surum: C.surum, kaynak: kaynak});
        if (!deneyOlayi) { var d = deneyOzeti(); C.deneyler.forEach(function (x) { if (!x.sabit) deneyGrubu(x); }); d = deneyOzeti(); if (d) { deneyOlayi = true; A.olay("deney", {d: d}); } }
        bekle(1200, true);
        /* acilis yogunken istek zaman asimina ugrayabilir (or. 3B oyun): duyuru kacmasin diye bir kez daha dene */
        if (kaynak !== "ag" && kaynak !== "onbellek") setTimeout(function () { U.yenile().then(function () { if (A.uygunMu) bekle(500, false); }); }, 12000);
        return U;
      });
    },
    yenile: function () { return cek(true).then(function (v) { if (v) uygula(v, kaynak); return C; }); },
    al: function (ad, vars) { return etkin(ad, (C && C.param && C.param[ad] !== undefined) ? C.param[ad] : vars); },
    ayar: function () { return C; },
    kapaliMi: function (modul) { return !!(C && C.kapali[modul]); },
    an: function (tetik, ek) {
      ek = ek || {};
      if (/^(oyun_sonu|bolum_bitti|tur_bitti)$/.test(tetik)) { oturumOyun++; sayac.toplamOyun++; jYaz(anahtar("sayac"), sayac); }
      if (ek.sonuc === "kaybetti") { sayac.basarisizSeri = (sayac.basarisizSeri || 0) + 1; jYaz(anahtar("sayac"), sayac); }
      else if (ek.sonuc === "kazandi" || ek.olumlu) { if (sayac.basarisizSeri) { sayac.basarisizSeri = 0; jYaz(anahtar("sayac"), sayac); } }
      if (ek.sessiz) return "";   // yalniz say (or. hemen once tanitim filmi gosterildi)
      if (mesgul || !C) return "mesgul";
      if (pushIzinDene(tetik)) return "push_izin";
      if (ek.olumlu && !C.kapali.puan && w.Puanlama && w.Puanlama.olumluAn() === true) return "puan";
      var k = popupSec(tetik);
      if (k && kartGoster(k, false)) return "popup:" + k.kimlik;
      return "";
    },
    /* push ayari (izinAni, izinEsik, izinGecikmeMs): kendi izin karti olan oyunlar icin */
    pushAyar: function (ad, vars) { var v = C && C.push ? C.push[ad] : undefined; return etkin("push." + ad, v === undefined || v === null ? vars : v); },
    /* tanitim filmi kurallari (MRM v3 okur): kisiBasiEnFazla */
    reklamAyar: function (ad, vars) { var v = C && C.reklam ? C.reklam[ad] : undefined; return etkin("reklam." + ad, v === undefined || v === null ? vars : v); },
    /* ---- Uzak ayar 2.0 ---- */
    metin: function (anahtar_, vars) { var m = C && C.metinler && C.metinler[dilAl()]; return m && typeof m[anahtar_] === "string" ? m[anahtar_] : vars; },
    metinUygula: metinUygula,
    bakimMi: bakimMi,
    bakimMetni: function () { var s = (C && C.surumAyar) || {}, tr = dilAl() === "tr"; return (tr ? s.bakimMetni : (s.bakimMetniEn || s.bakimMetni)) || (tr ? "Kısa bir bakım yapıyoruz, birazdan döneceğiz." : "We're doing a short maintenance, back soon."); },
    etkinlikler: function () {
      var d = dilAl();
      return surenEtkinlikler().map(function (e) { var b = (e.baslik && (e.baslik[d] || e.baslik.tr)) || {}; return {kimlik: e.kimlik, tur: e.tur, anahtar: e.anahtar, kat: e.kat, tema: e.tema, bolumler: e.bolumler, gorev: e.gorev, hedefSayi: e.hedefSayi, odul: e.odul, baslik: b.baslik || "", bitisMs: e.bitisMs}; });
    },
    carpan: function (anahtar_) {
      var k = 1; surenEtkinlikler().forEach(function (e) { if (e.tur === "carpan" && e.anahtar === anahtar_) k *= e.kat; });
      return Math.min(k, 3);
    },
    tema: function () { var t = surenEtkinlikler().filter(function (e) { return e.tur === "tema"; }); return t.length ? t[t.length - 1].tema : null; },
    deneyler: function () { return deneyOzeti(); },
    simdi: simdiS,
    pushIzniVar: function (var_) { sayac.pushIzin = !!var_; jYaz(anahtar("sayac"), sayac); },
    riza: function (evet) {
      jYaz(anahtar("riza"), !!evet);
      return fetch(URL_, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({oyun: A.oyun, did: did(), riza: !!evet})})
        .then(function (r) { return r.ok; }).catch(function () { return false; });
    },
    rizaVar: function () { return jOku(anahtar("riza"), false) === true; },
    /* kitin bir penceresi acik mi / acilmak uzere mi (2.2) */
    acikMi: function () { return mesgul; },
    /* test paneli */
    test: function () {
      return {kaynak: kaynak, surum: C && C.surum, kapali: C && C.kapali, toplamOyun: sayac.toplamOyun, gunSayisi: sayac.gunler.length,
        izinSoruldu: !!sayac.izinSoruldu, pushKart: sayac.kartSay || 0, push: C && C.push, popupBugun: sayac.popupGun.filter(function (t) { return bugun(t) === bugun(); }).length,
        kampanyalar: C ? C.kampanyalar.map(function (k) { return k.kimlik + " (" + k.tetik + ")"; }) : [],
        deneyler: deneyOzeti(), basarisizSeri: sayac.basarisizSeri || 0, sonGelisGun: sayac.sonGelisGun || 0,
        kurallar: C ? C.kurallar.map(function (k) { return k.kimlik; }) : [], etkinlikler: surenEtkinlikler().map(function (e) { return e.kimlik; }),
        surumAyar: C && C.surumAyar, metinSayisi: C ? Object.keys(C.metinler.tr || {}).length + Object.keys(C.metinler.en || {}).length : 0};
    },
    zorla: function (kimlik) { var k = popupSec(null, kimlik); return k ? kartGoster(k, true) : false; },
    sifirla: function () { kayit(anahtar("sayac"), ""); kayit(anahtar("onbellek"), ""); sayac = sayacOku(); oturumPopup = 0; oturumOyun = 0; }
  };
  w.UzakAyar = U;
})(window);
