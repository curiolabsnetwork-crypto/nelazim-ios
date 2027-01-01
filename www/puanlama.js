/* Mendebur ortak mağaza puanlama isteği 2.1 (web + Capacitor) — tüm oyunlarda AYNI dosya, değiştirmeden kopyala.
 * Kaynak: C:\Dev\_ortak\puanlama\puanlama.js · Kural: C:\Dev\_ortak\STANDART.md "Puan ve push izni standardı 2.0" (18 Ara 2026).
 *
 *   Puanlama.kur({ oyun: "duzenek", olay: function (ad, p) { MendeburOlcum.olay(ad, p); },
 *                  iosId: "6762506962", androidPaket: "co.mindsharp.app",          // elle "Puan ver" satırı için
 *                  cocuk: false, ebeveynKapisi: function (devam) { ... devam(); } }); // çocuk oyununda zorunlu
 *   Puanlama.olumluAn();          // gerçekten iyi anda, sonuç ekranında (3 yıldız, rekor, kazanma). Uygun değilse hiçbir şey yapmaz.
 *   Puanlama.reklamGosterildi();  // tanıtım filmi gösterilince (hemen ardından istek yok)
 *   Puanlama.kesinti();           // aynı oturumda başka sistem penceresi açıldı (push izni, ATT) → bu oturumda puan isteği yok
 *   Puanlama.magazaAc();          // Ayarlar > "Puan ver" satırı: mağazanın yorum sayfasını açar (API değil; Google kuralı)
 *   Puanlama.kurallar({...});     // uzak ayardan (mendebur-uzak.js kendisi çağırır)
 *   Puanlama.durum();             // test paneli
 *
 * Kurallar (kodda; uzak ayar yalnız SINIR içinde değiştirir):
 *  - Yalnız yerel uygulamada (iOS/Android) sistem penceresi: iOS SKStoreReviewController, Android Play In-App Review.
 *    Önden "beğendin mi?" penceresi, puan karşılığı ödül, kendi yıldız pencereniz YASAK (Apple 5.6.1, Google In-App Review kuralı).
 *  - Eşik: en az minGun farklı oyun günü, en az minAn olumlu an, en az minSureSn aktif oyun süresi.
 *  - Öne yığılır (oyuncu kaybı ilk haftalarda büyük): iOS 1. istek uygun olunca, 2. istek +ilkAraGun (10),
 *    sonrakiler +sonrakiAraGun (30) ve 365 günde en çok yillikSinir (3; Apple da 3'ten fazlasını göstermez).
 *    Android: +androidIlkAraGun (30), sonra +androidAraGun (60), 365 günde en çok androidYillik (6; Google kotası gizli, ~ayda 1).
 *  - Oturum başına en çok 1 istek; aynı oturumda push izni/ATT sorulduysa istek yok; tanıtım filminden sonra reklamSonrasiSn yok.
 *  - Test cihazında (crm_test=1) pencereyi gerçekten çağırır ama sayaç tutmaz.
 * Gereken eklenti: @capacitor-community/in-app-review (Capacitor.Plugins.InAppReview.requestReview()).
 */
