// Geniş Türkçe market ürün listesi. Her kategori içinde en sık alınandan aza doğru sıralı.
// BASLANGIC: hiç geçmişi olmayan bir evde "Sık alınanlar"da ilk görünecekler.
window.BASLANGIC = ["Ekmek","Süt","Yoğurt","Beyaz peynir","Kaşar peyniri","Lor peyniri","Yumurta","Domates","Su","Salatalık","Patates","Soğan","Yoğurt","Muz","Elma","Tavuk","Kıyma","Makarna","Pirinç","Zeytin","Tereyağı","Çay","Türk kahvesi","Sıvı sabun","Tuvalet kağıdı","Günlük peçete","Biber","Limon","Ayran"];

window.KATEGORILER = [
  { ad: "Meyve & Sebze", renk: "#5bbf6a", urunler: [
    "Domates","Salatalık","Patates","Soğan","Biber","Limon","Muz","Elma","Portakal","Mandalina","Havuç","Maydanoz","Sarımsak","Marul","Kabak","Patlıcan","Dereotu","Nane","Roka","Taze soğan","Kuru soğan","Kırmızı soğan","Çarliston biber","Sivri biber","Dolmalık biber","Kapya biber","Kırmızı biber","Çeri domates","Ispanak","Pırasa","Lahana","Kırmızı lahana","Karnabahar","Brokoli","Fasulye (taze)","Bezelye (taze)","Bamya","Enginar","Kereviz","Turp","Pancar","Mantar","Avokado","Zencefil","Tere","Semizotu","Kıvırcık","Göbek marul","Iceberg","Mısır (koçan)","Tatlı patates","Bal kabağı","Armut","Üzüm","Çilek","Kiraz","Vişne","Şeftali","Kayısı","Erik","Karpuz","Kavun","İncir","Nar","Ayva","Kivi","Greyfurt","Ananas","Mango","Hurma","Böğürtlen","Ahududu","Yaban mersini","Dut","Trabzon hurması","Limon otu","Fesleğen","Biberiye","Taze kekik"
  ]},
  { ad: "Süt & Kahvaltılık", renk: "#5aa9e6", urunler: [
    "Süt","Yumurta","Peynir","Beyaz peynir","Kaşar peyniri","Lor peyniri","Tipi peynir","Yoğurt","Ayran","Tereyağı","Zeytin","Siyah zeytin","Yeşil zeytin","Bal","Reçel","Kaymak","Tulum peyniri","Lor peyniri","Labne","Krem peynir","Dil peyniri","Hellim","Ezine peyniri","Çökelek","Süzme yoğurt","Kefir","Laktozsuz süt","Yarım yağlı süt","Krema","Sıvı krema","Margarin","Tahin","Pekmez","Tahin pekmez","Fındık kreması","Züber kakaolu","Kakaolu krema","Sucuk","Pastırma","Salam","Sosis","Jambon (hindi)","Füme et","Mısır gevreği","Yulaf ezmesi","Granola","Kahvaltılık sos","Acuka","Menemen harcı","Süt (çocuk devam)","Sütlü tatlı (puding)","Sütlaç","Kazandibi","Taze kaşar","Mozzarella","Parmesan","Cheddar","Örgü peyniri","Keçi peyniri"
  ]},
  { ad: "Fırın & Ekmek", renk: "#e0a84c", urunler: [
    "Ekmek","Tam buğday ekmeği","Çavdar ekmeği","Köy ekmeği","Lavaş","Pide","Simit","Poğaça","Açma","Bazlama","Yufka","Tost ekmeği","Hamburger ekmeği","Sandviç ekmeği","Galeta","Grissini","Kruton","Börek","Su böreği","Milföy","Pizza hamuru","Tortilla","Kek","Kurabiye","Pasta","Baklava","Ekşi maya ekmeği","Glutensiz ekmek"
  ]},
  { ad: "Et, Tavuk & Balık", renk: "#e46a6a", urunler: [
    "Tavuk","Kıyma","Tavuk göğsü","Tavuk but","Tavuk kanat","Bütün tavuk","Tavuk baget","Tavuk pirzola","Kuşbaşı et","Dana kıyma","Kuzu kıyma","Biftek","Antrikot","Bonfile","Kuzu pirzola","Kuzu incik","Dana incik","Kavurma","Köfte","Hazır köfte","Döner eti","Ciğer","Hindi","Balık","Hamsi","Levrek","Çipura","Somon","Palamut","İstavrit","Sardalya","Uskumru","Mezgit","Karides","Midye","Kalamar","Ton balığı (konserve)","Füme somon"
  ]},
  { ad: "Bakliyat & Temel Gıda", renk: "#c2884a", urunler: [
    "Makarna","Pirinç","Bulgur","Un","Şeker","Tuz","Mercimek","Kırmızı mercimek","Yeşil mercimek","Nohut","Kuru fasulye","Barbunya","Börülce","Pilavlık bulgur","Köftelik bulgur","Spagetti","Erişte","Şehriye","Arpa şehriye","Tel şehriye","Mantı","Kuskus","İrmik","Mısır unu","Nişasta","Pudra şekeri","Esmer şeker","Küp şeker","Kabartma tozu","Maya","Vanilin","Kakao","Kinoa","Chia tohumu","Yulaf","Lazanya","Noodle","Hazır çorba","Tarhana","Bulyon","Galeta unu","Panko","Basmati pirinç","Baldo pirinç","Osmancık pirinç","Kısırlık bulgur","Tahıllı un","Beyaz un","Tam buğday unu","Toz şeker","Kahverengi toz şeker"
  ]},
  { ad: "Yağ, Sos & Baharat", renk: "#f0c94a", urunler: [
    "Zeytinyağı","Sızma zeytinyağı","Riviera zeytinyağı","Ayçiçek yağı","Salça","Domates salçası","Biber salçası","Ketçap","Mayonez","Hardal","Sirke","Elma sirkesi","Nar ekşisi","Soya sosu","Acı sos","Barbekü sos","Pul biber","Karabiber","Kimyon","Kekik","Nane (kuru)","Toz biber","İsot","Sumak","Tarçın","Zerdeçal","Köri","Yenibahar","Defne yaprağı","Karanfil","Muskat","Çörek otu","Susam","Haşhaş","Kırmızı toz biber","Tuz (kaya)","Hazır sos","Pesto","Domates sosu","Konserve domates","Mısır yağı","Fındık yağı","Hindistancevizi yağı"
  ]},
  { ad: "Konserve & Hazır", renk: "#9b8ad6", urunler: [
    "Ton balığı","Mısır konservesi","Bezelye konservesi","Nohut konservesi","Fasulye konservesi","Turşu","Salatalık turşusu","Kornişon turşu","Közlenmiş biber","Zeytin ezmesi","Hazır yemek","Dondurulmuş pizza","Dondurulmuş patates","Dondurulmuş bezelye","Dondurulmuş sebze","Dondurulmuş mantı","Dondurulmuş börek","Dondurulmuş balık","Nugget","Schnitzel","Dondurma","Buz","Hazır pilav","Hazır makarna sosu","Hazır kek karışımı","Hazır puding","Hazır krem şanti","Jöle"
  ]},
  { ad: "İçecek", renk: "#4cc4c4", urunler: [
    "Su","Çay","Kahve","Türk kahvesi","Hazır kahve","Filtre kahve","Maden suyu","Meyve suyu","Portakal suyu","Kola","Gazoz","Limonata","Soğuk çay","Bitki çayı","Ihlamur","Adaçayı","Yeşil çay","Papatya çayı","Kuşburnu çayı","Şalgam","Boza","Sıcak çikolata","Salep","Enerji içeceği","Bira","Şarap","Rakı","Damacana su","Pet su (küçük)","Kahve kreması","Bitkisel süt","Badem sütü","Soda","Yulaf sütü"
  ]},
  { ad: "Atıştırmalık & Tatlı", renk: "#ee8bb5", urunler: [
    "Çikolata","Bisküvi","Cips","Kraker","Kuruyemiş","Fındık","Ceviz","Badem","Fıstık","Antep fıstığı","Kaju","Leblebi","Ay çekirdeği","Kabak çekirdeği","Kuru üzüm","Kuru kayısı","Kuru incir","Kuru dut","Lokum","Helva","Tahin helvası","Gofret","Kek (paket)","Sakız","Şekerleme","Jelibon","Patlamış mısır","Pestil","Köme","Pirinç patlağı","Protein bar","Müsli bar"
  ]},
  { ad: "Temizlik", renk: "#6fb3a0", urunler: [
    "Deterjan","Bulaşık deterjanı","Pril","Çamaşır deterjanı","Çamaşır deterjanı Persil","Çamaşır deterjanı Ariel","Domestos","Cif","Bulaşık makinesi tableti","Yumuşatıcı","Çamaşır suyu","Yüzey temizleyici","Cam sil","Kireç çözücü","Tuz ruhu","Sıvı sabun","Sünger","Bulaşık süngeri","Bez","Mikrofiber bez","Çöp poşeti","Büyük boy çöp poşeti","Orta boy çöp poşeti","Streç film","Alüminyum folyo","Pişirme kağıdı","Buzdolabı poşeti","Oda kokusu","Böcek ilacı","Makine temizleyici","Leke çıkarıcı","Eldiven","Mop","Kova","Arap sabunu","Sirke (temizlik)","Karbonat"
  ]},
  { ad: "Kağıt & Kişisel Bakım", renk: "#8aa1e6", urunler: [
    "Tuvalet kağıdı","Peçete","Günlük peçete","Havlu peçete","Kağıt havlu","Islak mendil","Kağıt mendil","Diş macunu","Diş fırçası","Şampuan","Saç kremi","Duş jeli","Sabun","Deodorant","Tıraş bıçağı","Tıraş köpüğü","Pamuk","Kulak çubuğu","Ped","Günlük ped","Tampon","Krem","El kremi","Güneş kremi","Diş ipi","Ağız gargarası","Makyaj temizleme","Tarak","Saç tokası","Tırnak makası","Yara bandı","Kolonya","Dezenfektan","Maske","Ağrı kesici","Vitamin"
  ]},
  { ad: "Bebek & Evcil Hayvan", renk: "#f2a65a", urunler: [
    "Bebek bezi","Bebek maması","Bebek ıslak mendili","Bebek şampuanı","Pişik kremi","Biberon","Emzik","Mama (kavanoz)","Kedi maması","Miro'ya mama","Köpek maması","Kedi kumu","Konserve kedi maması","Kuş yemi","Balık yemi","Ödül maması"
  ]},
  { ad: "Ev & Diğer", renk: "#a0a0b8", urunler: [
    "Pil","Ampul","Çakmak","Kibrit","Mum","Bant","Yapıştırıcı","Kalem","Defter","Kağıt bardak","Kağıt tabak","Plastik çatal","Pipet","Doğum günü mumu","Poşet (alışveriş)","Termos","Saklama kabı","Kürdan","Şarj kablosu","Ekmek kesme bıçağı","Ateş başlatıcı","Mangal kömürü"
  ]}
];

