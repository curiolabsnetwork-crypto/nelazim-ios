import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, getDoc, setDoc, updateDoc, onSnapshot, FieldPath, deleteField, increment, serverTimestamp, runTransaction
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const app = initializeApp({
  apiKey: "AIzaSyAEPb8LAUsv1K4Ofdt-1luG-QnF4QJoDtQ",
  authDomain: "market-listesi-md.firebaseapp.com",
  projectId: "market-listesi-md",
  storageBucket: "market-listesi-md.firebasestorage.app",
  messagingSenderId: "406890128771",
  appId: "1:406890128771:web:53688e012a05f131cf42b6"
});
let db;
try {
  db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
} catch (e) {
  db = initializeFirestore(app, {});
}

const $ = (id) => document.getElementById(id);
// Uygulama içinde sayfa adresi de "localhost"tur (Android https://localhost, iOS NeLazim://localhost): adres kontrollerinde önce buna bak.
const YERLI = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const SITE = "https://market-listesi-md.web.app/";
const tr = (s) => s.toLocaleLowerCase("tr").trim();
const sade = (s) => tr(s).replace(/[çğıöşüâîû]/g, (c) => ({ "ç": "c", "ğ": "g", "ı": "i", "ö": "o", "ş": "s", "ü": "u", "â": "a", "î": "i", "û": "u" })[c]);
const rastgele = (n) => {
  const a = "abcdefghijkmnpqrstuvwxyz23456789";
  const b = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(b, (x) => a[x % a.length]).join("");
};

// --- Hangi liste? Davet linki (?l=...) varsa ona katıl, yoksa kendi listeni kullan ---
const url = new URL(location.href);
// Mendebur ortak ölçüm (C:\\Dev\\_ortak\\olcum, kod nelazim). Ürün adı ve liste kimliği GİTMEZ; yalnız sayılar.
const OLC = { ol: window.MendeburOlcum || null, yeniListe: false };
function olc(f) { try { if (OLC.ol) f(OLC.ol); } catch (e) { /* ölçüm uygulamayı bozmaz */ } }
// Ortak ölçümde "bölüm" = bir alışveriş turu: ilk ürün eklenince başlar, hepsi alınınca (kazandi) ya da liste silinince (cikti) biter.
function turBasla() {
  olc((o) => {
    if (localStorage.getItem("nl_tur_t")) return;
    const no = (+localStorage.getItem("nl_tur_no") || 0) + 1;
    localStorage.setItem("nl_tur_no", no); localStorage.setItem("nl_tur_t", Date.now());
    o.bolumBasla(no);
  });
}
function turBitti(sonuc) {
  olc((o) => {
    const t = +localStorage.getItem("nl_tur_t"); if (!t) return;
    localStorage.removeItem("nl_tur_t");
    o.bolumBitti(+localStorage.getItem("nl_tur_no") || 1, sonuc, (Date.now() - t) / 1000);
  });
}
let listeId = url.searchParams.get("l");
let yeniKatildi = false, eskiListe = null;
// Bu telefonda açılmış listeler: davetle başka listeye geçince eskisi kaybolmasın (Ayarlar > Listelerim)
function listelerim() { try { const l = JSON.parse(localStorage.getItem("listelerim") || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
function listeHatirla(id) { if (id && !listelerim().includes(id)) localStorage.setItem("listelerim", JSON.stringify([...listelerim(), id].slice(-12))); }
function listeUnut(id) { localStorage.setItem("listelerim", JSON.stringify(listelerim().filter((x) => x !== id))); }
if (listeId && /^[a-z0-9]{16,40}$/.test(listeId)) {
  const onceki = localStorage.getItem("listeId");
  if (onceki !== listeId) {
    const tanidik = listelerim().includes(listeId); // zaten bu telefonda olan bir listeye dönüş
    yeniKatildi = !tanidik;
    if (onceki) { listeHatirla(onceki); if (!tanidik) eskiListe = onceki; }
  }
  localStorage.setItem("listeId", listeId);
  history.replaceState(null, "", location.pathname);
} else {
  listeId = localStorage.getItem("listeId");
  if (!listeId) { listeId = rastgele(20); localStorage.setItem("listeId", listeId); OLC.yeniListe = true; }
}
if (url.searchParams.has("text") || url.searchParams.has("title")) history.replaceState(null, "", location.pathname);
listeHatirla(listeId);
function listeyeGec(id) { localStorage.setItem("listeId", id); location.replace(location.pathname); }
const ref = doc(db, "listeler", listeId);
// iOS uygulamasında liste kimliğini paylaşım eklentisine ver (WhatsApp > Paylaş > Ne Lazım?)
try {
  const C = window.Capacitor;
  if (C && C.isNativePlatform && C.isNativePlatform() && C.nativePromise) C.nativePromise("ListeKoprusu", "listeKaydet", { id: listeId }).catch(() => {});
} catch (e) { /* web'de yok */ }
setDoc(ref, { guncel: serverTimestamp() }, { merge: true }).catch(hataGoster);

// --- Ürün bilgileri ---
const katBul = {};
KATEGORILER.forEach((k, i) => k.urunler.forEach((u, j) => { if (!katBul[tr(u)]) katBul[tr(u)] = { i, j, renk: k.renk }; }));
const DIGER = { i: 99, j: 0, renk: "#c9bfb2" };
const tumUrunler = [...new Set(KATEGORILER.flatMap((k) => k.urunler))];

// 26 Ara 2026'ya kadar uygulamadaki evler sayaca yazılmadan `ortak: true` işaretlendi; 2 = gerçekten sayıldı (true olanlar bir kez yeniden sayılır).
const ORTAK_SAYILDI = 2;
let veri = { items: {}, sayac: {}, son: {}, kayitli: {} };
let ilkYukleme = true;

onSnapshot(ref, (s) => {
  const d = s.data() || {};
  veri = { items: d.items || {}, sayac: d.sayac || {}, son: d.son || {}, ortak: d.ortak === ORTAK_SAYILDI, kayitli: d.kayitli || {} };
  if (!s.metadata.fromCache && !s.metadata.hasPendingWrites) ortakIlkSayim();
  ilkYukleme = false;
  $("durum").textContent = s.metadata.fromCache ? "Çevrimdışı: değişiklikler bağlanınca gönderilecek" : "";
  ciz();
  if ($("panel").classList.contains("acik")) panelCiz();
}, hataGoster);

function hataGoster(e) {
  console.error(e);
  $("durum").textContent = "Bağlantı sorunu: " + (e && e.code ? e.code : "bilinmiyor");
}

// --- Liste ekranı ---
function sirala(a, b) {
  const ka = katBul[tr(a.ad)] || DIGER, kb = katBul[tr(b.ad)] || DIGER;
  return ka.i - kb.i || a.ad.localeCompare(b.ad, "tr");
}
function ciz() {
  const hepsi = Object.entries(veri.items).map(([id, v]) => ({ id, ...v }));
  const lazim = hepsi.filter((x) => !x.alindi).sort(sirala);
  const sepet = hepsi.filter((x) => x.alindi).sort((a, b) => (b.at || 0) - (a.at || 0));
  $("lazim").replaceChildren(...lazim.map(satir));
  $("sepet").replaceChildren(...sepet.map(satir));
  $("bos").hidden = ilkYukleme || lazim.length > 0 || sepet.length > 0;
  document.body.classList.toggle("bosListe", !$("bos").hidden);
  ipucuCiz(lazim.length);
  $("yardimBtn").hidden = !$("bos").hidden || ilkYukleme;
  $("lazimBas").hidden = lazim.length === 0;
  $("sepetBas").hidden = sepet.length === 0;
  $("temizleBtn").hidden = sepet.length === 0;
  $("hepsiniSilBtn").hidden = lazim.length + sepet.length === 0;
  $("kaydetBtn").hidden = lazim.length === 0;
  $("davetYazi").textContent = lazim.length ? "Gönder" : "Davet et";
  $("altYazi").textContent = ilkYukleme ? "Yükleniyor…"
    : lazim.length ? `${lazim.length} ürün lazım` + (sepet.length ? ` · ${sepet.length} sepette` : "")
    : sepet.length ? "Hepsi alındı 🎉" : "Listen boş";
}
function satir(x) {
  const k = katBul[tr(x.ad)] || DIGER;
  const el = document.createElement("div");
  el.className = "urun" + (x.alindi ? " alindi" : "");
  el.innerHTML = `<div class="tik"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
    <div class="ad"><span></span></div><span class="nokta" style="background:${k.renk}"></span><button class="sil" aria-label="Sil">×</button>`;
  el.querySelector(".ad span").textContent = x.ad;
  // Basılı tut: ürünün adını/detayını düzelt (ör. "Deterjan" → "Çamaşır deterjanı Persil")
  let basZaman, uzunBasti = false;
  el.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".sil")) return;
    uzunBasti = false;
    basZaman = setTimeout(() => { uzunBasti = true; duzenle(x); }, 550);
  });
  ["pointerup", "pointerleave", "pointercancel"].forEach((t) => el.addEventListener(t, () => clearTimeout(basZaman)));
  el.addEventListener("contextmenu", (e) => e.preventDefault());
  el.addEventListener("click", (e) => {
    if (e.target.closest(".sil") || uzunBasti) return;
    el.classList.toggle("alindi");
    if (navigator.vibrate) navigator.vibrate(12);
    const yeni = !x.alindi;
    olc((o) => {
      if (!yeni) return;
      const hepsi = Object.entries(veri.items || {});
      const kalan = hepsi.filter(([id, v]) => !v.alindi && id !== x.id).length; // x kopyadır, kimlikle karşılaştır
      o.olay("urun_alindi", { kalan });
      if (!kalan && hepsi.length) { o.olay("liste_tamamlandi", { urun: hepsi.length }); turBitti("kazandi"); if (basariAni() !== "push_izin") puanAni(); }
    });
    setTimeout(() => updateDoc(ref, new FieldPath("items", x.id, "alindi"), yeni, new FieldPath("items", x.id, "at"), Date.now()).catch(hataGoster), 260);
  });
  el.querySelector(".sil").addEventListener("click", () => {
    updateDoc(ref, new FieldPath("items", x.id), deleteField()).catch(hataGoster);
    bildir(`“${x.ad}” silindi`, () => updateDoc(ref, new FieldPath("items", x.id), { ad: x.ad, alindi: !!x.alindi, t: x.t || Date.now(), at: x.at || 0 }));
  });
  return el;
}
function topluKaldir(hepsi) {
  const sepet = Object.entries(veri.items).filter(([, v]) => hepsi || v.alindi);
  const args = sepet.flatMap(([id]) => [new FieldPath("items", id), deleteField()]);
  if (!args.length) return;
  if (hepsi) turBitti("cikti");
  updateDoc(ref, ...args).catch(hataGoster);
  bildir(`${sepet.length} ürün kaldırıldı`, () => {
    const geri = sepet.flatMap(([id, v]) => [new FieldPath("items", id), v]);
    updateDoc(ref, ...geri);
  });
}
$("temizleBtn").addEventListener("click", () => topluKaldir(false));
$("hepsiniSilBtn").addEventListener("click", () => topluKaldir(true));

