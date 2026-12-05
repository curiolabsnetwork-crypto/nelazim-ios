import Anthropic from "@anthropic-ai/sdk";

// Ekran görüntüsünden / el yazısı fotoğrafından market listesi çıkarır.
const IZINLI = ["https://market-listesi-md.web.app", "https://market-listesi-md.firebaseapp.com",
  "capacitor://localhost", "http://localhost", "https://localhost", "ionic://localhost", "http://localhost:8765"];

const TALIMAT = `Bu görsel ya da metin bir market/alışveriş listesi içeriyor: WhatsApp (ya da başka mesajlaşma) ekran görüntüsü, el yazısı kağıt, not uygulaması ya da fiş olabilir.
Görevin: alınacak ürünleri çıkar.
Kurallar:
- Yalnız alınacak ürünleri yaz. Kişi adlarını, saatleri, tarihleri, "Bugün/Dün" etiketlerini, selamlaşmayı, sohbet cümlelerini ("evet gönderdim", "tamam" vb.), telefon arayüz yazılarını ("Mesaj kopyalandı", "Bir mesaj yazın") ATLA.
- Liste birkaç ayrı mesaja bölünmüş olabilir; hepsini birleştir.
- Cins, marka, miktar ve kime ait olduğu bilgisini koru ("Çamaşır deterjanı Persil", "Ispanak 2 demet", "Deniz için Züber kakaolu", "Miro'ya mama").
- Bariz yazım hatalarını ve eksik Türkçe karakterleri düzelt (ör. "Rivayera zeytin yagi" → "Riviera zeytinyağı", "kakolu" → "kakaolu"), ama ürünü değiştirme.
- Aynı ürün birden çok kez yazıldıysa bir kez yaz.
- Her ürün büyük harfle başlasın, kısa olsun.
Yanıtın YALNIZCA şu JSON olsun: {"urunler": ["...", "..."]}. Ürün yoksa {"urunler": []}.`;

function cors(origin) {
  const o = IZINLI.includes(origin) ? origin : IZINLI[0];
  return { "Access-Control-Allow-Origin": o, "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" };
}

export default async (req) => {
  const origin = req.headers.get("origin") || "";
  const h = cors(origin);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if (req.method !== "POST") return Response.json({ hata: "POST bekleniyor" }, { status: 405, headers: h });
  if (origin && !IZINLI.includes(origin)) return Response.json({ hata: "izin yok" }, { status: 403, headers: h });

  let body;
  try { body = await req.json(); } catch { return Response.json({ hata: "JSON değil" }, { status: 400, headers: h }); }
  const gorseller = (Array.isArray(body.gorseller) ? body.gorseller : [body.gorsel]).filter(Boolean).slice(0, 6);
  const yazi = typeof body.metin === "string" ? body.metin.slice(0, 20000).trim() : "";
  if (!gorseller.length && !yazi) return Response.json({ hata: "görsel ya da metin yok" }, { status: 400, headers: h });

  const icerik = [];
  for (const g of gorseller) {
    const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/.exec(g);
    if (!m || m[2].length > 6_000_000) return Response.json({ hata: "görsel biçimi/boyutu uygun değil" }, { status: 400, headers: h });
    icerik.push({ type: "image", source: { type: "base64", media_type: m[1], data: m[2] } });
  }
  if (yazi) icerik.push({ type: "text", text: `Paylaşılan mesaj metni (görsel yerine ya da görsele ek olarak):\n<<<\n${yazi}\n>>>` });
  icerik.push({ type: "text", text: TALIMAT });

  try {
    const client = new Anthropic();
    const r = await client.messages.create({
      model: "claude-haiku-5-5",
      max_tokens: 1500,
      messages: [{ role: "user", content: icerik }]
    });
    const metin = r.content.filter((c) => c.type === "text").map((c) => c.text).join("");
    const j = JSON.parse(metin.slice(metin.indexOf("{"), metin.lastIndexOf("}") + 1));
    const urunler = (j.urunler || []).map((x) => String(x).trim()).filter(Boolean).slice(0, 80);
    return Response.json({ urunler }, { headers: h });
  } catch (e) {
    console.error(e);
    return Response.json({ hata: "okunamadı" }, { status: 502, headers: h });
  }
};

export const config = { path: "/api/oku" };
