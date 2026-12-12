/* Mendebur ust ikon cubugu + standart Ayarlar paneli (web + Capacitor) - tum oyunlarda AYNI dosya, degistirmeden kopyala.
 * Kaynak: C:\Dev\_ortak\ui\mendebur-ustbar.js (+ mendebur-ustbar.css)   Talimat: C:\Dev\_ortak\ui\README.md   (ilk surum, 11 Ara 2026)
 * Temel: Duzenek (www/index.html muzikBtn/disliBtn/kupaBtn/profilBtn) ve Kuzu (oyun.js ustIkonlar). STANDART zorunlu madde 5 + 6.
 *
 *   MendeburUstBar.kur({
 *     oyun: "muhtar", surum: "1.0.0", site: "https://mendeburstudios.com/muhtar", cocuk: false,
 *     dil: function () { return "tr"; },                       // "tr" | "en"
 *     muzik: {acik: function () {...}, degistir: function () {...}},   // oyunlarda zorunlu; ses:false (uygulama, orn. Ne Lazim?) ses ikonunu kaldirir
 *     efekt: {acik: fn, degistir: fn},                         // istege bagli
 *     diller: [["tr","Türkçe"],["en","English"]], dilSec: function (kod) {...},   // istege bagli
 *     bildirim: {durum: function () { return Promise<"granted"|"denied"|"prompt"|null> }, iste: fn, ayaraGit: fn},  // yalniz yerelde
 *     haber: {acik: fn, degistir: fn},                         // "Yeni oyun ve özellik haberleri" (UzakAyar.riza)
 *     puanVer: fn, profil: fn, liderlik: fn,                    // liderlik verilmezse kupa cikmaz
 *     verileriSil: fn,                                          // verilmezse silme sayfasi acilir (sunucu tarafli silme talebi)
 *     duraklat: fn, devam: fn, olay: function (a, p) { MendeburOlcum.olay(a, p); }
 *   });
 *   MendeburUstBar.mod("menu" | "oyun");   // oyunda: yalniz ses + disli (profil/kupa gizlenir)
 *   MendeburUstBar.ayarlariAc(); MendeburUstBar.guncelle();   // muzik durumu disaridan degisince
 *
 * Ayarlar asla menu maddesi degildir: tek giris disli ikonudur (oyunun kendi "Ayarlar" dugmesi kaldirilir).
 * Dokumanlar oyunun sitesinde durur: <site>/gizlilik.html?gomulu=1 vb. (sablon C:\Dev\_ortak\dokumanlar). Uygulama icinde cerceve (iframe) ile acilir.
 */
