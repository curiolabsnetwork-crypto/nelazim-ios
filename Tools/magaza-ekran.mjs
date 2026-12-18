// App Store ekran görüntüleri (iPhone 6.9" dikey, 1320x2868) — Ne Lazım?
// Kullanım (C:\Dev\MarketListesi içinden): node Tools/magaza-ekran.mjs
// www/ yerel sunucuda açılır, yeni (atılabilir) bir liste kurulur, 5 görüntü _magaza/ios/ altına yazılır.
// iOS uygulamasındaki görünüm için Capacitor "yerli" taklit edilir; ölçüm/uzak ayar istekleri engellenir.
import http from 'http'; import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_CORE || 'C:/Dev/SkyWalk/Tools/node_modules/playwright-core');
const KOK = path.resolve('www'), CIKTI = path.resolve('_magaza/ios');
fs.mkdirSync(CIKTI, { recursive: true });
const TUR = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const sunucu = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(KOK, p); if (!f.startsWith(KOK) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TUR[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise((ok) => sunucu.once('listening', ok));
const ADRES = `http://localhost:${sunucu.address().port}/`;

const tarayici = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--mute-audio'] });
const bag = await tarayici.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, locale: 'tr-TR', isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' });
// Yalnız yerel dosyalar, Firebase SDK ve liste belgesi; ölçüm ve uzak ayar gitmesin
await bag.route('**/*', (rt) => {
  const u = rt.request().url();
  if (u.startsWith(ADRES) || /gstatic\.com\/firebasejs|firestore\.googleapis\.com/.test(u)) return rt.continue();
  return rt.abort();
});
await bag.addInitScript(() => {
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', nativePromise: () => Promise.reject(new Error('yok')) };
});
const s = await bag.newPage();
s.on('dialog', async (d) => { const m = d.message(); await d.accept(d.type() === 'prompt' ? (globalThis.__ad || '') : undefined); console.log('dialog', d.type(), m.slice(0, 60)); });
s.on('pageerror', (e) => console.log('sayfa hatası', e.message));
const bekle = (ms) => s.waitForTimeout(ms);
const $ = (id) => s.locator('#' + id);

await s.goto(ADRES); await s.evaluate(() => localStorage.clear()); await s.goto(ADRES);
await s.waitForSelector('#rehber:not([hidden])'); await $('rehberAtla').click(); await bekle(600);

async function ekleHepsi(adlar) {
  await $('ekleBtn').click(); await bekle(400);
  for (const a of adlar) { await $('ara').fill(a); await $('ara').press('Enter'); await bekle(250); }
  await $('tamamBtn').click(); await bekle(500);
}
async function kaydet(ad) { globalThis.__ad = ad; await $('kaydetBtn').click(); await bekle(700); }
async function temizle() { await $('hepsiniSilBtn').click(); await bekle(700); }

// Hazır listeler: Tiramisu ve Kahvaltı
await ekleHepsi(['Mascarpone', 'Kedi dili bisküvi', 'Kakao', 'Krema', 'Kahve']); await kaydet('Tiramisu'); await temizle();
await ekleHepsi(['Yumurta', 'Beyaz peynir', 'Zeytin', 'Domates', 'Salatalık', 'Ekmek']); await kaydet('Kahvaltı'); await temizle();
// Asıl liste: 6 lazım + 3 sepette (alt düğmelerin altında kalmasın)
await ekleHepsi(['Domates', 'Beyaz peynir', 'Yoğurt', 'Tavuk göğsü', 'Makarna', 'Bulaşık deterjanı', 'Ekmek', 'Süt', 'Muz']);
for (const a of ['Ekmek', 'Süt', 'Muz']) { await s.locator('.urun', { hasText: a }).first().click(); await bekle(500); }
await bekle(1200);
await s.evaluate(() => window.scrollTo(0, 0));
const cek = async (ad) => { await bekle(500); await s.screenshot({ path: path.join(CIKTI, ad) }); console.log('yazıldı', ad); };

// Alttaki toplu düğmeler Ekle/Fotoğraf çubuğunun arkasında üst üste binmesin
await s.addStyleTag({ content: '.toplu,#yardimBtn{display:none!important}' });
await cek('01.png');
await s.addStyleTag({ content: '.toplu,#yardimBtn{display:flex!important}' });

// 02: Fotoğraf / mesaj aktarma
await $('aktarBtn').click(); await bekle(500);
await $('aktarMetin').fill('Süt\nYumurta\nDomates\nBeyaz peynir\nZeytinyağı\nPirinç\nElma');
await $('aktarMetin').dispatchEvent('input'); await bekle(300);
await $('aktarMetin').evaluate((e) => { e.style.height = (e.scrollHeight + 4) + 'px'; e.scrollTop = 0; }); await bekle(300);
await s.locator('#aktar .panelIc').evaluate((e) => { const ip = e.querySelector('.ipucu'); e.scrollTop = ip.getBoundingClientRect().top - e.getBoundingClientRect().top + e.scrollTop - 6; });
await cek('02.png');
await $('aktarKapat').click(); await bekle(500);

// 03: Ekle paneli (hazır listeler + sık aldıkların)
await $('ekleBtn').click(); await bekle(600);
await cek('03.png');
await $('tamamBtn').click(); await bekle(500);

// 04: Hareketli rehber, WhatsApp aktar sahnesi (6,4 sn: "5 ürün eklendi")
await s.evaluate(() => window.__test.rehberAc('aktar')); await bekle(800);
// Durgun karede "okunuyor" çarkı ile sonuç kutusu üst üste görünmesin: sonuç kartın içinde dursun
await s.addStyleTag({ content: '.okuKart .yuk{display:none!important}.okuKart .tamam{position:static!important}' });
for (const [t, ad] of [[6400, '04.png']]) {
  await s.evaluate((t) => document.getAnimations().forEach((a) => { if (String(a.animationName || '').startsWith('s1')) { a.currentTime = t; a.pause(); } }), t);
  await cek(ad);
}
await $('rehberAtla').click(); await bekle(500);

// 05: Hazır listeler
await $('hazirBtn').click(); await bekle(500);
await cek('05.png');

await tarayici.close(); sunucu.close();