(function (w) {
  "use strict";
  var GUN = 864e5, anahtar = "puanlama_v1";
  var A = { oyun: "oyun", olay: function () {}, iosId: "", androidPaket: "", cocuk: false, ebeveynKapisi: null };
  /* Varsayılanlar ve sınırlar. Sunucu şeması (uzakSema.js) aynı sınırları uygular. */
  var R = { minGun: 1, minAn: 3, minSureSn: 300, ilkAraGun: 10, sonrakiAraGun: 30, yillikSinir: 3,
            androidIlkAraGun: 30, androidAraGun: 60, androidYillik: 6, reklamSonrasiSn: 60 };
  var SINIR = { minGun: [1, 30], minAn: [1, 30], minSureSn: [0, 3600], ilkAraGun: [7, 120], sonrakiAraGun: [30, 365], yillikSinir: [0, 3],
                androidIlkAraGun: [30, 180], androidAraGun: [30, 365], androidYillik: [0, 12], reklamSonrasiSn: [60, 900] };
  /* 2.1 (1 Oca 2027): olcum. puan_kontrol = olumlu anda kosul sonucu (oturumda her sonuc bir kez),
   * puanlama_gosterildi / _gosterilmedi = istekten sonra 3 sn icinde uygulama odagi kaybetti mi (sistem penceresi acildi mi;
   * MindSharp V826 yontemi: iOS'ta %90 guvenilir, Android'de Play kotasi pencereyi cogu zaman gostermez). Apple/Google puani bildirmez. */
  var kontrolGorulen = {};
  function kontrolYaz(sonuc, d) {
    if (kontrolGorulen[sonuc]) return; kontrolGorulen[sonuc] = 1;
    try { A.olay("puan_kontrol", { sonuc: sonuc, an: d.an, gun: d.gunler.length, sn: d.sure || 0 }); } catch (e) {}
  }
  function gorundu() {
    var t0 = Date.now(), oldu = false;
    var f = function () { if (oldu || Date.now() - t0 > 3000) return; oldu = true; try { A.olay("puanlama_gosterildi", { plat: plat() }); } catch (e) {} };
    var vis = function () { if (document.hidden) f(); };
    try { document.addEventListener("visibilitychange", vis); w.addEventListener("blur", f); } catch (e) {}
    setTimeout(function () {
      try { document.removeEventListener("visibilitychange", vis); w.removeEventListener("blur", f); } catch (e) {}
      if (!oldu) try { A.olay("puanlama_gosterilmedi", { plat: plat() }); } catch (e) {}
    }, 3100);
  }
  var oturumIstek = false, oturumKesinti = false, aktifBas = 0;
  function bugun() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function oku() { try { return JSON.parse(localStorage.getItem(anahtar + "_" + A.oyun)) || null; } catch (e) { return null; } }
  function yaz(d) { try { localStorage.setItem(anahtar + "_" + A.oyun, JSON.stringify(d)); } catch (e) {} }
  function durum() {
    var d = oku() || { ilk: Date.now(), gunler: [], an: 0, istekler: [], sonReklam: 0 };
    if (!d.gunler) d.gunler = [];
    if (!d.istekler) d.istekler = [];
    if (d.gunler.indexOf(bugun()) < 0) { d.gunler.push(bugun()); d.gunler = d.gunler.slice(-30); }
    if (typeof d.sure !== "number") d.sure = 0;
    return d;
  }
  function plat() {
    try { var C = w.Capacitor; if (!C || !C.isNativePlatform || !C.isNativePlatform()) return "web"; return C.getPlatform ? C.getPlatform() : "web"; }
    catch (e) { return "web"; }
  }
  function yerli() { var p = plat(); return p === "ios" || p === "android"; }
  function test() { try { return localStorage.getItem("crm_test") === "1"; } catch (e) { return false; } }
  /* aktif oyun süresi: uygulama önde olduğu sürece sayılır */
  function sureTopla() {
    if (!aktifBas) return;
    var d = durum(), ek = Math.min(1800, (Date.now() - aktifBas) / 1000);
    d.sure = Math.round((d.sure || 0) + ek); aktifBas = Date.now(); yaz(d);
  }
  function gorunurluk() {
    if (!w.document) return;
    if (document.visibilityState === "visible") { if (aktifBas) sureTopla(); else aktifBas = Date.now(); }
    else { sureTopla(); aktifBas = 0; }
  }

  function uygunMu(d, simdi) {
    var p = plat(), ios = p !== "android";
    var yillik = ios ? R.yillikSinir : R.androidYillik, ilkAra = ios ? R.ilkAraGun : R.androidIlkAraGun, ara = ios ? R.sonrakiAraGun : R.androidAraGun;
    if (oturumIstek) return "oturumda_istendi";
    if (oturumKesinti) return "oturumda_kesinti";
    if (d.gunler.length < R.minGun) return "az_gun";
    if (d.an < R.minAn) return "az_an";
    if ((d.sure || 0) < R.minSureSn) return "az_sure";
    if (simdi - d.sonReklam < R.reklamSonrasiSn * 1000) return "reklam_sonrasi";
    var yil = d.istekler.filter(function (t) { return simdi - t < 365 * GUN; });
    if (yil.length >= yillik) return "yillik_sinir";
    if (d.istekler.length) {
      var son = d.istekler[d.istekler.length - 1], gerek = d.istekler.length === 1 ? ilkAra : ara;
      if (simdi - son < gerek * GUN) return "yakin_istek";
    }
    return "";
  }
  function magazaUrl() {
    if (plat() === "android" || (!A.iosId && A.androidPaket && /android/i.test(navigator.userAgent || "")))
      return A.androidPaket ? "https://play.google.com/store/apps/details?id=" + A.androidPaket + "&showAllReviews=true" : "";
    return A.iosId ? "https://apps.apple.com/app/id" + A.iosId + "?action=write-review" : "";
  }
  function ac(u) {
    try { var B = w.Capacitor && w.Capacitor.Plugins && w.Capacitor.Plugins.Browser; if (B && B.open) { B.open({ url: u }); return; } } catch (e) {}
    try { w.open(u, "_blank", "noopener"); } catch (e) { try { location.href = u; } catch (e2) {} }
  }

  var P = {
    surum: 2,
    kur: function (ayar) {
      for (var k in ayar) A[k] = ayar[k];
      var d = durum(); yaz(d);
      if (!P._dinliyor && w.document) {
        P._dinliyor = true;
        document.addEventListener("visibilitychange", gorunurluk);
        w.addEventListener("pagehide", sureTopla);
        var zm = setInterval(function () { if (document.visibilityState === "visible") sureTopla(); }, 30000);
        if (zm && zm.unref) zm.unref();
        if (document.visibilityState === "visible") aktifBas = Date.now();
      }
    },
    kurallar: function (k) {
      for (var a in SINIR) if (k && typeof k[a] === "number" && isFinite(k[a])) R[a] = Math.min(SINIR[a][1], Math.max(SINIR[a][0], Math.round(k[a])));
    },
    reklamGosterildi: function () { var d = durum(); d.sonReklam = Date.now(); yaz(d); },
    kesinti: function () { oturumKesinti = true; },
    durum: function () {
      sureTopla(); var d = durum();
      return { plat: plat(), gunler: d.gunler.length, an: d.an, sureSn: d.sure, istek: d.istekler.length, engel: uygunMu(d, Date.now()) || "yok", kurallar: R };
    },
    olumluAn: function () {
      sureTopla();
      var d = durum(), simdi = Date.now(); d.an += 1;
      var engel = uygunMu(d, simdi) || (yerli() ? "" : "web");
      kontrolYaz(engel || "istendi", d);
      if (engel) { yaz(d); return false; }
      var C = w.Capacitor, eklenti = C && ((C.Plugins && C.Plugins.InAppReview) || (C.registerPlugin && C.registerPlugin("InAppReview")));
      if (!eklenti || !eklenti.requestReview) { yaz(d); A.olay("puanlama_eklenti_yok", {}); return false; }
      if (!test()) d.istekler.push(simdi);
      d.istekler = d.istekler.slice(-12);
      yaz(d); oturumIstek = true;
      try { var r = eklenti.requestReview(); if (r && r.catch) r.catch(function () {}); A.olay("puanlama_istendi", { an: d.an, n: d.istekler.length, gun: d.gunler.length }); gorundu(); } catch (e) {}
      return true;
    },
    magazaAc: function () {
      var u = magazaUrl(); if (!u) return false;
      A.olay("puan_ver_elle", { plat: plat() });
      if (A.cocuk) { if (typeof A.ebeveynKapisi === "function") A.ebeveynKapisi(function () { ac(u); }); return true; }
      ac(u); return true;
    },
    magazaUrl: magazaUrl
  };
  w.Puanlama = P;
})(window);
