/* Mendebur olcum istemcisi (web + Capacitor) - tum oyunlarda AYNI dosya, degistirmeden kopyala.
 * Kaynak: C:\Dev\_ortak\olcum\istemci\mendebur-olcum.js   Standart: C:\Dev\_ortak\olcum\README.md
 *
 * Oyun acilir acilmaz, bir kez:
 *   MendeburOlcum.baslat({oyun: "sobe", surum: "1.3.0"});
 * Ortak olaylar:
 *   MendeburOlcum.bolumBasla(no, deneme)            -> bolum_basla
 *   MendeburOlcum.bolumBitti(no, sonuc, sureSn, ek) -> bolum_bitti  (sonuc: "kazandi" | "kaybetti" | "cikti")
 *   MendeburOlcum.ftueAdim(ad)  / .ftueBitti()      -> ftue_adim / ftue_bitti (bir kez)
 *   MendeburOlcum.ekran(ad)                          -> ekran (+ dokunuslarin ekran adi)
 *   MendeburOlcum.tik(dugme)                         -> cihazda sayilir, pakete tik_ozet olarak girer
 *   MendeburOlcum.izin(sonuc) / .paylas(tur, sonuc) / .ayar(ad, deger) / .capraz(gorTik, hedef, bolum)
 *   MendeburOlcum.olay("enerji_bitti", {bolum: 7})  -> oyuna ozel olay (C:\Dev\_ortak\olcum\oyunlar\<kod>.md)
 * Otomatik: oturum_basla / oturum_bitti{aktif_sn} / hata.
 * Gonderim: 60 sn'de bir, 50 olayda bir ya da arka plana gecince TEK paket. Gonderilemeyen paket saklanir (en cok 20).
 * Test cihazi: localStorage "crm_test"="1" ya da ?crmtest=1 / ?olcumtest=1 (CRM ile ortak) -> pano disi.
 * Cihaz kimligi CRM ile ortak (localStorage crm_did_<oyun>).
 */