// --- Hazır listeler (ör. "Tiramisu"): şu an lazım olanları bir adla sakla, Ekle panelinden tek dokunuşla geri getir ---
// Liste belgesinde ortak (evdeki herkes görür): kayitli.{id} = { ad, urunler: [...], t }
function lazimAdlar() {
  return Object.values(veri.items).filter((v) => !v.alindi).sort((a, b) => (a.t || 0) - (b.t || 0)).map((v) => v.ad);
}
function kayitliSirali() {
  return Object.entries(veri.kayitli || {}).filter(([, k]) => k && k.ad && Array.isArray(k.urunler))
    .sort((a, b) => (b[1].k || b[1].t || 0) - (a[1].k || a[1].t || 0));
}
function kayitAdiSor(baslik, onceki) {
  const ad = prompt(baslik, onceki || "");
  if (ad == null) return null;
  const temiz = ad.trim().replace(/\s+/g, " ").slice(0, 40);
  return temiz ? buyukHarf(temiz) : null;
}
function kaydetAkisi() {
  const urunler = lazimAdlar();
  if (!urunler.length) return;
  const ad = kayitAdiSor(`Hazır liste olarak kaydet: bu ${urunler.length} ürüne bir ad ver (ör. Tiramisu, Kahvaltı)`);
  if (!ad) return;
  const ayni = kayitliSirali().find(([, k]) => tr(k.ad) === tr(ad));
  if (ayni && !confirm(`“${ayni[1].ad}” hazır listesi zaten var. Şu anki listeyle değiştirilsin mi?`)) return;
  const id = ayni ? ayni[0] : rastgele(8);
  updateDoc(ref, new FieldPath("kayitli", id), { ad, urunler, t: Date.now() }).catch(hataGoster);
  bildir(`“${ad}” hazır listelere eklendi`);
  olc((o) => o.olay("liste_kaydedildi", { adet: urunler.length }));
  setTimeout(hazirCiz, 80);
}
$("kaydetBtn").addEventListener("click", kaydetAkisi);

// Üstteki "Hazır listeler" menüsü
function hazirCiz() {
  const kutu = $("hazirListe"); kutu.innerHTML = "";
  const liste = kayitliSirali();
  $("hazirBos").hidden = liste.length > 0;
  liste.forEach(([id, k]) => {
    const r = document.createElement("div"); r.className = "hazirSatir";
    r.innerHTML = '<div class="ad"><span></span><small></small></div><button class="ekle">Ekle</button><button class="duz" aria-label="Düzenle">⋯</button>';
    r.querySelector(".ad span").textContent = k.ad;
    r.querySelector("small").textContent = `${k.urunler.length} ürün · ${k.urunler.join(", ")}`;
    r.querySelector(".ekle").onclick = () => { kayitliEkle(id, k); $("hazirPanel").hidden = true; };
    r.querySelector(".duz").onclick = () => { $("hazirPanel").hidden = true; kayitliMenu(id, k); };
    kutu.append(r);
  });
  const n = lazimAdlar().length;
  $("hazirKaydet").hidden = n === 0;
  $("hazirKaydet").textContent = `Listeyi hazır liste olarak kaydet (${n} ürün)`;
}
$("hazirBtn").addEventListener("click", () => { hazirCiz(); $("hazirPanel").hidden = false; olc((o) => o.olay("ekran", { ad: "hazir_listeler" })); });
$("hazirKapat").addEventListener("click", () => { $("hazirPanel").hidden = true; });
$("hazirKaydet").addEventListener("click", () => { $("hazirPanel").hidden = true; kaydetAkisi(); });
$("hazirPanel").addEventListener("click", (e) => { if (e.target.id === "hazirPanel") $("hazirPanel").hidden = true; });
$("kayitMenu").addEventListener("click", (e) => { if (e.target.id === "kayitMenu") $("kayitMenu").hidden = true; });
function cokluGeriAl(geri) {
  const args = geri.flatMap(([iid, tur]) => tur === "sil" ? [new FieldPath("items", iid), deleteField()] : [new FieldPath("items", iid, "alindi"), true]);
  if (args.length) updateDoc(ref, ...args).catch(hataGoster);
}
function kayitliEkle(id, k) {
  const geri = [];
  const n = ekleCoklu(k.urunler, geri);
  updateDoc(ref, new FieldPath("kayitli", id, "k"), Date.now()).catch(() => {});
  if (!n) { bildir(`“${k.ad}” ürünleri zaten listede`); return; }
  bildir(`${k.ad}: ${n} ürün eklendi`, () => cokluGeriAl(geri));
  olc((o) => o.olay("kayitli_liste_eklendi", { adet: n }));
}
function kayitliMenu(id, k) {
  const sec = $("kayitMenu");
  $("kayitMenuBas").textContent = `${k.ad} · ${k.urunler.length} ürün`;
  $("kayitMenuIcerik").textContent = k.urunler.join(", ");
  const lazim = lazimAdlar();
  $("kayitGuncelle").hidden = !lazim.length;
  $("kayitGuncelle").textContent = `Şu anki listeyle güncelle (${lazim.length} ürün)`;
  sec.hidden = false;
  const kapat = () => { sec.hidden = true; };
  $("kayitGuncelle").onclick = () => { updateDoc(ref, new FieldPath("kayitli", id, "urunler"), lazimAdlar()).catch(hataGoster); kapat(); bildir(`“${k.ad}” güncellendi`); setTimeout(panelCiz, 60); };
  $("kayitAd").onclick = () => { const ad = kayitAdiSor("Yeni ad:", k.ad); kapat(); if (ad) { updateDoc(ref, new FieldPath("kayitli", id, "ad"), ad).catch(hataGoster); setTimeout(panelCiz, 60); } };
  $("kayitSil").onclick = () => {
    kapat();
    updateDoc(ref, new FieldPath("kayitli", id), deleteField()).catch(hataGoster);
    bildir(`“${k.ad}” silindi`, () => updateDoc(ref, new FieldPath("kayitli", id), k));
    setTimeout(panelCiz, 60);
  };
  $("kayitVazgec").onclick = kapat;
}
function kayitliCip(id, k) {
  const b = document.createElement("button");
  b.className = "cip kayit";
  b.innerHTML = `<svg class="ik" viewBox="0 0 24 24"><path d="M6.5 3.5h11v17l-5.5-4-5.5 4z"/></svg><span></span><small></small>`;
  b.children[1].textContent = k.ad;
  b.children[2].textContent = k.urunler.length;
  let zaman, uzun = false;
  const bitir = () => clearTimeout(zaman);
  b.addEventListener("pointerdown", () => { uzun = false; zaman = setTimeout(() => { uzun = true; if (navigator.vibrate) navigator.vibrate(15); kayitliMenu(id, k); }, 550); });
  b.addEventListener("pointerup", bitir); b.addEventListener("pointerleave", bitir); b.addEventListener("pointercancel", bitir);
  b.addEventListener("contextmenu", (e) => e.preventDefault());
  b.addEventListener("click", () => { if (uzun) return; kayitliEkle(id, k); setTimeout(panelCiz, 80); });
  return b;
}