// Genel bir ürüne dokununca "hangisi?" diye sorulacak cinsler/markalar.
// Evde kullanıldıkça kendi yazdıklarınız da buraya otomatik eklenir.
window.VARYANT = {
  "Peynir": ["Beyaz peynir","Kaşar peyniri","Lor peyniri","Tipi peynir","Tulum peyniri","Ezine peyniri","Labne","Hellim"],
  "Deterjan": ["Çamaşır deterjanı Persil","Çamaşır deterjanı Ariel","Pril","Bulaşık makinesi tableti","Yumuşatıcı","Domestos","Cif","Çamaşır suyu"],
  "Zeytinyağı": ["Sızma zeytinyağı","Riviera zeytinyağı","Natürel zeytinyağı"],
  "Pirinç": ["Basmati pirinç","Baldo pirinç","Osmancık pirinç"],
  "Bulgur": ["Pilavlık bulgur","Kısırlık bulgur","Köftelik bulgur"],
  "Un": ["Beyaz un","Tahıllı un","Tam buğday unu","Mısır unu","Galeta unu"],
  "Şeker": ["Toz şeker","Kahverengi toz şeker","Küp şeker","Pudra şekeri"],
  "Peçete": ["Günlük peçete","Havlu peçete","Kağıt havlu","Islak mendil"],
  "Çöp poşeti": ["Büyük boy çöp poşeti","Orta boy çöp poşeti","Küçük çöp poşeti"],
  "Zeytin": ["Siyah zeytin","Yeşil zeytin","Kırma zeytin"],
  "Kahve": ["Türk kahvesi","Filtre kahve","Hazır kahve"],
  "Sabun": ["Sıvı sabun","Sabun","Arap sabunu"],
  "Kakaolu krema": ["Züber kakaolu","Fındık kreması"],
  "Mama": ["Miro'ya mama","Kedi maması","Köpek maması","Bebek maması"]
};