(function (w) {
  "use strict";
  var URL_ = "https://europe-west1-mindsharp-af404.cloudfunctions.net/olcumYaz";
  var S = {oyun: null, surum: "", did: null, sid: null, test: false, q: [], ms: 0, ekran: "", tik: {},
    son: {}, gizliMs: 0, aktif: 0, sonDokunus: 0, sonSayim: 0, zaman: null};
  var yerli = function () { return !!(w.Capacitor && w.Capacitor.isNativePlatform && w.Capacitor.isNativePlatform()); };
  var plat = function () { return yerli() ? w.Capacitor.getPlatform() : "web"; };
  var kayit = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  function rid() {
    return (w.crypto && w.crypto.randomUUID) ? w.crypto.randomUUID() :
      "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  }
  function gun() {
    var d = new Date(), a = function (x) { return (x < 10 ? "0" : "") + x; };
    return d.getFullYear() + "-" + a(d.getMonth() + 1) + "-" + a(d.getDate());
  }

  /* --- aktif sure: son dokunustan 20 sn icinde ve ekran gorunurken gecen saniyeler --- */
  function sureSay() {
    var t = Date.now();
    if (S.sonSayim && document.visibilityState === "visible") {
      var bas = Math.max(S.sonSayim, S.sonDokunus), bit = Math.min(t, S.sonDokunus + 20000);
      if (bit > bas) S.aktif += (bit - bas) / 1000;
    }
    S.sonSayim = t;
  }

  function olay(a, p) {
    if (!S.oyun || !a) return;
    var t = Date.now(), anahtar = a + "|" + JSON.stringify(p || {});
    if (S.son[anahtar] && t - S.son[anahtar] < 800) return;   // ayni olay 800 ms icinde tekrar yazilmaz
    S.son[anahtar] = t;
    if (!S.q.length) S.ms = t;
    S.q.push({a: String(a).slice(0, 24), t: t - S.ms, p: p || {}});
    if (S.q.length >= 50) gonder(false);
  }

  function paketle() {
    var tk = Object.keys(S.tik);
    if (tk.length) { olay("tik_ozet", S.tik); S.tik = {}; }
    if (!S.q.length) return null;
    var b = {oyun: S.oyun, did: S.did, sid: S.sid, plat: plat(), surum: S.surum,
      dil: (navigator.language || "").slice(0, 12),
      tz: (Intl.DateTimeFormat().resolvedOptions().timeZone || ""), gun: gun(), ms: S.ms, o: S.q};
    if (S.test) b.test = true;
    S.q = [];
    return JSON.stringify(b);
  }

  function bekleyen(ekle) {
    var a = [];
    try { a = JSON.parse(kayit("olcum_bekleyen") || "[]"); } catch (e) {}
    if (ekle) { a.push(ekle); a = a.slice(-20); kayit("olcum_bekleyen", JSON.stringify(a)); return a; }
    kayit("olcum_bekleyen", "[]");
    return a;
  }

  function yolla(govde, isaret) {
    if (isaret && navigator.sendBeacon) {
      try { if (navigator.sendBeacon(URL_, new Blob([govde], {type: "text/plain"}))) return; } catch (e) {}
    }
    try {
      fetch(URL_, {method: "POST", headers: {"Content-Type": "text/plain"}, body: govde, keepalive: true})
        .then(function (r) { if (!r.ok && r.status >= 500) bekleyen(govde); w.MendeburOlcum.sonDurum = r.status; })
        .catch(function () { bekleyen(govde); });
    } catch (e) { bekleyen(govde); }
  }

  function gonder(isaret) {
    var g = paketle();
    if (g) yolla(g, isaret);
  }

  function oturumBasla(ilk, kaynak) {
    S.sid = rid(); S.aktif = 0; S.sonDokunus = Date.now(); S.sonSayim = Date.now();
    olay("oturum_basla", {ilk: !!ilk, kaynak: kaynak || "dogrudan"});
  }
  function oturumBitti() {
    sureSay();
    olay("oturum_bitti", {aktif_sn: Math.round(S.aktif)});
    gonder(true);
  }

  function baslat(o) {
    if (S.oyun || !o || !o.oyun) return;
    S.oyun = o.oyun; S.surum = o.surum || "";
    S.did = kayit("crm_did_" + S.oyun);
    if (!S.did) { S.did = rid(); kayit("crm_did_" + S.oyun, S.did); }
    var ara = (w.location && location.search) || "";
    if (/[?&](crm|olcum)test=1/.test(ara)) kayit("crm_test", "1");
    S.test = kayit("crm_test") === "1";
    var ilk = !kayit("olcum_ilk_" + S.oyun);
    if (ilk) kayit("olcum_ilk_" + S.oyun, "1");
    var kaynak = /[?&](j|g|davet|ref)=/.test(ara) ? "link" : (o.kaynak || "dogrudan");
    bekleyen().forEach(function (g) { yolla(g, false); });
    oturumBasla(ilk, kaynak);

    ["pointerdown", "touchstart", "keydown"].forEach(function (ev) {
      document.addEventListener(ev, function () { sureSay(); S.sonDokunus = Date.now(); }, {passive: true, capture: true});
    });
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") { S.gizliMs = Date.now(); oturumBitti(); }
      else if (S.gizliMs && Date.now() - S.gizliMs > 30000) oturumBasla(false, "dogrudan");
      else { S.sonSayim = Date.now(); }
    });
    w.addEventListener("pagehide", function () { if (document.visibilityState !== "hidden") oturumBitti(); });
    w.addEventListener("error", function (e) { olay("hata", {mesaj: String((e && e.message) || "hata").slice(0, 80)}); });
    w.addEventListener("unhandledrejection", function (e) {
      olay("hata", {mesaj: String((e && e.reason && (e.reason.message || e.reason)) || "promise").slice(0, 80)});
    });
    S.zaman = setInterval(function () { sureSay(); gonder(false); }, 60000);
  }

  w.MendeburOlcum = {
    baslat: baslat, olay: olay, sonDurum: null,
    bolumBasla: function (no, deneme) { olay("bolum_basla", {bolum: no, deneme: deneme || 1}); },
    bolumBitti: function (no, sonuc, sureSn, ek) {
      var p = {bolum: no, sonuc: sonuc || "kazandi", sure_sn: Math.round(sureSn || 0)};
      for (var k in (ek || {})) p[k] = ek[k];
      olay("bolum_bitti", p);
    },
    ftueAdim: function (ad) { olay("ftue_adim", {adim: ad}); },
    ftueBitti: function (sureSn) {
      if (kayit("olcum_ftue_" + S.oyun)) return; kayit("olcum_ftue_" + S.oyun, "1");
      olay("ftue_bitti", {sure_sn: Math.round(sureSn || 0)});
    },
    ekran: function (ad) { S.ekran = String(ad || "").slice(0, 24); olay("ekran", {ad: S.ekran}); },
    tik: function (dugme) {
      var k = ((S.ekran || "-") + "/" + String(dugme || "?")).slice(0, 60);
      S.tik[k] = (S.tik[k] || 0) + 1;
    },
    izin: function (sonuc) { olay("izin", {sonuc: sonuc}); },
    paylas: function (tur, sonuc) { olay("paylas", {tur: tur, sonuc: sonuc || "acildi"}); },
    ayar: function (ad, deger) { olay("ayar", {ad: ad, deger: deger}); },
    capraz: function (gorTik, hedef, bolum) { olay(gorTik === "tik" ? "capraz_tik" : "capraz_gor", {hedef: hedef, bolum: bolum}); },
    testCihazi: function (acik) { kayit("crm_test", acik ? "1" : "0"); S.test = !!acik; },
    gonder: function () { gonder(false); },
  };
})(typeof window !== "undefined" ? window : this);
