/* Mendebur uzak ayar istemcisi (web + Capacitor) - tum oyunlarda AYNI dosya, degistirmeden kopyala.
 * Kaynak: C:\Dev\_ortak\uzak-ayar\mendebur-uzak.js   Talimat: C:\Dev\_ortak\uzak-ayar\README.md
 * Panel: https://mendeburstudios.com/control/  (parametre, push izni ani, puan kurallari, popup ve push kampanyalari)
 *
 * Store kurali: uzaktan yalniz VERI gelir (sayi, metin, acik/kapali). Kod indirilmez, calistirilmaz.
 *
 * Acilista bir kez (await sart degil; ayar gelene kadar varsayilanlar ve son onbellek kullanilir):
 *   UzakAyar.kur({
 *     oyun: "duzenek", surum: "1.2.0",
 *     olay: function (ad, p) { MendeburOlcum.olay(ad, p); },
 *     gercekler: function () { return {ilerleme: 12, ftueBitti: true, sonSonuc: "kazandi"}; }, // kosullar icin
 *     pushIzinIste: function () { return MendeburCRM.izinIste(); },   // sistem izin penceresini acan fonksiyon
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
 * Olaylar: uzak_yuklendi{surum,kaynak}, popup_gor{k,v}, popup_tik{k,v,eylem}, popup_kapat{k,v}, push_izin_soruldu{tetik}.
 * Bagimli: puanlama.js (varsa, Puanlama.kurallar ile uzak kurallari alir).
 */