function duzenle(x) {
  const yeni = prompt("Ürünü düzelt (cins, marka, miktar):", x.ad);
  if (yeni == null) return;
  let ad = yeni.trim().replace(/\s+/g, " ");
  if (!ad || ad === x.ad) return;
  ad = ad.charAt(0).toLocaleUpperCase("tr") + ad.slice(1);
  const k = tr(ad);
  updateDoc(ref, new FieldPath("items", x.id, "ad"), ad,
    new FieldPath("sayac", k), increment(1), new FieldPath("son", k), Date.now()).catch(hataGoster);
}

// --- Ekleme ---
function buyukHarf(ad) {
  ad = ad.trim().replace(/\s+/g, " ");
  return ad.charAt(0).toLocaleUpperCase("tr") + ad.slice(1);
}
// Birden çok ürünü tek seferde ekler (WhatsApp aktarımı)
function ekleCoklu(adlar, geri) {
  const args = [];
  const simdi = Date.now();
  const gorulen = new Set();
  const yeniler = [];
  let n = 0;
  adlar.forEach((ham) => {
    const ad = buyukHarf(ham);
    const k = tr(ad);
    if (!ad || gorulen.has(k)) return;
    gorulen.add(k);
    const v = listedeVar(ad);
    if (v && !v[1].alindi) return;
    if (v) { args.push(new FieldPath("items", v[0], "alindi"), false); if (geri) geri.push([v[0], "geri"]); }
    else { const yid = rastgele(10); args.push(new FieldPath("items", yid), { ad, alindi: false, t: simdi, at: 0 }); if (geri) geri.push([yid, "sil"]); }
    args.push(new FieldPath("sayac", k), increment(1), new FieldPath("son", k), simdi);
    yeniler.push(k);
    n++;
  });
  if (args.length) { ortakSay(yeniler); updateDoc(ref, ...args).catch(hataGoster); }
  if (n) { turBasla(); olc((o) => o.olay("urun_eklendi", { adet: n, kaynak: "coklu" })); }
  setTimeout(besUrunAni, 800);
  return n;
}
function listedeVar(ad) {
  return Object.entries(veri.items).find(([, v]) => tr(v.ad) === tr(ad));
}
function ekle(ad) {
  ad = ad.trim().replace(/\s+/g, " ");
  if (!ad) return;
  ad = ad.charAt(0).toLocaleUpperCase("tr") + ad.slice(1);
  const var_ = listedeVar(ad);
  if (var_) {
    const [id, v] = var_;
    if (v.alindi) updateDoc(ref, new FieldPath("items", id, "alindi"), false).catch(hataGoster);
    else updateDoc(ref, new FieldPath("items", id), deleteField()).catch(hataGoster); // seçiliyse dokununca çıkar
    return;
  }
  const id = rastgele(10);
  const anahtar = tr(ad);
  ortakSay([anahtar]);
  turBasla();
  olc((o) => o.olay("urun_eklendi", { adet: 1, kaynak: "tek" }));
  setTimeout(besUrunAni, 800);
  updateDoc(ref,
    new FieldPath("items", id), { ad, alindi: false, t: Date.now(), at: 0 },
    new FieldPath("sayac", anahtar), increment(1),
    new FieldPath("son", anahtar), Date.now()
  ).catch(hataGoster);
  // Arayüzü beklemeden güncelle (yerel önbellek de hemen tetikler)
}

// --- Ortak tercihler: evlerin ortak eklediği ürünlerden öğrenme ---
// Her liste (ev) bir ürüne en fazla bir oy verir; yalnız katalogdaki ürünler sayılır (serbest yazı, isim, liste kimliği gitmez).
// Yeterli ev birikmeden (ortakEsik) ve ürün evlerin yeterli kısmında görülmeden (ortakMinOran, ortakMinEv) devreye girmez.
// Eşikler uzak ayardan (panel → Ne Lazım?) App Store onayı beklemeden değişir.
const ortakRef = doc(db, "ortak", "urunler");
const katalogAnahtar = new Set(tumUrunler.map((u) => tr(u)));
const yerelGelistirme = !YERLI && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !/[?&]ortakyaz=1/.test(location.search);
let ortak = (() => { try { return JSON.parse(localStorage.getItem("ortakVeri") || "null"); } catch (e) { return null; } })();
function uzak(ad, vars) { try { return window.UzakAyar ? UzakAyar.al(ad, vars) : vars; } catch (e) { return vars; } }
function ortakAktif() { return !!(ortak && ortak.listeSayisi >= uzak("ortakEsik", 30)); }
function ortakOran(k) {
  if (!ortak || !ortak.say || !ortak.listeSayisi) return 0;
  const n = ortak.say[k] || 0;
  const oran = n / ortak.listeSayisi;
  return n >= uzak("ortakMinEv", 5) && oran >= uzak("ortakMinOran", 0.1) ? oran : 0;
}
function ortakEnCok(adet) {
  return Object.keys(ortak.say || {}).filter((k) => katalogAnahtar.has(k) && ortakOran(k) > 0)
    .sort((a, b) => ortak.say[b] - ortak.say[a]).slice(0, adet)
    .map((k) => tumUrunler.find((u) => tr(u) === k));
}
function ortakYaz(anahtarlar, yeniEv) {
  const say = {};
  anahtarlar.forEach((k) => { if (katalogAnahtar.has(k)) say[k] = increment(1); });
  if (!Object.keys(say).length && !yeniEv) return;
  if (yerelGelistirme) return; // testler gerçek sayıma karışmasın
  const v = { say };
  if (yeniEv) v.listeSayisi = increment(1);
  setDoc(ortakRef, v, { merge: true }).catch(() => {});
}
// Bu ev henüz sayılmadıysa geçmişindeki ürünlerle birlikte bir kez sayılır.
// Bayrak işlemle konur: aynı evden iki telefon birlikte açıksa yalnız biri sayar. Çevrimdışıysa sonraki bağlantıda denenir.
let evSayiliyor = false;
async function eviSay(anahtarlar) {
  if (evSayiliyor || yerelGelistirme) return;
  evSayiliyor = true;
  try {
    const ilk = await runTransaction(db, async (t) => {
      const s = await t.get(ref);
      if (!s.exists() || s.data().ortak === ORTAK_SAYILDI) return false;
      t.update(ref, "ortak", ORTAK_SAYILDI);
      return true;
    });
    veri.ortak = true;
    if (ilk) ortakYaz([...new Set([...Object.keys(veri.sayac), ...anahtarlar])], true);
  } catch (e) { /* çevrimdışı */ }
  evSayiliyor = false;
}
function ortakIlkSayim() {
  if (!veri.ortak && Object.keys(veri.sayac).length) eviSay([]);
}
// Eklenen ürün bu evde daha önce hiç eklenmemişse bir oy
function ortakSay(anahtarlar) {
  if (!veri.ortak) { eviSay(anahtarlar); return; }
  ortakYaz(anahtarlar.filter((k) => !(veri.sayac[k] > 0)), false);
}
// Ortak sayım günde bir okunur, cihazda saklanır
(async () => {
  try {
    if (ortak && Date.now() - (ortak.alindi || 0) < 864e5) return;
    const s = await getDoc(ortakRef);
    if (!s.exists()) return;
    const d = s.data();
    ortak = { listeSayisi: d.listeSayisi || 0, say: d.say || {}, alindi: Date.now() };
    localStorage.setItem("ortakVeri", JSON.stringify(ortak));
    ciz(); if ($("panel").classList.contains("acik")) panelCiz();
  } catch (e) { /* çevrimdışı: sabit sıra */ }
})();

// Kişiselleşme: ne kadar sık ve ne kadar yakın zamanda eklendiyse o kadar önde
function puan(ad) {
  const k = tr(ad);
  const n = veri.sayac[k] || 0;
  const gun = veri.son[k] ? (Date.now() - veri.son[k]) / 864e5 : 999;
  const tazelik = Math.pow(0.5, gun / 30); // 30 günde yarıya iner
  // Geçmişi az olan evde başlangıç sırası: yeterince ev biriktiyse ortak tercih, yoksa sabit liste
  const b = BASLANGIC.indexOf(ad);
  const statik = b >= 0 ? (BASLANGIC.length - b) / BASLANGIC.length * 0.9 : 0;
  const o = ortakAktif() ? ortakOran(k) : 0; // ortak favoriler sabit listenin önüne geçer, kalan yeri sabit liste doldurur
  const baslangic = ortakAktif() ? statik * 0.5 + (o > 0 ? 1 + o : 0) : statik;
  return n * (0.4 + 0.6 * tazelik) + baslangic;
}
function sikAlinanlar() {
  const adaylar = new Set([...(ortakAktif() ? ortakEnCok(30) : []), ...BASLANGIC]);
  Object.keys(veri.sayac).forEach((k) => {
    const gercek = tumUrunler.find((u) => tr(u) === k) || (k.charAt(0).toLocaleUpperCase("tr") + k.slice(1));
    adaylar.add(gercek);
  });
  return [...adaylar].sort((a, b) => puan(b) - puan(a)).slice(0, 30);
}

