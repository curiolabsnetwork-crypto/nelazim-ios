/* Mendebur CRM istemcisi (web + Capacitor) - tum oyunlarda AYNI dosya, degistirmeden kopyala.
 * Kaynak: C:\Dev\_ortak\crm\istemci\mendebur-crm.js
 *
 * Kullanim (oyun acilir acilmaz, bir kez):
 *   MendeburCRM.baslat({oyun: "sobe", surum: "1.3.0"});
 * Ilk basarili andan sonra (ilk bolum bitti, ilk tur kazanildi vb.) bildirim izni:
 *   MendeburCRM.izinIste();
 * Istege bagli:
 *   MendeburCRM.ilerleme(seviyeNo);   // bolum/seviye bitince
 *   MendeburCRM.ftueBitti();          // egitim bitince (bir kez)
 *
 * Capacitor icin gereken eklentiler: @capacitor-firebase/messaging, @capacitor/device, @capacitor/app
 * (yoksa yalniz olcum yapar, push token'i yazilmaz). Web'de push yok, yalniz olcum.
 * Test cihazi: localStorage'da "crm_test"="1" ya da URL'de ?crmtest=1 -> pano ve push disi.
 */
(function (w) {
  "use strict";
  var URL_ = "https://europe-west1-mindsharp-af404.cloudfunctions.net/crmYaz";
  var D = {oyun: null, surum: "", did: null, ortak: null, sonAcilis: 0, test: false};
  var yerli = function () { return !!(w.Capacitor && w.Capacitor.isNativePlatform && w.Capacitor.isNativePlatform()); };
  /* yalniz yerel uygulamada: web'de Capacitor.Plugins vekili "not implemented" hatasi firlatir */
  var P = function (ad) { return yerli() && w.Capacitor.Plugins && w.Capacitor.Plugins[ad]; };
  var plat = function () { return yerli() ? w.Capacitor.getPlatform() : "web"; };

  function kimlik() {
    var k = "crm_did_" + D.oyun, v = null;
    try { v = localStorage.getItem(k); } catch (e) {}
    if (!v) {
      v = (w.crypto && w.crypto.randomUUID) ? w.crypto.randomUUID() :
        "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
      try { localStorage.setItem(k, v); } catch (e) {}
    }
    return v;
  }

  function yaz(olay, ek) {
    try {
      var b = {oyun: D.oyun, did: D.did, olay: olay, plat: plat(), surum: D.surum,
        dil: (navigator.language || "").slice(0, 12),
        tz: (Intl.DateTimeFormat().resolvedOptions().timeZone || "")};
      if (D.ortak) b.ortak = D.ortak;
      if (D.test) b.test = true;
      for (var k in (ek || {})) b[k] = ek[k];
      fetch(URL_, {method: "POST", headers: {"Content-Type": "text/plain"}, body: JSON.stringify(b), keepalive: true})
        .catch(function () {});
    } catch (e) {}
  }

  function acilis() {
    var t = Date.now();
    if (t - D.sonAcilis < 30 * 60000) return;   // 30 dk icinde tekrar sayma
    D.sonAcilis = t;
    yaz("acilis");
  }

  async function tokenAl(tekrar) {
    var M = P("FirebaseMessaging"); if (!M) return;
    for (var i = 0; i < (tekrar || 4); i++) {   // iOS'ta token gecikmeli gelir
      try {
        var r = await M.getToken();
        if (r && r.token) { yaz("token", {token: r.token, izin: "granted"}); return; }
      } catch (e) {}
      await new Promise(function (ok) { setTimeout(ok, 3000 * (i + 1)); });
    }
  }

  async function baslat(o) {
    if (D.oyun) return;
    D.oyun = o.oyun; D.surum = o.surum || ""; D.did = kimlik();
    try { D.test = localStorage.getItem("crm_test") === "1" || /[?&]crmtest=1/.test(location.search); } catch (e) {}
    try { if (/[?&]crmtest=1/.test(location.search)) localStorage.setItem("crm_test", "1"); } catch (e) {}
    try { var Dev = P("Device"); if (Dev) { var id = await Dev.getId(); D.ortak = id && (id.identifier || id.uuid) || null; } } catch (e) {}
    acilis();
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") acilis(); });
    var A = P("App"); if (A) A.addListener("resume", acilis);

    var M = P("FirebaseMessaging");
    if (M) {
      M.addListener("notificationActionPerformed", function (e) {
        var d = (e && e.notification && e.notification.data) || {};
        if (d.crm) yaz("push_acildi", {pid: d.crm});
      });
      M.addListener("tokenReceived", function (e) { if (e && e.token) yaz("token", {token: e.token}); });
      try {
        var p = await M.checkPermissions();
        var durum = p && p.receive;   // granted | denied | prompt
        if (durum) yaz("izin", {izin: durum === "granted" ? "granted" : durum === "denied" ? "denied" : "prompt"});
        if (durum === "granted") tokenAl(4);
      } catch (e) {}
    }
  }

  /* Bildirim izni: ilk basarili deneyimden SONRA cagir (ilk acilista degil). Bir kez sorar. */
  async function izinIste() {
    var M = P("FirebaseMessaging"); if (!M) return "yok";
    try {
      var p = await M.checkPermissions();
      if (p.receive === "granted") { tokenAl(4); return "granted"; }
      if (p.receive === "denied") return "denied";
      var r = await M.requestPermissions();
      var durum = r && r.receive === "granted" ? "granted" : "denied";
      yaz("izin", {izin: durum});
      if (durum === "granted") tokenAl(4);
      return durum;
    } catch (e) { return "hata"; }
  }
  /* 18 Ara 2026: izin durumu (sormadan): "granted" | "denied" | "prompt" | "yok" */
  async function izinDurum() {
    var M = P("FirebaseMessaging"); if (!M) return "yok";
    try { var p = await M.checkPermissions(); return p.receive === "granted" ? "granted" : p.receive === "denied" ? "denied" : "prompt"; }
    catch (e) { return "prompt"; }
  }
  /* Ayarlar > Bildirimler: izin reddedildiyse telefonun uygulama ayarini acar (App eklentisi varsa) */
  async function ayarAc() {
    try { var N = P("NativeSettings"); if (N && N.open) { await N.open({optionAndroid: "application_details", optionIOS: "app"}); return true; } } catch (e) {}
    try { if (w.Capacitor && w.Capacitor.getPlatform && w.Capacitor.getPlatform() === "ios") { w.open("app-settings:", "_system"); return true; } } catch (e) {}
    return false;
  }

  w.MendeburCRM = {
    baslat: baslat, izinIste: izinIste, izinDurum: izinDurum, ayarAc: ayarAc,
    ilerleme: function (sv) { yaz("ilerleme", {sv: sv}); },
    ftueBitti: function () { try { if (localStorage.getItem("crm_ftue_" + D.oyun)) return; localStorage.setItem("crm_ftue_" + D.oyun, "1"); } catch (e) {} yaz("ftue_bitti"); },
  };
})(typeof window !== "undefined" ? window : this);