(function (w, doc) {
  "use strict";
  var A = null, kok = null, panel = null, mod = "menu";
  var ES = "info@mendeburgames.com";
  var M = {
    tr: {ses: "Müzik", ayarlar: "Ayarlar", profil: "Profil", liderlik: "Liderlik", dil: "Dil", muzik: "Müzik", efekt: "Ses efektleri",
      bildirim: "Bildirimler", haber: "Yeni oyun ve özellik haberleri", diger: "Diğer oyunlarımız", puan: "Puan ver", ulas: "Bize ulaşın",
      gizlilik: "Gizlilik politikası", kosullar: "Kullanım koşulları", sil: "Verilerimi sil", hakkinda: "Hakkında", veliler: "Veliler için",
      surum: "Sürüm", kapat: "Kapat", acik: "Açık", kapali: "Kapalı", bildirimAyar: "Bildirimler kapalı. Telefonun ayarlarından açabilirsin.", geri: "Geri"},
    en: {ses: "Music", ayarlar: "Settings", profil: "Profile", liderlik: "Leaderboard", dil: "Language", muzik: "Music", efekt: "Sound effects",
      bildirim: "Notifications", haber: "News about new games and features", diger: "More of our games", puan: "Rate us", ulas: "Contact us",
      gizlilik: "Privacy policy", kosullar: "Terms of use", sil: "Delete my data", hakkinda: "About", veliler: "For parents",
      surum: "Version", kapat: "Close", acik: "On", kapali: "Off", bildirimAyar: "Notifications are off. You can turn them on in your phone settings.", geri: "Back"}
  };
  function d() { var l = "tr"; try { l = (A.dil && A.dil()) || "tr"; } catch (e) {} return M[l] ? l : "en"; }
  function T(k) { return M[d()][k] || k; }
  function olay(a, p) { try { A.olay && A.olay(a, p || {}); } catch (e) {} }
  function yerli() { return !!(w.Capacitor && w.Capacitor.isNativePlatform && w.Capacitor.isNativePlatform()); }
  function el(h) { var t = doc.createElement("div"); t.innerHTML = h; return t.firstElementChild; }
  function guvenli(f) { try { return f && f(); } catch (e) { return null; } }

  var IK = {
    muzikAc: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    muzikKapa: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3z" fill="currentColor"/><path d="M16 9.5l5 5m0-5l-5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    disli: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M19.4 13a7.7 7.7 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.5 7.5 0 0 0-1.7-1L15 3.5h-4l-.4 2.5a7.5 7.5 0 0 0-1.7 1l-2.4-1-2 3.4L6.6 11a7.7 7.7 0 0 0 0 2l-2 1.6 2 3.4 2.4-1c.5.4 1.1.7 1.7 1l.4 2.5h4l.4-2.5c.6-.3 1.2-.6 1.7-1l2.4 1 2-3.4-2-1.6zM13 15.5A3.5 3.5 0 1 1 13 8.5a3.5 3.5 0 0 1 0 7z" transform="translate(-1 0)"/></svg>',
    kupa: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 3h10v2h3v3a4 4 0 0 1-4 4h-.3A5 5 0 0 1 13 14.9V17h3v3H8v-3h3v-2.1A5 5 0 0 1 8.3 12H8a4 4 0 0 1-4-4V5h3V3zm-1 4v1a2 2 0 0 0 1.2 1.8A5 5 0 0 1 7 8V7H6zm11 0v1c0 .6-.1 1.2-.2 1.8A2 2 0 0 0 18 8V7h-1z"/></svg>',
    profil: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M4 20a8 8 0 0 1 16 0z" fill="currentColor"/></svg>'
  };

  function dugme(ad, etiket, fn) {
    var b = el('<button class="mub-ik mub-' + ad + '" type="button"></button>');
    b.setAttribute("aria-label", etiket);
    b.addEventListener("click", function (e) { e.stopPropagation(); olay("ustbar", {ikon: ad}); fn(); });
    return b;
  }

  function ciz() {
    if (!kok) { kok = el('<div class="mub-bar" role="toolbar"></div>'); doc.body.appendChild(kok); }
    kok.innerHTML = "";
    if (A.muzik) kok.appendChild(dugme("ses", T("ses"), function () { guvenli(A.muzik.degistir); guncelle(); olay("ayar", {ad: "muzik", deger: guvenli(A.muzik.acik) ? 1 : 0}); }));
    kok.appendChild(dugme("disli", T("ayarlar"), function () { M2.ayarlariAc(); }));
    if (mod !== "oyun") {
      if (A.liderlik) kok.appendChild(dugme("kupa", T("liderlik"), function () { guvenli(A.liderlik); }));
      if (A.profil) kok.appendChild(dugme("profil", T("profil"), function () { guvenli(A.profil); }));
    }
    guncelle();
  }
  function guncelle() {
    if (!kok) return;
    var s = kok.querySelector(".mub-ses"); if (!s) return;
    if (!A.muzik) return;
    var acik = !!guvenli(A.muzik.acik);
    s.innerHTML = acik ? IK.muzikAc : IK.muzikKapa; s.classList.toggle("mub-kapali", !acik);
    var g = kok.querySelector(".mub-disli"); if (g) g.innerHTML = IK.disli;
    var k = kok.querySelector(".mub-kupa"); if (k) k.innerHTML = IK.kupa;
    var p = kok.querySelector(".mub-profil"); if (p && !p.firstChild) p.innerHTML = IK.profil;
  }

  function belgeAc(ad) {
    var url = (A.site || "").replace(/\/$/, "") + "/" + ad + ".html?gomulu=1&dil=" + d() + "&oyun=" + encodeURIComponent(A.oyun || "");
    olay("belge", {ad: ad});
    var c = el('<div class="mub-belge"><div class="mub-belge-ust"><button type="button" class="mub-geri">‹ ' + T("geri") +
      '</button></div><iframe title="' + ad + '"></iframe></div>');
    c.querySelector("iframe").src = url;
    c.querySelector(".mub-geri").addEventListener("click", function () { c.remove(); });
    panel.appendChild(c);
  }

  function satirAnahtar(etiket, acikFn, degistir, olayAd) {
    var r = el('<div class="mub-satir"><span></span><button type="button" class="mub-anahtar"></button></div>');
    r.firstChild.textContent = etiket;
    var b = r.querySelector("button");
    function yaz() { var a = !!guvenli(acikFn); b.textContent = a ? T("acik") : T("kapali"); b.classList.toggle("mub-on", a); }
    b.addEventListener("click", function () { guvenli(degistir); yaz(); guncelle(); olay("ayar", {ad: olayAd, deger: guvenli(acikFn) ? 1 : 0}); });
    yaz(); return r;
  }
  function satirLink(ikon, etiket, fn) {
    var r = el('<button type="button" class="mub-link"><i></i><span></span><b>›</b></button>');
    r.querySelector("i").textContent = ikon; r.querySelector("span").textContent = etiket;
    r.addEventListener("click", fn); return r;
  }

  var M2 = {
    kur: function (o) { A = o || {}; if (A.ses === false) A.muzik = null; else if (!A.muzik) A.muzik = {acik: function () { return true; }, degistir: function () {}}; ciz(); return M2; },
    mod: function (m) { mod = m === "oyun" ? "oyun" : "menu"; if (A) ciz(); },
    guncelle: guncelle,
    ayarlariAc: function () {
      if (!A || panel) return;
      guvenli(A.duraklat); olay("ekran", {ad: "ayarlar"});
      panel = el('<div class="mub-perde"><div class="mub-kart"><div class="mub-baslik"></div><div class="mub-icerik"></div></div></div>');
      panel.querySelector(".mub-baslik").textContent = T("ayarlar");
      var ic = panel.querySelector(".mub-icerik");
      if (A.diller && A.dilSec) {
        var r = el('<div class="mub-satir"><span></span><span class="mub-diller"></span></div>'); r.firstChild.textContent = T("dil");
        A.diller.forEach(function (x) { var b = el('<button type="button"></button>'); b.textContent = x[1]; if (x[0] === d()) b.className = "mub-on";
          b.addEventListener("click", function () { guvenli(function () { A.dilSec(x[0]); }); olay("ayar", {ad: "dil", deger: x[0]}); M2.kapat(); M2.ayarlariAc(); ciz(); });
          r.lastChild.appendChild(b); });
        ic.appendChild(r);
      }
      if (A.muzik) ic.appendChild(satirAnahtar(T("muzik"), A.muzik.acik, A.muzik.degistir, "muzik"));
      if (A.efekt) ic.appendChild(satirAnahtar(T("efekt"), A.efekt.acik, A.efekt.degistir, "efekt"));
      if (A.bildirim && yerli()) {
        var rb = el('<div class="mub-satir"><span></span><button type="button" class="mub-anahtar">…</button></div>'); rb.firstChild.textContent = T("bildirim");
        var bb = rb.querySelector("button");
        var yazB = function () { Promise.resolve(guvenli(A.bildirim.durum)).then(function (s) { bb.dataset.durum = s || ""; bb.textContent = s === "granted" ? T("acik") : T("kapali"); bb.classList.toggle("mub-on", s === "granted"); }); };
        bb.addEventListener("click", function () {
          var s = bb.dataset.durum; olay("tik", {ad: "bildirim_ayar"});
          if (s === "prompt" || s === "prompt-with-rationale") Promise.resolve(guvenli(A.bildirim.iste)).then(yazB);
          else { guvenli(A.bildirim.ayaraGit); }   /* reddedilmis ya da acik: telefonun bildirim ayarina */
        });
        yazB(); ic.appendChild(rb);
      }
      if (A.haber && !A.cocuk) ic.appendChild(satirAnahtar(T("haber"), A.haber.acik, A.haber.degistir, "haber"));
      var liste = el('<div class="mub-liste"></div>');
      if (w.MRM && w.MRM.liste) liste.appendChild(satirLink("🎮", T("diger"), function () { olay("tik", {ad: "diger_oyunlar"}); w.MRM.liste(); }));
      if (A.puanVer && yerli()) liste.appendChild(satirLink("⭐", T("puan"), function () { olay("tik", {ad: "puan_ver"}); guvenli(A.puanVer); }));
      liste.appendChild(satirLink("✉️", T("ulas"), function () { belgeAc("destek"); }));
      if (A.cocuk) liste.appendChild(satirLink("👪", T("veliler"), function () { belgeAc("veliler"); }));
      liste.appendChild(satirLink("🔒", T("gizlilik"), function () { belgeAc("gizlilik"); }));
      liste.appendChild(satirLink("📋", T("kosullar"), function () { belgeAc("kosullar"); }));
      liste.appendChild(satirLink("🗑️", T("sil"), function () { if (A.verileriSil) guvenli(A.verileriSil); else belgeAc("veri-silme"); }));
      liste.appendChild(satirLink("ℹ️", T("hakkinda"), function () { belgeAc("hakkinda"); }));
      ic.appendChild(liste);
      var alt = el('<div class="mub-surum"></div>'); alt.textContent = T("surum") + " " + (A.surum || "") + " · Mendebur Studios · " + ES; ic.appendChild(alt);
      var k = el('<button type="button" class="mub-kapat"></button>'); k.textContent = T("kapat"); k.addEventListener("click", M2.kapat); ic.appendChild(k);
      panel.addEventListener("click", function (e) { if (e.target === panel) M2.kapat(); });
      doc.body.appendChild(panel);
    },
    kapat: function () { if (!panel) return; panel.remove(); panel = null; guvenli(A.devam); }
  };
  w.MendeburUstBar = M2;
})(window, document);