const acikKat = new Set();
let seciciAd = null;

// Bir genel ürünün cinsleri/markaları: hazır liste + evde daha önce yazılanlar
function varyantlar(ad) {
  const s = sade(ad);
  const kok = s.length > 4 ? s.slice(0, s.length - 1) : s;
  const re = new RegExp("(^| )" + kok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const ogrenilen = Object.keys(veri.sayac).filter((k) => sade(k) !== s && re.test(sade(k))).map(buyukHarf);
  const hazir = (VARYANT[ad] || []).filter((v) => tr(v) !== tr(ad));
  const hepsi = [...new Set([...ogrenilen, ...hazir].map(buyukHarf))];
  return hepsi.sort((a, b) => puan(b) - puan(a) || hazir.indexOf(a) - hazir.indexOf(b));
}
function varyantGoster(ad) {
  if (VARYANT[ad]) return true;
  const v = varyantlar(ad);
  return v.length > 0 && puan(v[0]) > puan(ad);
}
function seciciKutu() {
  const ad = seciciAd;
  const kutu = document.createElement("div");
  kutu.className = "secici";
  const bas = document.createElement("div");
  bas.className = "seciciBas";
  bas.innerHTML = `<b></b><button class="kapatX" aria-label="Kapat">×</button>`;
  bas.querySelector("b").textContent = `${ad}: hangisi?`;
  bas.querySelector("button").addEventListener("click", () => { seciciAd = null; panelCiz(); });
  const sec = (u) => { ekle(u); seciciAd = null; setTimeout(panelCiz, 50); };
  const cipler = varyantlar(ad).map((u) => {
    const c = document.createElement("button");
    c.className = "cip";
    const v = listedeVar(u);
    if (v && !v[1].alindi) c.classList.add("secili");
    c.textContent = u;
    c.addEventListener("click", () => sec(u));
    return c;
  });
  const sadece = document.createElement("button");
  sadece.className = "cip"; sadece.textContent = `Sadece “${ad}”`;
  sadece.addEventListener("click", () => sec(ad));
  const yaz = document.createElement("div");
  yaz.className = "yazSatir";
  yaz.innerHTML = `<input class="ara kucuk" placeholder="ya da yaz: ${ad} + marka/cins" enterkeyhint="done"><button class="tamam">Ekle</button>`;
  const inp = yaz.querySelector("input");
  inp.value = ad + " ";
  const gonder = () => { const v = inp.value.trim(); if (v) sec(v); };
  yaz.querySelector("button").addEventListener("click", gonder);
  inp.addEventListener("keydown", (e) => { if (e.key === "Enter") gonder(); });
  kutu.append(bas, cipKutu([...cipler, sadece]), yaz);
  return kutu;
}
function cip(ad, yeni) {
  const b = document.createElement("button");
  b.className = "cip" + (yeni ? " yeni" : "");
  const v = listedeVar(ad);
  if (!yeni && v && !v[1].alindi) b.classList.add("secili");
  b.textContent = yeni ? `+ “${ad}” ekle` : ad;
  b.addEventListener("click", () => {
    if (navigator.vibrate) navigator.vibrate(10);
    if (!yeni && !b.classList.contains("secili") && varyantGoster(ad)) {
      seciciAd = ad; panelCiz(); $("panelIc").scrollTop = 0; return;
    }
    ekle(ad);
    if (yeni) { $("ara").value = ""; }
    b.classList.toggle("secili");
    setTimeout(panelCiz, 50);
  });
  return b;
}
function bolumBas(t) { const d = document.createElement("div"); d.className = "bolum"; d.textContent = t; return d; }
function cipKutu(liste) { const d = document.createElement("div"); d.className = "cipler"; d.append(...liste); return d; }

function panelCiz() {
  const q = sade($("ara").value);
  const ic = $("panelIc");
  const parcalar = [];
  if (seciciAd) parcalar.push(seciciKutu());
  if (q) {
    const bulunan = tumUrunler.filter((u) => sade(u).includes(q))
      .sort((a, b) => (sade(b).startsWith(q) - sade(a).startsWith(q)) || (puan(b) - puan(a)))
      .slice(0, 40);
    const kendi = Object.keys(veri.sayac).filter((k) => sade(k).includes(q) && !tumUrunler.some((u) => tr(u) === k))
      .map((k) => k.charAt(0).toLocaleUpperCase("tr") + k.slice(1));
    const tam = [...bulunan, ...kendi].some((u) => sade(u) === q);
    const ciplar = [...kendi, ...bulunan].map((u) => cip(u));
    if (!tam) ciplar[ciplar.length ? "push" : "unshift"](cip($("ara").value.trim(), true));
    parcalar.push(bolumBas("Sonuçlar"), cipKutu(ciplar));
  } else {
    const kayitlar = kayitliSirali();
    if (kayitlar.length) {
      parcalar.push(bolumBas("Hazır listeler"), cipKutu(kayitlar.map(([id, k]) => kayitliCip(id, k))));
      const ip = document.createElement("div"); ip.className = "ipucu kucukIpucu"; ip.textContent = "Dokun: hepsini ekle · Basılı tut: düzenle"; parcalar.push(ip);
    } else {
      const ip = document.createElement("div"); ip.className = "ipucu kucukIpucu";
      ip.textContent = "Henüz hazır liste yok. Listeni doldurup altındaki “Hazır liste olarak kaydet”e dokun (ör. Tiramisu, Kahvaltı).";
      parcalar.push(bolumBas("Hazır listeler"), ip);
    }
    parcalar.push(bolumBas("Sık aldıkların"), cipKutu(sikAlinanlar().map((u) => cip(u))));
    parcalar.push(bolumBas("Tüm ürünler"));
    KATEGORILER.forEach((k) => {
      const b = document.createElement("button");
      b.className = "kat" + (acikKat.has(k.ad) ? " acik" : "");
      b.innerHTML = `<span class="nokta" style="background:${k.renk}"></span><span></span><span class="ok">›</span>`;
      b.children[1].textContent = k.ad;
      b.addEventListener("click", () => { acikKat.has(k.ad) ? acikKat.delete(k.ad) : acikKat.add(k.ad); panelCiz(); });
      parcalar.push(b);
      if (acikKat.has(k.ad)) {
        const d = cipKutu([...k.urunler].sort((a, b) => puan(b) - puan(a) || k.urunler.indexOf(a) - k.urunler.indexOf(b)).map((u) => cip(u)));
        d.classList.add("katIc");
        parcalar.push(d);
      }
    });
  }
  const kaydir = ic.scrollTop;
  ic.replaceChildren(...parcalar);
  ic.scrollTop = kaydir;
}

function panelAc() {
  $("panel").classList.add("acik"); $("perde").classList.add("acik");
  $("ara").value = ""; panelCiz(); $("panelIc").scrollTop = 0;
}
function panelKapat() {
  seciciAd = null;
  $("panel").classList.remove("acik"); $("perde").classList.remove("acik"); $("ara").blur();
}
$("ekleBtn").addEventListener("click", panelAc);
$("tamamBtn").addEventListener("click", panelKapat);
$("perde").addEventListener("click", panelKapat);
$("ara").addEventListener("input", () => { $("panelIc").scrollTop = 0; panelCiz(); });
$("ara").addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  const v = $("ara").value.trim();
  if (!v) { panelKapat(); return; }
  const q = sade(v);
  const esles = tumUrunler.find((u) => sade(u) === q) || v;
  if (!listedeVar(esles) || listedeVar(esles)[1].alindi) ekle(esles);
  $("ara").value = ""; panelCiz();
});

// --- WhatsApp daveti (uygulamanın içinden) ---
const SURUM = "1.0.11";
const LISTE_VARSAYILAN = "🛒 Marketten lazım olanlar ({adet}):\n{liste}\n\nListeyi aç, aldıklarını işaretle:\n{link}";
const PAYLAS_VARSAYILAN = "🛒 Market listemize katıl! Ben ekledikçe sen markette görürsün, aldıklarını işaretle:\n{link}";
// Push (18 Ara 2026, puan/push standardı 2.0): CRM kiti token'ı yazar; izin açılışta değil, ilk "işe yaradı" anından sonra yumuşak kartla.
try { if (YERLI && window.MendeburCRM) MendeburCRM.baslat({ oyun: "nelazim", surum: SURUM }); } catch (e) {}
try { if (window.UzakAyar) UzakAyar.kur({ oyun: "nelazim", surum: SURUM,
  pushIzinIste: () => (window.MendeburCRM ? MendeburCRM.izinIste() : "yok"),
  pushIzinDurum: () => (window.MendeburCRM ? MendeburCRM.izinDurum() : "yok"),
  pushKart: {
    tr: { baslik: "Hatırlatalım mı?", govde: "Ara sıra, market günü yaklaşınca listene göz atman için kısa bir hatırlatma gönderelim. Gece asla.", evet: "Evet, hatırlat", hayir: "Şimdi değil" },
    en: { baslik: "Want a reminder?", govde: "We'll send an occasional short reminder to check your list before shopping. Never at night.", evet: "Yes, remind me", hayir: "Not now" } } }); } catch (e) { /* ayar gelmezse varsayılanlar */ }
