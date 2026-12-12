import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, getDoc, setDoc, updateDoc, onSnapshot, FieldPath, deleteField, increment, serverTimestamp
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
let listeId = url.searchParams.get("l");
let yeniKatildi = false;
if (listeId && /^[a-z0-9]{16,40}$/.test(listeId)) {
  if (localStorage.getItem("listeId") !== listeId) yeniKatildi = true;
  localStorage.setItem("listeId", listeId);
  history.replaceState(null, "", location.pathname);
} else {
  listeId = localStorage.getItem("listeId");
  if (!listeId) { listeId = rastgele(20); localStorage.setItem("listeId", listeId); OLC.yeniListe = true; }
}
if (url.searchParams.has("text") || url.searchParams.has("title")) history.replaceState(null, "", location.pathname);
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

let veri = { items: {}, sayac: {}, son: {}, kayitli: {} };
let ilkYukleme = true;

onSnapshot(ref, (s) => {
  const d = s.data() || {};
  veri = { items: d.items || {}, sayac: d.sayac || {}, son: d.son || {}, ortak: !!d.ortak, kayitli: d.kayitli || {} };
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
  $("yardimBtn").hidden = !$("bos").hidden || ilkYukleme;
  $("lazimBas").hidden = lazim.length === 0;
  $("sepetBas").hidden = sepet.length === 0;
  $("temizleBtn").hidden = sepet.length === 0;
  $("hepsiniSilBtn").hidden = lazim.length + sepet.length === 0;
  $("kaydetBtn").hidden = lazim.length === 0;
  $("davetYazi").textContent = lazim.length ? "Gönder" : "Davet et";
  $("altYazi").textContent = ilkYukleme ? "Yükleniyor…"
    : lazim.length ? `${lazim.length} ürün lazım` + (sepet.length ? ` · ${sepet.length} sepette` : "")
    : sepet.length ? "Hepsi alındı 🎉" : "Liste boş";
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
      const hepsi = Object.values(veri.items || {});
      const kalan = hepsi.filter((v) => !v.alindi && v !== x).length;
      o.olay("urun_alindi", { kalan });
      if (!kalan && hepsi.length) o.olay("liste_tamamlandi", { urun: hepsi.length });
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
function kayitliEkle(id, k) {
  const geri = [];
  const n = ekleCoklu(k.urunler, geri);
  updateDoc(ref, new FieldPath("kayitli", id, "k"), Date.now()).catch(() => {});
  if (!n) { bildir(`“${k.ad}” ürünleri zaten listede`); return; }
  bildir(`${k.ad}: ${n} ürün eklendi`, () => {
    const args = geri.flatMap(([iid, tur]) => tur === "sil" ? [new FieldPath("items", iid), deleteField()] : [new FieldPath("items", iid, "alindi"), true]);
    if (args.length) updateDoc(ref, ...args).catch(hataGoster);
  });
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
  if (n) olc((o) => o.olay("urun_eklendi", { adet: n, kaynak: "coklu" }));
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
  olc((o) => o.olay("urun_eklendi", { adet: 1, kaynak: "tek" }));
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
const yerelGelistirme = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !/[?&]ortakyaz=1/.test(location.search);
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
// Bu ev henüz sayılmadıysa geçmişindeki ürünlerle birlikte bir kez sayılır
function ortakIlkSayim() {
  if (veri.ortak || !Object.keys(veri.sayac).length) return;
  veri.ortak = true;
  ortakYaz(Object.keys(veri.sayac), true);
  updateDoc(ref, "ortak", true).catch(() => {});
}
// Eklenen ürün bu evde daha önce hiç eklenmemişse bir oy
function ortakSay(anahtarlar) {
  if (!veri.ortak) {
    veri.ortak = true;
    ortakYaz([...new Set([...Object.keys(veri.sayac), ...anahtarlar])], true);
    updateDoc(ref, "ortak", true).catch(() => {});
    return;
  }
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
const SURUM = "1.0.8";
const LISTE_VARSAYILAN = "🛒 Marketten lazım olanlar ({adet}):\n{liste}\n\nListeyi aç, aldıklarını işaretle:\n{link}";
const PAYLAS_VARSAYILAN = "🛒 Market listemize katıl! Ben ekledikçe sen markette görürsün, aldıklarını işaretle:\n{link}";
try { if (window.UzakAyar) UzakAyar.kur({ oyun: "nelazim", surum: SURUM }); } catch (e) { /* ayar gelmezse varsayılanlar */ }
// Standart Ayarlar paneli (ortak kit _ortak/ui). Uygulamada ses yok; kendi dişli düğmemiz paneli açar.
try {
  if (window.MendeburUstBar) MendeburUstBar.kur({
    oyun: "nelazim", surum: SURUM, ses: false, site: "https://market-listesi-md.web.app/belge",
    olay: (a, p) => olc((o) => o.olay(a, p)),
  });
} catch (e) {}
$("ayarBtn").addEventListener("click", () => { if (window.MendeburUstBar) MendeburUstBar.ayarlariAc(); });
olc((o) => {
  o.baslat({ oyun: "nelazim", surum: SURUM });
  o.ekran("liste");
  if (OLC.yeniListe) o.olay("liste_olusturuldu", {});
  if (yeniKatildi) o.olay("liste_katildi", {});
});
$("davetBtn").addEventListener("click", () => {
  const link = `${location.protocol.startsWith("http") ? location.origin + location.pathname : "https://market-listesi-md.web.app/"}?l=${listeId}`;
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
  olc((o) => { o.olay("liste_paylasildi", { kanal: "whatsapp", icerik: lazim.length ? "liste" : "davet" }); o.paylas("whatsapp", "acildi"); o.gonder(); });
  location.href = "https://wa.me/?text=" + encodeURIComponent(metin);
});

// --- Bildirim + geri al ---
let bildirimZaman, geriAlFn;
function bildir(yazi, geriAl) {
  $("bildirimYazi").textContent = yazi;
  geriAlFn = geriAl;
  $("geriAl").hidden = !geriAl;
  $("bildirim").classList.add("goster");
  clearTimeout(bildirimZaman);
  bildirimZaman = setTimeout(() => $("bildirim").classList.remove("goster"), 4500);
}
$("geriAl").addEventListener("click", () => {
  if (geriAlFn) geriAlFn();
  geriAlFn = null;
  $("bildirim").classList.remove("goster");
});

if (yeniKatildi) setTimeout(() => bildir("Ortak listeye bağlandın 🎉"), 600);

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
      localStorage.setItem("listeId", dl[1]); location.reload(); return;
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
async function gorselOku(dosyalar) {
  dosyalar = [...dosyalar].filter((f) => f.type.startsWith("image/")).slice(0, 4);
  if (!dosyalar.length) return;
  const btn = $("fotoBtn");
  const btnYazi = btn.querySelector("span");
  btn.disabled = true; btnYazi.textContent = "Okunuyor…";
  try {
    const gorseller = await Promise.all(dosyalar.map((f) => kucult(f)));
    const r = await fetch(OKUYUCU, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ gorseller }) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.hata || r.status);
    gorselUrunler.push(...(j.urunler || []));
    aktarCiz();
    bildir(j.urunler && j.urunler.length ? `${j.urunler.length} ürün bulundu` : "Görselde ürün bulamadım");
  } catch (e) {
    console.error(e);
    bildir("Okuyamadım, internet bağlantısını kontrol et");
  } finally {
    btn.disabled = false; btnYazi.textContent = "Ekran görüntüsü seç";
  }
}
$("fotoBtn").addEventListener("click", () => $("fotoSec").click());
$("fotoSec").addEventListener("change", (e) => { gorselOku(e.target.files); e.target.value = ""; });
window.gorselOku = gorselOku; // yerel uygulamanın paylaş eklentisi buradan çağırır

$("aktarEkle").addEventListener("click", () => {
  const n = ekleCoklu(aktarSecim.filter((x) => x.sec).map((x) => x.ad));
  aktarKapat();
  bildir(n ? `${n} ürün listeye eklendi` : "Hepsi zaten listede");
});
// Android: WhatsApp'ta mesaja basılı tut → Paylaş → "Ne lazım?"
const paylasilan = [url.searchParams.get("text"), url.searchParams.get("title")].filter(Boolean).join("\n");
if (paylasilan) setTimeout(() => aktarAc(paylasilan), 400);

const yerliMi = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());

// --- Basit rehber (ilk açılışta bir kez; "?" ile yeniden) ---
const IK = {
  paylas: '<svg class="ik" viewBox="0 0 24 24"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>',
  tik: '<svg class="ik" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M7.5 12.5l3 3 6-6.5"/></svg>',
  kisi: '<svg class="ik" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17.5" cy="9" r="2.6"/><path d="M16 14.2a5 5 0 0 1 5.5 5.3"/></svg>'
};
const REHBER = [
  { ik: IK.paylas, b: "WhatsApp'taki listeyi aktar",
    p: yerliMi ? "Gelen listenin <b>ekran görüntüsünü al</b>, <b>Paylaş</b>'a dokun ve <b>Ne Lazım?</b>'ı seç. Ürünler kendiliğinden listeye düşer."
               : "Gelen listenin <b>ekran görüntüsünü al</b>, sonra <b>Fotoğraf / mesaj</b> düğmesinden seç. Ürünleri ben ayıklarım.",
    not: yerliMi ? "İpucu: Paylaş menüsünde <b>Daha Fazla › Düzenle</b>'den Ne Lazım?'ı Favoriler'e al, hep en başta görünsün." : "" },
  { ik: IK.tik, b: "Markette dokun, üstü çizilsin",
    p: "Aldığın ürüne <b>dokun</b>; üstü çizilir ve <b>Sepette</b>'ye iner. Basılı tutarsan adını düzeltebilirsin." },
  { ik: IK.kisi, b: "Evdekileri davet et",
    p: "<b>Davet et</b> ile listeyi WhatsApp'tan gönder. Herkes aynı listeyi anında görür; biri ekler, öbürü markette işaretler." }
];
let rehberAdim = 0;
function rehberCiz() {
  const r = REHBER[rehberAdim];
  $("rehberSahne").innerHTML = `<div class="simge">${r.ik}</div><div class="adim">Adım ${rehberAdim + 1} / ${REHBER.length}</div>
    <h2>${r.b}</h2><p>${r.p}</p>${r.not ? `<div class="not">${r.not}</div>` : ""}`;
  [...$("rehberNokta").children].forEach((n, i) => n.classList.toggle("aktif", i === rehberAdim));
  $("rehberIleri").textContent = rehberAdim === REHBER.length - 1 ? "Başla" : "Devam";
}
function rehberAc() { rehberAdim = 0; rehberCiz(); $("rehber").hidden = false; }
function rehberKapat() { if (!localStorage.getItem("rehberGoruldu")) olc((o) => o.ftueBitti()); $("rehber").hidden = true; localStorage.setItem("rehberGoruldu", "1"); }
$("rehberIleri").addEventListener("click", () => { if (rehberAdim < REHBER.length - 1) { rehberAdim++; rehberCiz(); } else rehberKapat(); });
$("rehberAtla").addEventListener("click", rehberKapat);
$("yardimBtn").addEventListener("click", rehberAc);
$("nasilBtn").addEventListener("click", rehberAc);
$("kisayolNot").hidden = !yerliMi;
if (!localStorage.getItem("rehberGoruldu") && !yeniKatildi) rehberAc();

window.__test = { ortakAktif, ortakEnCok, ortakOran, ortakAyarla: (o) => { ortak = o; }, rehberAc, mesajiAyikla, aktarAc, gorselOku, listeId: () => listeId, veri: () => veri };