(function (w) {
  "use strict";
  var URL_ = "https://europe-west1-mindsharp-af404.cloudfunctions.net/uzakAyar";
  var ONBELLEK_MS = 3 * 3600e3, ZAMAN_ASIMI = 2500, GUN = 864e5;
  var VARS = {
    kapali: {popup: false, puan: false, pushIzin: false, pushKampanya: false},
    push: {izinAni: "bolum_bitti", izinEsik: 1, izinGecikmeMs: 800},
    puan: {minGun: 2, minAn: 3, araGun: 120, yillikSinir: 3, reklamSonrasiSn: 60},
    popup: {oturumBasina: 1, gunlukSinir: 1, haftalikSinir: 3, minOyun: 2},
    reklam: {kisiBasiEnFazla: 10},   /* MRM v3: kisi basi omur boyu tanitim filmi */
    param: {}, kampanyalar: [], surum: 0
  };
  var A = {oyun: null, surum: "", dil: null, olay: function () {}, gercekler: null, pushIzinIste: null, ekranAc: null, oyunAc: null};
  var C = null, kaynak = "varsayilan", oturumPopup = 0, oturumOyun = 0, sayac = {}, mesgul = false;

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
    ["kapali", "push", "puan", "popup", "reklam", "param"].forEach(function (b) { if (ham[b]) for (var k in ham[b]) c[b][k] = ham[b][k]; });
    c.kampanyalar = Array.isArray(ham.kampanyalar) ? ham.kampanyalar : [];
    c.surum = ham.surum || 0;
    return c;
  }
  function uygula(ham, kay) {
    C = birlestir(ham); kaynak = kay;
    if (w.Puanlama && w.Puanlama.kurallar) try { w.Puanlama.kurallar(C.puan); } catch (e) {}
  }

  /* --- yukleme: once onbellek (aninda), sonra ag (2,5 sn zaman asimi) --- */
  function cek(zorla) {
    var onb = jOku(anahtar("onbellek"), null);
    if (!zorla && onb && Date.now() - onb.t < ONBELLEK_MS) return Promise.resolve(onb.v);
    var u = URL_ + "?oyun=" + encodeURIComponent(A.oyun) + "&plat=" + plat() + "&surum=" + encodeURIComponent(A.surum || "");
    var kontrol = w.AbortController ? new AbortController() : null;
    var zs = setTimeout(function () { if (kontrol) kontrol.abort(); }, ZAMAN_ASIMI);
    return fetch(u, kontrol ? {signal: kontrol.signal} : {}).then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
      .then(function (v) { clearTimeout(zs); jYaz(anahtar("onbellek"), {t: Date.now(), v: v}); kaynak = "ag"; return v; })
      .catch(function () { clearTimeout(zs); kaynak = onb ? "eski_onbellek" : "varsayilan"; return onb ? onb.v : null; });
  }

  /* --- yerel sayaclar (kosul gercekleri) --- */
  function sayacOku() {
    var s = jOku(anahtar("sayac"), null) || {ilk: Date.now(), gunler: [], toplamOyun: 0, izinSoruldu: 0, izinAnSay: 0, gosterim: {}, popupGun: []};
    if (s.gunler.indexOf(bugun()) < 0) { s.gunler.push(bugun()); s.gunler = s.gunler.slice(-60); }
    return s;
  }
  function gercekler() {
    var ek = {}; try { ek = (A.gercekler && A.gercekler()) || {}; } catch (e) {}
    var g = {oturumOyun: oturumOyun, toplamOyun: sayac.toplamOyun, gunSayisi: sayac.gunler.length,
      kurulumGun: Math.floor((Date.now() - sayac.ilk) / GUN), dil: dilAl(), plat: plat(), surum: A.surum, test: testMi(),
      pushIzin: !!sayac.pushIzin};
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
  function popupSec(tetik, zorlaKimlik) {
    if (!C || C.kapali.popup) return null;
    var g = gercekler(), p = C.popup, simdi = Date.now();
    if (!zorlaKimlik) {
      if (oturumPopup >= p.oturumBasina) return null;
      if (sayac.toplamOyun < p.minOyun) return null;
      var gunluk = sayac.popupGun.filter(function (t) { return bugun(t) === bugun(); }).length;
      var haftalik = sayac.popupGun.filter(function (t) { return simdi - t < 7 * GUN; }).length;
      if (gunluk >= p.gunlukSinir || haftalik >= p.haftalikSinir) return null;
    }
    var adaylar = C.kampanyalar.filter(function (k) {
      if (zorlaKimlik) return k.kimlik === zorlaKimlik;
      if (k.kapali || k.tetik !== tetik) return false;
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

  function icerikAl(k, v) {
    var d = dilAl(), ic = {}, kaynaklar = [k.icerik && k.icerik.tr, k.icerik && k.icerik[d], v && v.icerik && v.icerik.tr, v && v.icerik && v.icerik[d]];
    kaynaklar.forEach(function (x) { if (x) for (var a in x) ic[a] = x[a]; });
    if (d === "en" && !(k.icerik && k.icerik.en)) return null;   // ingilizce metni olmayan kampanya ingilizce cihazda gosterilmez
    return ic;
  }

  /* oyun:<kod> icin varsayilan: MRM katalogundaki magaza linki (utm kaynagi bu oyun, kreatif "popup") */
  function magazaAc(kod) {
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

  function kartGoster(k, zorla) {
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
    var hayir = ekle("button", "display:block;width:100%;background:transparent;border:2px solid rgba(255,255,255,.3);color:#fff;border-radius:12px;padding:10px;margin-top:8px;font:inherit", ic.hayir || (dilAl() === "tr" ? "Kapat" : "Close"));
    kok.appendChild(kart); document.body.appendChild(kok);
    function kapat() { if (kok.parentNode) kok.parentNode.removeChild(kok); mesgul = false; }
    evet.onclick = function () { kapat(); A.olay("popup_tik", {k: k.kimlik, v: vAd, eylem: k.eylem}); eylemYap(k.eylem); };
    hayir.onclick = function () { kapat(); A.olay("popup_kapat", {k: k.kimlik, v: vAd}); };
    if (!zorla) {
      var gs = sayac.gosterim[k.kimlik] || {n: 0, son: 0}; gs.n++; gs.son = Date.now(); sayac.gosterim[k.kimlik] = gs;
      sayac.popupGun.push(Date.now()); sayac.popupGun = sayac.popupGun.slice(-20); oturumPopup++;
      jYaz(anahtar("sayac"), sayac);
    }
    A.olay("popup_gor", {k: k.kimlik, v: vAd});
    return true;
  }

  /* --- push izni --- */
  function pushIzinDene(tetik) {
    if (!C || C.kapali.pushIzin || !A.pushIzinIste || sayac.izinSoruldu || sayac.pushIzin) return false;
    if (tetik !== C.push.izinAni) return false;
    sayac.izinAnSay = (sayac.izinAnSay || 0) + 1; jYaz(anahtar("sayac"), sayac);
    if (sayac.izinAnSay < C.push.izinEsik) return false;
    sayac.izinSoruldu = Date.now(); jYaz(anahtar("sayac"), sayac);
    mesgul = true;
    setTimeout(function () {
      A.olay("push_izin_soruldu", {tetik: tetik});
      var p; try { p = A.pushIzinIste(); } catch (e) { p = null; }
      Promise.resolve(p).then(function (s) { if (s === true || s === "granted") { sayac.pushIzin = true; jYaz(anahtar("sayac"), sayac); } })
        .catch(function () {}).then(function () { mesgul = false; });
    }, Math.max(0, C.push.izinGecikmeMs || 0));
    return true;
  }

  var U = {
    kur: function (ayar) {
      for (var k in ayar) A[k] = ayar[k];
      sayac = sayacOku(); jYaz(anahtar("sayac"), sayac);
      var onb = jOku(anahtar("onbellek"), null);
      uygula(onb ? onb.v : null, onb ? "onbellek" : "varsayilan");
      return cek(false).then(function (v) { if (v) uygula(v, kaynak); A.olay("uzak_yuklendi", {surum: C.surum, kaynak: kaynak}); return U; });
    },
    yenile: function () { return cek(true).then(function (v) { if (v) uygula(v, kaynak); return C; }); },
    al: function (ad, vars) { return (C && C.param && C.param[ad] !== undefined) ? C.param[ad] : vars; },
    ayar: function () { return C; },
    kapaliMi: function (modul) { return !!(C && C.kapali[modul]); },
    an: function (tetik, ek) {
      ek = ek || {};
      if (/^(oyun_sonu|bolum_bitti|tur_bitti)$/.test(tetik)) { oturumOyun++; sayac.toplamOyun++; jYaz(anahtar("sayac"), sayac); }
      if (ek.sessiz) return "";   // yalniz say (or. hemen once tanitim filmi gosterildi)
      if (mesgul || !C) return "mesgul";
      if (pushIzinDene(tetik)) return "push_izin";
      if (ek.olumlu && !C.kapali.puan && w.Puanlama && w.Puanlama.olumluAn() === true) return "puan";
      var k = popupSec(tetik);
      if (k && kartGoster(k, false)) return "popup:" + k.kimlik;
      return "";
    },
    /* push ayari (izinAni, izinEsik, izinGecikmeMs): kendi izin karti olan oyunlar icin */
    pushAyar: function (ad, vars) { var v = C && C.push ? C.push[ad] : undefined; return v === undefined || v === null ? vars : v; },
    /* tanitim filmi kurallari (MRM v3 okur): kisiBasiEnFazla */
    reklamAyar: function (ad, vars) { var v = C && C.reklam ? C.reklam[ad] : undefined; return v === undefined || v === null ? vars : v; },
    pushIzniVar: function (var_) { sayac.pushIzin = !!var_; jYaz(anahtar("sayac"), sayac); },
    riza: function (evet) {
      jYaz(anahtar("riza"), !!evet);
      return fetch(URL_, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({oyun: A.oyun, did: did(), riza: !!evet})})
        .then(function (r) { return r.ok; }).catch(function () { return false; });
    },
    rizaVar: function () { return jOku(anahtar("riza"), false) === true; },
    /* test paneli */
    test: function () {
      return {kaynak: kaynak, surum: C && C.surum, kapali: C && C.kapali, toplamOyun: sayac.toplamOyun, gunSayisi: sayac.gunler.length,
        izinSoruldu: !!sayac.izinSoruldu, push: C && C.push, popupBugun: sayac.popupGun.filter(function (t) { return bugun(t) === bugun(); }).length,
        kampanyalar: C ? C.kampanyalar.map(function (k) { return k.kimlik + " (" + k.tetik + ")"; }) : []};
    },
    zorla: function (kimlik) { var k = popupSec(null, kimlik); return k ? kartGoster(k, true) : false; },
    sifirla: function () { kayit(anahtar("sayac"), ""); kayit(anahtar("onbellek"), ""); sayac = sayacOku(); oturumPopup = 0; oturumOyun = 0; }
  };
  w.UzakAyar = U;
})(window);