// "İşe yaradı" anı: liste tamamlandı ya da listede ilk kez 5 ürün oldu. Önce izin kartı (panel: push.izinAni/izinEsik); kart çıktıysa bu oturumda puan yok.
function basariAni() {
  try { if (!YERLI || !window.UzakAyar) return ""; return UzakAyar.an("bolum_bitti", {}) || ""; } catch (e) { return ""; }
}
function besUrunAni() {
  try {
    if (localStorage.getItem("nl_bes_urun")) return;
    if (Object.keys(veri.items || {}).length < 5) return;
    localStorage.setItem("nl_bes_urun", "1");
    setTimeout(basariAni, 1500);
  } catch (e) {}
}
// Mağaza puanı (Puan ve push izni standardı 2.0, 18 Ara 2026): ortak puanlama.js, kurallar panelden (Ne Lazım? > puan).
// Olumlu an = liste tamamlandı ("Hepsi alındı 🎉"). Ön soru yok; sistem penceresi. Ayarlar > "Puan ver" mağaza sayfasını açar.
try { if (window.Puanlama) Puanlama.kur({ oyun: "nelazim", iosId: "6843019582", olay: (a, p) => olc((o) => o.olay(a, p)) }); } catch (e) {}
function puanAni() {
  setTimeout(() => {
    try {
      if (document.hidden || !window.Puanlama) return;
      if (window.UzakAyar && UzakAyar.kapaliMi("puan")) return;
      if (!$("ayarPanel").hidden || !$("belgeEkran").hidden) return;
      Puanlama.olumluAn();
    } catch (e) {}
  }, 1800);
}
// Ayarlar (standart satırlar; ses yok). Belgeler uygulamanın içinden okunur, her zaman "‹ Geri" ile dönülür.
$("ayarSurum").textContent = `Sürüm ${SURUM} · Mendebur Studios`;
// Sürüm yazısına art arda 7 dokunuş: bu telefonu ölçüm panosundan çıkarır / geri alır (kendi telefonlarımız kullanıcı sayılmasın).
let surumDokunus = 0, surumZaman;
$("ayarSurum").addEventListener("click", () => {
  clearTimeout(surumZaman); surumZaman = setTimeout(() => { surumDokunus = 0; }, 2000);
  if (++surumDokunus < 7) return;
  surumDokunus = 0;
  const acik = localStorage.getItem("crm_test") !== "1";
  olc((o) => o.testCihazi(acik));
  $("ayarPanel").hidden = true;
  bildir(acik ? "Bu telefon artık panoda sayılmıyor" : "Bu telefon yeniden panoda sayılıyor");
});
$("ayarBtn").addEventListener("click", () => { $("listelerSatir").hidden = listelerim().length < 2; $("ayarPanel").hidden = false; olc((o) => o.olay("ekran", { ad: "ayarlar" })); });
$("ayarKapat").addEventListener("click", () => { $("ayarPanel").hidden = true; });
$("ayarPanel").addEventListener("click", (e) => {
  if (e.target.id === "ayarPanel") { $("ayarPanel").hidden = true; return; }
  const b = e.target.closest(".ayarSatir"); if (!b) return;
  $("ayarPanel").hidden = true;
  olc((o) => o.ayar(b.dataset.a, "acildi"));
  if (b.dataset.a === "puan") { try { if (window.Puanlama) Puanlama.magazaAc(); } catch (e) {} return; }
  if (b.dataset.a === "listeler") { listelerAc(); return; }
  if (b.dataset.a === "rehber") { rehberTek = false; rehberAc(); } else belgeAc(b.dataset.a, b.textContent.trim());
});
const belgeGecmis = [];
async function belgeAc(ad, baslik, geri) {
  if (!geri) belgeGecmis.push([ad, baslik]);
  $("belgeBaslik").textContent = baslik || "";
  $("belgeIc").innerHTML = '<p style="color:var(--soluk)">Yükleniyor…</p>';
  $("belgeEkran").hidden = false;
  olc((o) => o.olay("belge", { ad }));
  try {
    const t = await (await fetch(`belge/${ad}.html`)).text();
    const d = new DOMParser().parseFromString(t, "text/html");
    const dil = (navigator.language || "tr").toLowerCase().startsWith("tr") ? "tr" : "en";
    const ic = d.querySelector(`[data-dil="${dil}"]`) || d.querySelector("main");
    $("belgeIc").innerHTML = ic ? ic.innerHTML : "";
    $("belgeIc").scrollTop = 0;
  } catch (e) {
    $("belgeIc").innerHTML = '<p>Sayfa açılamadı. Bize info@mendeburgames.com adresinden ulaşabilirsin.</p>';
  }
}
function belgeGeri() {
  belgeGecmis.pop();
  const onceki = belgeGecmis[belgeGecmis.length - 1];
  if (onceki) belgeAc(onceki[0], onceki[1], true);
  else { $("belgeEkran").hidden = true; $("ayarPanel").hidden = false; }
}
$("belgeGeri").addEventListener("click", belgeGeri);
$("belgeIc").addEventListener("click", (e) => {
  const a = e.target.closest("a"); if (!a) return;
  const h = a.getAttribute("href") || "";
  const m = h.match(/^([a-z-]+)\.html/);
  if (m) { e.preventDefault(); belgeAc(m[1], a.textContent.trim()); }
});
olc((o) => {
  o.baslat({ oyun: "nelazim", surum: SURUM });
  o.ekran("liste");
  if (OLC.yeniListe) o.olay("liste_olusturuldu", {});
  if (yeniKatildi) o.olay("liste_katildi", {});
});
$("davetBtn").addEventListener("click", () => {
  const link = `${YERLI ? SITE : location.origin + location.pathname}?l=${listeId}`;
  // Metin panelden (mendeburstudios.com/control → Ne Lazım? → paylasMetni) App Store onayı beklemeden değişir; {link} yer tutucu
  let sablon = window.UzakAyar ? UzakAyar.al("paylasMetni", PAYLAS_VARSAYILAN) : PAYLAS_VARSAYILAN;
  if (typeof sablon !== "string" || !sablon.trim()) sablon = PAYLAS_VARSAYILAN;
  let metin = sablon.includes("{link}") ? sablon.replace("{link}", link) : sablon + "\n" + link;
  // Listede ürün varsa: WhatsApp'ta okunabilir ☐ listesi + uygulamada açan bağlantı (şablon panelden: listeMetni)
  const lazim = Object.values(veri.items).filter((v) => !v.alindi).sort((a, b) => (a.t || 0) - (b.t || 0)).map((v) => v.ad);
  if (lazim.length) {
    let ls = uzak("listeMetni", LISTE_VARSAYILAN);
    if (typeof ls !== "string" || !ls.includes("{liste}")) ls = LISTE_VARSAYILAN;
    metin = ls.replace("{adet}", String(lazim.length)).replace("{liste}", lazim.map((a) => "☐ " + a).join("\n"));
    metin = metin.includes("{link}") ? metin.replace("{link}", link) : metin + "\n" + link;
  }
  localStorage.setItem("paylasti", "1");
  olc((o) => { o.olay("liste_paylasildi", { kanal: "whatsapp", icerik: lazim.length ? "liste" : "davet" }); o.paylas("whatsapp", "acildi"); o.gonder(); });
  location.href = "https://wa.me/?text=" + encodeURIComponent(metin);
});

// --- Bildirim + geri al ---
let bildirimZaman, geriAlFn;
function bildir(yazi, geriAl, sure) {
  $("bildirimYazi").textContent = yazi;
  geriAlFn = geriAl;
  $("geriAl").hidden = !geriAl;
  $("bildirim").classList.add("goster");
  clearTimeout(bildirimZaman);
  bildirimZaman = setTimeout(() => $("bildirim").classList.remove("goster"), sure || 4500);
}
$("geriAl").addEventListener("click", () => {
  if (geriAlFn) geriAlFn();
  geriAlFn = null;
  $("bildirim").classList.remove("goster");
});

// --- Davetle katılma: kişinin kendi listesi kaybolmaz ---
const listeOku = async (id) => { const s = await getDoc(doc(db, "listeler", id)); return s.exists() ? s.data() : null; };
const lazimlar = (d) => Object.values((d && d.items) || {}).filter((v) => !v.alindi).map((v) => v.ad);
async function katilimKarti() {
  let d = null, okundu = false;
  try { d = eskiListe ? await listeOku(eskiListe) : null; okundu = true; } catch (e) { /* çevrimdışı: eski liste Listelerim'de durur */ }
  const adlar = lazimlar(d);
  if (!adlar.length) {
    // Hiç kullanılmamış boş liste Listelerim'de yer tutmasın
    if (eskiListe && okundu && !Object.keys((d && d.items) || {}).length && !Object.keys((d && d.kayitli) || {}).length) listeUnut(eskiListe);
    bildir("Ortak listeye bağlandın 🎉"); return;
  }
  $("katilYazi").textContent = `Kendi listendeki ${adlar.length} ürün duruyor (${adlar.slice(0, 4).join(", ")}${adlar.length > 4 ? "…" : ""}). İstediğin zaman Ayarlar > Listelerim'den dönebilirsin.`;
  $("katilEkle").textContent = `${adlar.length} ürünümü bu listeye de ekle`;
  $("katilEkle").onclick = async () => {
    $("katilPanel").hidden = true; await listeHazir();
    const geri = []; const n = ekleCoklu(adlar, geri);
    bildir(n ? `${n} ürün eklendi` : "Hepsi zaten listede", n ? () => cokluGeriAl(geri) : null, 8000);
  };
  $("katilAyri").onclick = () => { $("katilPanel").hidden = true; };
  $("katilDon").onclick = () => listeyeGec(eskiListe);
  $("katilPanel").hidden = false;
}
if (yeniKatildi) setTimeout(katilimKarti, 600);

async function listelerAc() {
  const kutu = $("listelerIc"); kutu.innerHTML = '<p>Yükleniyor…</p>'; $("listelerPanel").hidden = false;
  const hepsi = await Promise.all(listelerim().map(async (id) => { try { return { id, d: await listeOku(id) }; } catch (e) { return { id, hata: true }; } }));
  kutu.replaceChildren(...hepsi.reverse().map(({ id, d, hata }) => {
    const adlar = lazimlar(d), r = document.createElement("div"); r.className = "hazirSatir";
    r.innerHTML = '<div class="ad"><span></span><small></small></div>';
    r.querySelector("span").textContent = id === listeId ? "Şu an açık olan liste" : adlar.length ? `${adlar.length} ürünlük liste` : "Boş liste";
    r.querySelector("small").textContent = hata ? "Şu an okunamadı" : adlar.join(", ") || "Lazım olan ürün yok";
    if (id !== listeId) { const b = document.createElement("button"); b.className = "ekle"; b.textContent = "Aç"; b.onclick = () => listeyeGec(id); r.append(b); }
    return r;
  }));
}
$("listelerKapat").addEventListener("click", () => { $("listelerPanel").hidden = true; });
$("listelerPanel").addEventListener("click", (e) => { if (e.target.id === "listelerPanel") $("listelerPanel").hidden = true; });

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

// --- WhatsApp mesajından listeye aktar ---
function bilinenler() {
  const m = new Map();
  tumUrunler.forEach((u) => m.set(sade(u).replace(/\s/g, ""), u));
  Object.keys(veri.sayac).forEach((k) => { const a = sade(k).replace(/\s/g, ""); if (!m.has(a)) m.set(a, buyukHarf(k)); });
  return m;
}
function mesafe(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
function eslestir(ad, bil) {
  const a = sade(ad).replace(/\s/g, "");
  if (bil.has(a)) return bil.get(a);
  const sinir = a.length >= 10 ? 2 : a.length >= 5 ? 1 : 0;
  let en = null, enD = sinir + 1;
  if (sinir) bil.forEach((v, k) => { const d = mesafe(a, k); if (d < enD) { enD = d; en = v; } });
  return en;
}
function mesajiAyikla(metin) {
  const bil = bilinenler();
  const sonuc = [];
  metin.split(/\r?\n|;|,(?!\d)/).forEach((ham) => {
    let s = ham
      .replace(/^\s*\[?\d{1,2}[./]\d{1,2}[./]\d{2,4},?\s+\d{1,2}:\d{2}(:\d{2})?\]?\s*(-\s*)?[^:]{1,40}:\s*/, "") // [04.12.2026 07:02] Nergiz:
      .replace(/^\s*\[\d{1,2}:\d{2},\s*\d{1,2}[./]\d{1,2}[./]\d{2,4}\]\s*[^:]{1,40}:\s*/, "")              // [07:02, 04.12.2026] Nergiz:
      .replace(/^\s*(?:[-*•·–—]+|\d{1,2}[.)])\s*/, "")
      .replace(/\s+\d{1,2}:\d{2}\s*$/, "")
      .replace(/[?!.]+$/, "")
      .trim();
    if (!s || s.length > 50 || s.split(/\s+/).length > 6) return;
    const tam = eslestir(s, bil);
    if (tam) { sonuc.push(tam); return; }
    // "Süt yeşil mercimek" gibi iki ürün tek satırda yazılmışsa böl
    const k = s.split(/\s+/);
    for (let i = 1; i < k.length; i++) {
      const sol = bil.get(sade(k.slice(0, i).join("")));
      const sag = bil.get(sade(k.slice(i).join("")));
      if (sol && sag) { sonuc.push(sol, sag); return; }
    }
    sonuc.push(buyukHarf(s));
  });
  const gorulen = new Set();
  return sonuc.filter((u) => { const k = tr(u); if (gorulen.has(k)) return false; gorulen.add(k); return true; });
}

let aktarSecim = [];
let gorselUrunler = [];
let katilSoruldu = "";
function aktarCiz() {
  // Davet linki yapıştırıldıysa (uygulama içinde) o ortak listeye katıl
  const dl = /market-listesi-md\.web\.app\/?\?l=([a-z0-9]{16,40})/.exec($("aktarMetin").value);
  if (dl && dl[1] !== listeId && katilSoruldu !== dl[1]) {
    katilSoruldu = dl[1];
    if (confirm("Bu bir ortak liste daveti. Bu listeye katılmak ister misin?")) {
      location.replace(location.pathname + "?l=" + dl[1]); return;
    }
  }
  const bil = bilinenler();
  const gorulen = new Set();
  const ad = [...mesajiAyikla($("aktarMetin").value), ...gorselUrunler.map((u) => eslestir(u, bil) || buyukHarf(u))]
    .filter((u) => { const k = tr(u); if (gorulen.has(k)) return false; gorulen.add(k); return true; });
  const eski = new Map(aktarSecim.map((x) => [x.ad, x.sec]));
  aktarSecim = ad.map((u) => ({ ad: u, sec: eski.has(u) ? eski.get(u) : !(listedeVar(u) && !listedeVar(u)[1].alindi) }));
  const kutu = $("aktarListe");
  kutu.replaceChildren(...aktarSecim.map((x) => {
    const b = document.createElement("button");
    b.className = "cip" + (x.sec ? " secili" : "");
    b.textContent = x.ad;
    b.addEventListener("click", () => { x.sec = !x.sec; b.classList.toggle("secili", x.sec); aktarSay(); });
    return b;
  }));
  $("aktarBos").hidden = aktarSecim.length > 0;
  aktarSay();
}
function aktarSay() {
  const n = aktarSecim.filter((x) => x.sec).length;
  $("aktarEkle").textContent = n ? `${n} ürünü listeye ekle` : "Listeye ekle";
  $("aktarEkle").disabled = !n;
}
function aktarAc(metin) {
  $("aktar").classList.add("acik"); $("perde").classList.add("acik");
  $("aktarMetin").value = metin || "";
  aktarSecim = []; gorselUrunler = [];
  aktarCiz();
}
function aktarKapat() { $("aktar").classList.remove("acik"); if (!$("panel").classList.contains("acik")) $("perde").classList.remove("acik"); }
$("aktarBtn").addEventListener("click", () => aktarAc(""));
$("aktarKapat").addEventListener("click", aktarKapat);
$("perde").addEventListener("click", aktarKapat);
$("aktarMetin").addEventListener("input", aktarCiz);
$("yapistir").addEventListener("click", async () => {
  try {
    const t = await navigator.clipboard.readText();
    if (t) { const m = $("aktarMetin"); m.value = (m.value.trim() ? m.value.trim() + "\n" : "") + t; aktarCiz(); }
    else bildir("Panoda yazı yok. Önce WhatsApp'ta mesajı kopyala.");
  } catch (e) {
    $("aktarMetin").focus();
    bildir("Kutuya basılı tutup Yapıştır de");
  }
});
// --- Ekran görüntüsü / el yazısı fotoğrafından oku ---
const OKUYUCU = "https://nelazim-okuyucu.netlify.app/api/oku";
function kucult(dosya, enBuyuk = 1600) {
  return new Promise((coz, red) => {
    const img = new Image();
    img.onload = () => {
      const o = Math.min(1, enBuyuk / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * o); c.height = Math.round(img.height * o);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      coz(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = red;
    img.src = URL.createObjectURL(dosya);
  });
}
// Liste belgesi ilk kez okunana kadar bekle (soğuk açılışta paylaşım gelirse aynı ürün iki kez eklenmesin)
async function listeHazir() { for (let i = 0; ilkYukleme && i < 40; i++) await new Promise((c) => setTimeout(c, 100)); }
async function gorselOku(dosyalar) {
  dosyalar = [...dosyalar].filter((f) => f.type.startsWith("image/")).slice(0, 4);
  if (!dosyalar.length) return;
  // App Store 5.1.2(i): görsel üçüncü taraf yapay zekâya gitmeden önce açık izin (bir kez sorulur, reddedilirse her seferinde yeniden)
  if (localStorage.getItem("yzIzin") !== "1") {
    const ok = window.confirm("Seçtiğin görsel, içindeki ürünleri ayıklamak için sunucumuza ve oradan yapay zekâ hizmeti Anthropic'e (Claude) gönderilir. Görsel saklanmaz; yalnız bulunan ürün adları listene eklenir. İzin veriyor musun?");
    if (!ok) { bildir("Görsel gönderilmedi. Mesajı kopyalayıp yapıştırabilirsin."); return; }
    localStorage.setItem("yzIzin", "1");
  }
  if (!$("rehber").hidden) rehberKapat(); // ilk açılış doğrudan paylaşımla olduysa sonuç görünsün
  $("okunuyor").hidden = false;
  try {
    const gorseller = await Promise.all(dosyalar.map((f) => kucult(f)));
    const r = await fetch(OKUYUCU, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ gorseller }) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.hata || r.status);
    const bulunan = j.urunler || [];
    if (!bulunan.length) { bildir("Görselde ürün bulamadım"); return; }
    if ($("aktar").classList.contains("acik") && $("aktarMetin").value.trim()) { // yapıştırılmış yazı varsa birlikte onaylansın
      gorselUrunler.push(...bulunan); aktarCiz();
      bildir(`${bulunan.length} ürün bulundu`); return;
    }
    await listeHazir();
    const bil = bilinenler(), geri = [];
    const n = ekleCoklu(bulunan.map((u) => eslestir(u, bil) || buyukHarf(u)), geri);
    aktarKapat();
    localStorage.setItem("gorselEklendi", "1");
    olc((o) => o.olay("gorsel_eklendi", { adet: n }));
    bildir(n ? `${n} ürün eklendi` : "Hepsi zaten listede", n ? () => cokluGeriAl(geri) : null, 8000);
  } catch (e) {
    console.error(e);
    bildir("Okuyamadım, internet bağlantısını kontrol et");
  } finally {
    $("okunuyor").hidden = true;
  }
}
$("fotoBtn").addEventListener("click", () => $("fotoSec").click());
$("fotoSec").addEventListener("change", (e) => { gorselOku(e.target.files); e.target.value = ""; });
$("kameraSec").addEventListener("change", (e) => { gorselOku(e.target.files); e.target.value = ""; });
$("basEkran").addEventListener("click", () => { olc((o) => o.olay("tik", { ad: "bos_ekran" })); $("fotoSec").click(); });
$("basKagit").addEventListener("click", () => { olc((o) => o.olay("tik", { ad: "bos_kagit" })); $("kameraSec").click(); });
$("basYaz").addEventListener("click", () => { olc((o) => o.olay("tik", { ad: "bos_yaz" })); panelAc(); });
$("basYapistir").addEventListener("click", () => aktarAc(""));
window.gorselOku = gorselOku; // yerel uygulamanın paylaş eklentisi buradan çağırır
window.aktarAc = aktarAc; // Android Paylaş menüsünden gelen yazı için

$("aktarEkle").addEventListener("click", () => {
  const n = ekleCoklu(aktarSecim.filter((x) => x.sec).map((x) => x.ad));
  aktarKapat();
  bildir(n ? `${n} ürün listeye eklendi` : "Hepsi zaten listede");
});
// Android: WhatsApp'ta mesaja basılı tut → Paylaş → "Ne lazım?"
const paylasilan = [url.searchParams.get("text"), url.searchParams.get("title")].filter(Boolean).join("\n");
if (paylasilan) setTimeout(() => aktarAc(paylasilan), 400);

const yerliMi = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());

// Tarayıcıda açan davetliye mağaza şeridi (Android adresi mağazaya çıkınca panelden: androidMagaza)
{
  const ua = navigator.userAgent;
  const adres = /iPhone|iPad|iPod/.test(ua) ? "https://apps.apple.com/app/id6843019582" : /Android/.test(ua) ? uzak("androidMagaza", "") : "";
  if (!yerliMi && adres && /^https:/.test(adres) && !localStorage.getItem("magazaKapandi")) {
    $("magazaBag").href = adres; $("magazaSerit").hidden = false;
    $("magazaBag").addEventListener("click", () => olc((o) => { o.olay("tik", { ad: "magaza_serit" }); o.gonder(); }));
    $("magazaKapat").addEventListener("click", () => { $("magazaSerit").hidden = true; localStorage.setItem("magazaKapandi", "1"); });
  }
}

// --- Sırası gelince tek satırlık ipucu: önce Paylaş kısayolu (ilk görsel aktarımından sonra), sonra davet ---
function ipucuCiz(lazimSayi) {
  const yerli = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const kapali = (k) => localStorage.getItem("ipucu_" + k);
  const ad = !lazimSayi ? "" : yerli && localStorage.getItem("gorselEklendi") && !kapali("paylas") ? "paylas"
    : lazimSayi >= 3 && !kapali("davet") && !localStorage.getItem("paylasti") ? "davet" : "";
  $("ipucuSerit").hidden = !ad;
  if (!ad || $("ipucuSerit").dataset.ad === ad) return;
  $("ipucuSerit").dataset.ad = ad;
  $("ipucuYazi").innerHTML = ad === "paylas" ? "<b>Bir dahaki sefere daha kısa</b>Ekran görüntüsü al, Paylaş, Ne Lazım?" : "<b>Evdekiler de görsün</b>Gönder, herkes aynı listeyi açsın.";
  $("ipucuGit").textContent = ad === "paylas" ? "İzle" : "Gönder";
  $("ipucuGit").onclick = () => { localStorage.setItem("ipucu_" + ad, "1"); $("ipucuSerit").hidden = true; if (ad === "paylas") { rehberTek = true; rehberAc("aktar"); } else $("davetBtn").click(); };
  $("ipucuKapat").onclick = () => { localStorage.setItem("ipucu_" + ad, "1"); $("ipucuSerit").hidden = true; };
}

// --- Hareketli rehber (ilk açılışta bir kez; "Nasıl kullanılır?" ile yeniden) ---
// Yazı az: her sahnede telefon maketinde döngülü kısa bir kullanım + bir başlık + bir cümle.
const SEPET_IK = '<svg viewBox="0 0 24 24"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3h2.6l2.4 12.2a1.8 1.8 0 0 0 1.8 1.4h8.6a1.8 1.8 0 0 0 1.8-1.4L21.5 7.5H6"/></svg>';
const PAY_IK = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
const WA = `<div class="wa"><div class="waUst"><i></i>Ayşe</div>
  <div class="balon"><b>Ayşe</b>Süt<br>Yoğurt<br>Beyaz peynir<br>Domates<br>Ekmek</div><div class="alt"></div></div>`;
const SAYFA = (uyglar) => `<div class="sayfa"><div class="bas"><i></i>Ekran Resmi</div><div class="uygSira">${uyglar}</div><div class="islem"></div></div>`;
const UYG = (ad, renk, ic) => `<div class="uyg"><i style="background:${renk}">${ic || ""}</i>${ad}</div>`;
const UYG_NL = (ek) => `<div class="uyg nl ${ek || ""}"><i>${SEPET_IK}</i>Ne Lazım?</div>`;
// Sonuç: ürünler uygulamadaki listeye tek tek düşer (mesaj ve kâğıt sahnelerinde ortak)
const DONUSUM = `<div class="flas"></div><div class="tara"></div><div class="sonuc"><div class="nlUst">Ne lazım?<span class="dv">Gönder</span></div>
  ${["Süt", "Yoğurt", "Beyaz peynir", "Domates", "Ekmek"].map((u, i) => `<div class="urn d${i + 1}" style="top:${70 + i * 45}px">${u}</div>`).join("")}
  <div class="hazir">✓ 5 ürün eklendi</div></div>`;
const SAHNE = {
  mesaj: { b: "Gelen listeyi<br>tek tek yazma!", p: "WhatsApp mesajının ekran görüntüsünü seç, liste hazır.",
    html: `<div class="telKap"><div class="tel"><div class="ekr s0">${WA}${DONUSUM}</div></div></div>` },
  kagit: { b: "Kâğıttaki listeyi<br>çek, gerisi bende", p: "Buzdolabındaki notun fotoğrafı yeter.",
    html: `<div class="telKap"><div class="tel"><div class="ekr s0"><div class="dolap"><i class="ek"></i><i class="kol"></i><i class="mik m1"></i><i class="mik m2"></i>
      <div class="kagit"><i class="mik"></i>süt<br>yoğurt<br>beyaz peynir<br>domates<br>ekmek</div></div><div class="kadraj"></div><div class="deklan"><i></i></div>${DONUSUM}</div></div></div>` },
  aktar: { b: "WhatsApp listesini aktar", p: yerliMi ? "Ekran görüntüsü al, Paylaş, Ne Lazım?" : "Ekran görüntüsü al, Fotoğraf / mesaj'dan seç.",
    yardim: yerliMi && window.Capacitor.getPlatform() === "ios" ? "Paylaş'ta Ne Lazım? yok mu?" : "",
    html: `<div class="telKap"><div class="tel"><div class="ekr s1">${WA}<div class="flas"></div><div class="kucuk"></div>
      <div class="duzen"><div class="resim"></div><div class="pay">${PAY_IK}</div></div>
      ${SAYFA(UYG("AirDrop", "#1d8cf8", "◎") + UYG_NL() + UYG("Notlar", "#f5c518") + UYG("Mail", "#2f7cf6", "✉"))}
      <div class="okuKart"><div class="b">🛒 Ne Lazım?</div><div class="yuk"><span class="donen"></span>Liste okunuyor…</div>
        <div class="tamam"><b>✓ 5 ürün listeye eklendi</b><br>Süt · Yoğurt · Beyaz peynir · Domates · Ekmek</div></div>
      <div class="parmak"></div></div></div></div>` },
  favori: { b: "Ne Lazım?'ı öne al", p: "Daha Fazla, Düzenle, yeşil + . Bir kere yeter.",
    html: `<div class="telKap"><div class="tel"><div class="ekr s1b">${WA}
      ${SAYFA(`<div class="ilkNL" style="overflow:hidden">${UYG_NL()}</div>` + UYG("AirDrop", "#1d8cf8", "◎") + UYG("Notlar", "#f5c518") + `<div class="digerNL">${UYG("Mail", "#2f7cf6", "✉")}</div>` + UYG("Daha Fazla", "#c7c7cc", "•••"))}
      <div class="liste2"><div class="bas"><span>Uygulamalar</span><span class="duzenle">Düzenle</span></div>
        <div class="grup">Favoriler</div>
        <div class="satir fav"><i style="background:#34c759"></i>Mesajlar</div><div class="satir fav"><i style="background:#f5c518"></i>Notlar</div>
        <div class="grup">Öneriler</div>
        <div class="satir nl"><i style="background:linear-gradient(135deg,#e8590c,#d9480f)"></i>Ne Lazım?<span class="arti">+</span></div>
        <div class="satir"><i style="background:#2f7cf6"></i>Mail</div></div>
      <div class="parmak"></div></div></div></div>` },
  market: { b: "Aldıkça dokun", p: "Üstü çizilir, sepete iner.",
    html: `<div class="telKap"><div class="tel"><div class="ekr s2">
      <div class="nlUst">Ne lazım?<span class="dv">Gönder</span></div>
      <div class="nlBolum" style="top:68px">LAZIM OLANLAR</div><div class="nlBolum" style="top:280px">SEPETTE</div>
      <div class="urn u1"><span class="yz">Süt</span></div><div class="urn u2"><span class="yz">Ekmek</span></div>
      <div class="urn u3"><span class="yz">Domates</span></div><div class="urn u4"><span class="yz">Yoğurt</span></div>
      <div class="parmak"></div></div></div></div>` },
  birlikte: { b: "Birlikte kullan", p: "Davet et, herkes aynı listeyi görsün.",
    html: `<div class="ikiTel s3">
      <div class="telKap sol"><div class="tel"><div class="ekr"><div class="nlUst">Ne lazım?<span class="dv">Davet et</span></div>
        <div class="urn" style="top:54px">Süt</div><div class="urn" style="top:86px">Ekmek</div><div class="urn" style="top:118px">Domates</div><div class="urn yeni" style="top:150px">Muz</div>
        <div class="parmak"></div></div></div><div class="kim">Sen</div></div>
      <div class="telKap sag"><div class="kim">Eşin</div><div class="tel"><div class="ekr"><div class="nlUst">Ne lazım?<span class="dv">Davet et</span></div>
        <div class="liste"><div class="urn" style="top:54px">Süt</div><div class="urn" style="top:86px">Ekmek</div><div class="urn" style="top:118px">Domates</div><div class="urn yeni" style="top:150px">Muz</div></div>
        <div class="waMsj"><div class="balon2">🛒 Market listemize katıl!<br><u>market-listesi…</u></div></div></div></div></div>
    </div>` }
};
const REHBER_ILK = ["mesaj", "kagit"]; // ilk açılış: tek ekran, iki örnek kendiliğinden döner
const REHBER_TAM = ["aktar", "kagit", "market", "birlikte"]; // "Nasıl kullanılır?"
let REHBER = REHBER_TAM, rehberDonus;
let rehberAdim = 0, rehberEk = null;
function rehberOlcekle() {
  const k = $("rehberSahne").querySelector(".telKap:not(.sol):not(.sag), .ikiTel");
  if (!k) return;
  const yer = $("rehberSahne").clientHeight - [...$("rehberSahne").children].filter((n) => n !== k).reduce((t, n) => t + n.offsetHeight, 0) - 34;
  const o = Math.max(.6, Math.min(1.15, yer / 430));
  k.style.transform = `scale(${o})`; k.style.marginBottom = `${(o - 1) * 430}px`;
}
function rehberCiz() {
  const r = SAHNE[rehberEk || REHBER[rehberAdim]];
  $("rehberSahne").innerHTML = `${r.html}<h2>${r.b}</h2><p>${r.p}</p>${r.yardim ? `<button class="yardimLink" id="rehberYardim">${r.yardim}</button>` : ""}
    ${rehberEk && !rehberTek ? `<button class="yardimLink" id="rehberDon">‹ Geri</button>` : ""}`;
  $("rehberNokta").innerHTML = rehberEk ? "" : REHBER.map((_, i) => `<i class="${i === rehberAdim ? "aktif" : ""}"></i>`).join("");
  const ilk = REHBER === REHBER_ILK && !rehberEk;
  $("rehberAtla").hidden = ilk;
  $("rehberIleri").textContent = rehberEk ? "Anladım" : ilk || rehberAdim === REHBER.length - 1 ? "Başla" : "Devam";
  clearTimeout(rehberDonus);
  if (ilk) rehberDonus = setTimeout(() => { rehberAdim = (rehberAdim + 1) % REHBER.length; rehberCiz(); }, 7000);
  if ($("rehberYardim")) $("rehberYardim").onclick = () => { rehberEk = "favori"; rehberCiz(); olc((o) => o.olay("tik", { ad: "rehber_paylas_yardim" })); };
  if ($("rehberDon")) $("rehberDon").onclick = () => { rehberEk = null; rehberCiz(); };
  requestAnimationFrame(rehberOlcekle);
}
window.addEventListener("resize", () => { if (!$("rehber").hidden) rehberOlcekle(); });
function rehberAc(sahne, ilk) { REHBER = ilk ? REHBER_ILK : REHBER_TAM; rehberAdim = 0; rehberEk = sahne || null; $("rehber").hidden = false; rehberCiz(); }
function rehberKapat() { clearTimeout(rehberDonus); if (!localStorage.getItem("rehberGoruldu")) olc((o) => o.ftueBitti()); $("rehber").hidden = true; localStorage.setItem("rehberGoruldu", "1"); }
$("rehberIleri").addEventListener("click", () => {
  if (rehberEk) { const tek = rehberTek; rehberEk = null; if (tek) return rehberKapat(); return rehberCiz(); }
  if (REHBER === REHBER_ILK) rehberKapat(); else if (rehberAdim < REHBER.length - 1) { rehberAdim++; rehberCiz(); } else rehberKapat();
});
let rehberTek = false;
$("rehberAtla").addEventListener("click", rehberKapat);
$("yardimBtn").addEventListener("click", () => { rehberTek = false; rehberAc(); });
$("nasilBtn").addEventListener("click", () => { rehberTek = false; rehberAc(); });
$("kisayolNot").hidden = !yerliMi;
$("kYok").hidden = !(yerliMi && window.Capacitor.getPlatform() === "ios"); // "öne al" rehberi iOS paylaş sayfasına özel
$("kIzle").addEventListener("click", () => { rehberTek = true; rehberAc("aktar"); });
$("kYok").addEventListener("click", () => { rehberTek = true; rehberAc("favori"); });
if (!localStorage.getItem("rehberGoruldu") && !yeniKatildi) rehberAc(null, true);

window.__test = { ortakAktif, ortakEnCok, ortakOran, ortakAyarla: (o) => { ortak = o; }, rehberAc, mesajiAyikla, aktarAc, gorselOku, listeId: () => listeId, veri: () => veri };
