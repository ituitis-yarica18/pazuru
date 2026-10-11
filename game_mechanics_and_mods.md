# Bulmaca Oyunu — Oynanış ve Mod Tasarım Dokümanı (GDD)

Bu doküman, 6 farklı bulmaca türünden oluşan mantık oyununun **Kampanya (Campaign)** ve
**Günlük Görev (Daily Challenge)** modlarının mekaniklerini, ilerleme yapılarını ve
kullanıcı deneyimi (UX) akışlarını detaylandırmaktadır.

---

## 1. Genel Bakış ve Oyun Yapısı

Oyun, birbirinden farklı kurallara ve dinamiklere sahip **6 ana bulmaca türünü** içerir:
Futoshiki, Kakuro, KenKen, Slitherlink, Nurikabe, Hashiwokakero.

Oyuncuya **yalnızca iki oynanış modu** sunulur:

1. **Kampanya Modu:** Tür bazlı, bağımsız ve kademeli seviye ilerlemesi.
2. **Günlük Görev Modu:** Takvim tabanlı, serbest sıralı ve günlük güncellenen içerik akışı.

Her iki modda da bölüm bitirmek **coin** kazandırır; coin'ler üç kademeli ipucu sisteminde
harcanır (bkz. bölüm 5).

> **Serbest oyun yoktur.** Oyuncu "rastgele bir bulmaca üret" diyemez; her bulmacaya ya bir
> kampanya seviyesi ya da bir günlük görev üzerinden girilir. Üst gezinme barı da yalnızca
> bu iki modu taşır. Oyun sayfasına doğrudan (modsuz) girilirse yönlendirme ekranı çıkar.

---

## 2. Statik İçerik İlkesi (Tüm Tasarımın Temeli)

**Kural:** Aynı kampanya seviyesi ve aynı günün bulmacası, **her oyuncuda ve her cihazda
birebir aynıdır**. 4. günün Kakuro'su kimde açılırsa açılsın aynı tahtadır.

Bunun için:

* **Her bulmaca bir tohumdan doğar.** Her `(tür, seviye)` ve `(tür, tarih)` çifti tek bir
  **tohum** üretir (ör. `pazuru:daily:kakuro:2026-08-14`). Tohum, üreteci deterministik kılar.
  *Uygulamada:* kampanya seviyeleri bu tohumlarla **önceden** üretilip `assets/levels/`
  altına yazıldı (anında açılsınlar diye); günlük görev açılışta üretilmeye devam ediyor.
  Kural değişmedi — aynı seviye her yerde aynı tahtayı verir.
* **Rastgelelik tek bir kaynaktan akar.** Üreteçler `Math.random` çağırmaz; hepsi
  `Pazuru.random` üzerinden çalışır (mulberry32 + metin karması). Aynı tohum → aynı dizi.
* **Hiçbir üretim kararı saate bağlı değildir.** Deneme sınırları milisaniye değil **sayaç**
  cinsindendir. Yavaş bir bilgisayarda üretim daha uzun sürer ama **aynı** bulmacayı verir.
  Kakuro'nun büyük ızgaralarda kullandığı dilimli üretimde dilim boyu yalnızca "ne zaman
  ara verileceğini" belirler; hamle sırasını değiştirmez.
* **Doğrulanabilir.** `node tools/fingerprint.js` içeriğin özetini yazdırır. İki farklı
  bilgisayarda çalıştırılıp son satırdaki **TOPLAM ÖZET** karşılaştırılarak içeriğin aynı
  olduğu kanıtlanabilir.

Cihaza özel olan tek şey **ilerlemedir** (hangi seviyeler bitti, süreler); o da yerel olarak
tutulur ve içeriği etkilemez.

---

## 3. Mod 1: Kampanya Modu

**Amaç:** Oyuncunun her bulmaca türünde kendi hızında uzmanlaşmasını ve seviye bazlı
bağımsız bir ilerleme kaydetmesini sağlamak.

### 3.1 Bağımsız İlerleme Yolları

* **6 Ayrı Yol:** Her bulmaca türü tamamen bağımsız bir seviye haritasına sahiptir.
  Her yol **100 seviyedir**.
* **Serbest Geçiş:** Oyuncu dilediği türün seviyelerini oynayabilir. Futoshiki'de 5. seviyede
  olup KenKen'de 12. seviyede olmak mümkündür; bir türdeki durum diğerlerini etkilemez.
* **Tür İçi Çizgisel İlerleme:** Seviye 1 daima açıktır; seviye N, N−1 tamamlanınca açılır.
* Tamamlanan seviyeler istendiğinde tekrar oynanabilir. Süre yalnızca **iyileştirildiğinde**
  güncellenir.
* **Yolun sonu:** 100. seviye de bitince ana menüdeki satır "Tamamlandı 🏁" gösterir ve
  kampanya ekranına gider (sıradaki seviye diye bitmiş bölümü yeniden açmaz). Kazanma
  kutusu ve kampanya ekranı yeni bölümlerin sonraki güncellemede geleceğini yazar.

### 3.2 Zorluk Eğrisi — "Giderek Zorlaşır"

Merdiven hiçbir noktada geriye düşmez:

* **Izgara boyu hiç küçülmez.** (4×4 → 5×5 → 6×6 → 7×7 gibi, türe göre değişir.)
* **Aynı boyut içinde zorluk yükselir:** kolay → orta → zor.
* **"Kolay" yalnızca en küçük ızgarada bulunur** ve öğretici basamak görevi görür. Sonraki
  boyutlar doğrudan **orta**'dan başlar — böylece "4×4 zor bitti, şimdi 5×5 kolay" gibi bir
  geri düşüş yaşanmaz.

Merdiven, türün boyut listesinden türeyen **basamaklara** bölünür: k boyut → 3 + 2(k−1)
basamak. 100 seviye bu basamaklara eşit dağıtılır.

| Tür | Boyutlar | Basamak | Basamak başına |
| :--- | :--- | ---: | ---: |
| Futoshiki | 4–8 | 11 | 9–10 seviye |
| Kakuro | 8–12 | 11 | 9–10 seviye |
| KenKen | 4–8 | 11 | 9–10 seviye |
| Slitherlink | 5–10 | 13 | 7–8 seviye |
| Nurikabe | 5–10 | 13 | 7–8 seviye |
| Hashiwokakero | 7–11 | 11 | 9–10 seviye |

Örnek (Futoshiki, 100 seviye):

```
4×4 Kolay ×10 → 4×4 Orta ×9 → 4×4 Zor ×9
              → 5×5 Orta ×9 → 5×5 Zor ×9
              → 6×6 Orta ×9 → 6×6 Zor ×9
              → 7×7 Orta ×9 → 7×7 Zor ×9
              → 8×8 Orta ×9 → 8×8 Zor ×9
```

İlk seviye daima **en küçük ızgara + kolay**, son seviye daima **en büyük ızgara + zor**.

> Boyut listeleri 100 seviye için genişletildi. Üç boyutla basamak sayısı 7'de kalıyordu
> ve arka arkaya 14 seviye birebir aynı tarifeye düşüyordu — merdiven düzleşiyordu.
> Eklenen ara boyutların hepsi üretim süresi ölçülerek seçildi; Kakuro 13×13'te tek
> çözümlü bulmaca üretilemediği için tavan 12'de kaldı.

---

## 4. Mod 2: Günlük Görev Modu

**Amaç:** Oyuncuya her gün taze içerik sunarak düzenli oynanış alışkanlığı oluşturmak.

### 4.1 Takvim ve Tarih Kısıtlamaları

* **Aylık Takvim Görünümü:** Ayın günleri ızgara hâlinde listelenir; her gün hücresinde
  6 nokta o günün kaç bulmacasının çözüldüğünü gösterir.
* **Erişim Kuralları:**
  * 🟢 **Geçmiş Tarihler:** Dilediği zaman açılıp oynanabilir (ay sınırı yoktur; önceki
    aylara da geri gidilebilir).
  * 🟡 **Bugün:** Günün 6 bulmacası aktiftir.
  * 🔴 **Gelecek Tarihler:** Kesinlikle kilitlidir; önceden erişilemez.

### 4.2 Günlük İçerik Akışı

* **Günün Seti (6 Bulmaca):** Her gün için 6 türün her birinden **1 adet** bulmaca açılır.
* **Serbest Oynanış Sırası:** O güne ait 6 bulmaca **istenen sırayla** çözülebilir.
* **Gün Tamamlama:** 6'sı da çözülünce gün takvimde "Tamamlandı" işaretlenir. Kısmi
  tamamlamalar korunur; kalan bulmacalar gün geçse de geçmiş tarih üzerinden bitirilebilir.
* **Seri (Streak):** Bugünden geriye doğru kesintisiz tamamlanan gün sayısı gösterilir.

### 4.3 Günlük Zorluk Kuralı — "3 Zor / 3 Orta"

Her gün, 6 türden **rastgele 3'ü ZOR**, kalan **3'ü ORTA** zorlukta gelir. Günlük görevlerde
**kolay seviye bulunmaz**.

* Hangi üçünün zor olacağı **tamamen rastgeledir** — ama tarihten türetilen bağımsız bir
  üreticiyle karıldığı için **her cihazda aynıdır**. (Ölçüm: 30 günde 17 farklı "zor üçlüsü".)
* Izgara boyu ayrıca ay gününe ve türe göre döner; böylece günün 6 bulmacası birbirinin
  aynısı olmaz.


---

## 5. Coin ve Ekonomi Sistemi

### 5.1 Coin Kazanma

| Kaynak | Miktar |
| :--- | :--- |
| Kampanyada bir seviye tamamlama | **10 coin** |
| Günlük görevde bir bulmaca çözme | **10 coin** |
| Günün 6 bulmacasının tamamını bitirme | **+60 coin bonus** |
| **Tam bir günlük görev günü** | **120 coin** (6 × 10 + 60) |
| Yeni oyuncu başlangıç bakiyesi | 100 coin |

**Ödüller yalnızca bir bölümün İLK bitirilişinde verilir.** Tamamlanmış bir seviyeyi
tekrar oynamak coin üretmez — aksi hâlde kolay bir seviye döngüye alınıp sınırsız coin
basılabilirdi. Tekrar oynandığında kazanma ekranı bunu açıkça yazar.

### 5.2 Reklam ile 2× Kazanç — v1.0'da yok

Seviye sonu ekranında bir zamanlar **"📺 Reklam İzle (2× Kazanç)"** düğmesi vardı. Reklam
entegrasyonu hiç yapılmadı: düğme 1,2 sn "oynatılıyor" gösterip ödülü ikinci kez veriyordu,
yani oyuncuya **izlemediği bir reklam karşılığı** ödeme yapıyordu.

Mağazaya giden bir derlemede bu Google Play'in "Yanıltıcı Davranış" politikasına girdiği
için düğme v1.0'da kaldırıldı. Ekonominin geri kalanı değişmedi; yalnızca 2× yolu kapandı.

Geri geleceği zaman doğru sıra şudur: AdMob (ya da başka bir ağ) hesabı ve ödüllü reklam
birimi → `@capacitor-community/admob` → `AD_ID` izni → GDPR/UMP onay akışı → `app-ads.txt`
→ gizlilik politikasına reklam bölümü. Ödülü veren yer **SDK'nın tamamlanma geri çağrısı**
olmalı, `setTimeout` değil.

### 5.3 Coin Harcama — Üç Kademeli İpucu

Eski "İpucu ver" ve "Kontrol et" düğmeleri kaldırıldı. Yerlerine tahtanın altında bir
**ipucu dükkânı** var:

| # | İpucu | Fiyat | Ne yapar |
| :-- | :--- | :--- | :--- |
| 1 | 🎲 **Rastgele kare göster** | 10 🪙 | Tahtadaki doğru bir kareyi/kenarı açar |
| 2 | ✓ **Şu anki durumu kontrol et** | 20 🪙 | Kaç doğru, kaç yanlış, kaç boş — sayısal döküm |
| 3 | 🎯 **Seçili yeri göster** | 30 🪙 | Oyuncunun gösterdiği hücrenin/kenarın doğrusunu açar |

Üçüncü kademe **"önce bas, sonra tahtada yeri tıkla"** şeklinde çalışır. Düğmeye basınca
tahta hedef seçme moduna girer (imleç artı olur); coin **ancak geçerli bir hedef
tıklandığında** düşer. Zaten doğru olan bir yer seçilirse uyarı verilir ve coin harcanmaz.
Bu, yanlışlıkla coin yakılmasını engeller.

Bakiye yetmiyorsa düğme sönük görünür ve basıldığında ne kadar gerektiğini söyler.
İpucuyla açılan hücreler kilitlenir ve "ipuçsuz bitirme" rozetini düşürür.

---

## 6. Arayüz Düzeni

### 6.1 Kurallar Modalı ("i" düğmesi)

Tahtanın yanında sabit duran "Nasıl oynanır / Taktikler / Klavye" metin blokları kaldırıldı.
Yerine araç sırasında **ℹ️ Kurallar** düğmesi var; basıldığında ilgili türün kurallarını,
taktiklerini ve kontrollerini gösteren bir modal açılır.

Bir tür **ilk kez** açıldığında modal kendiliğinden gelir, böylece oyuncu kuralları görmeden
tahtayla baş başa kalmaz. Görüldüğü bilgisi cihazda saklanır.

Kakuro ve KenKen'in yan panelleri kaldırılmadı: onlar kural metni değil, oynarken çalışan
**canlı yardımcılardır** (seçili bloğun olası kombinasyonları / seçili kafesin rakam kümeleri)
ve ücretsizdir — cevabı değil, olasılıkları gösterirler.

### 6.2 Araç Sırası

Üstteki ayrı kontrol barı tamamen kaldırıldı. Tüm oyun araçları tahtanın altında tek bir
sırada toplandı:

```
[↶ Geri al] [↷ İleri] [⏸ Duraklat] [🗑️ Baştan] [ℹ️ Kurallar]
              ┌─────────── İpucu dükkânı ───────────┐   🪙 bakiye
              [🎲 10] [✓ 20] [🎯 30]
```

**🗑️ Baştan** artık burada; işlevi tahtadaki tüm hamleleri temizlemektir (bulmaca sabit
kaldığı için "yeni oyun" diye bir şey yoktur).

Coin bakiyesi hem sayfa başlığında hem ipucu dükkânının üstünde görünür ve anında güncellenir.

### 6.3 Ekranda Olmayanlar (bilinçli sadelik)

Ekran kalabalığı yaratan ve oyuncunun tahtadan kopmasına yol açan bileşenler kaldırıldı:

* **"Çözümü göster" yok.** Pes etme düğmesi bulunmuyor; oyuncu takıldığında ipucu dükkânını
  kullanır ya da bölümü bırakır. Bu, coin ekonomisinin de tek anlamlı çıkış yolu olmasını sağlar.
* **Aday/olası değer panelleri yok.** Kakuro'nun kombinasyon listesi ve KenKen'in kafes
  kümeleri kaldırıldı — bu bilgiyi isteyen oyuncu ücretli ipucu alır.
* **Üst istatistik satırı yok.** "Kalan hücre", "ipucu sayısı" ve "en iyi süre" göstergeleri
  kaldırıldı. Süreler zaten ilerleme kaydında tutuluyor ve seviye/gün ekranlarında görünüyor.

### 6.4 Süre Göstergesi

İstatistik satırı kalkınca yalnız kalan süre, üst barda yer kaplamak yerine **tahtanın sağ
üst köşesine** minimal bir çip olarak taşındı. Sessiz durur, gözü yormaz, ama tahtadan
ayrılmadan görülebilir.

---

## 7. Modlar Arası Karşılaştırma

| Özellik | Kampanya Modu | Günlük Görev Modu |
| :--- | :--- | :--- |
| **İlerleme Yapısı** | 6 tür için 6 ayrı bağımsız yol, her biri 100 seviye | Takvim tabanlı günlük içerik seti |
| **Oynanış Sırası** | Tür içi sıralı (Seviye 1 ➔ 2 ➔ 3) | Gün içindeki 6 bulmaca serbest sırayla |
| **Bağımsızlık** | Türler kesişmez (A'da Lvl 5, C'de Lvl 10) | Her güne 6 türden 1'er bulmaca |
| **Zorluk** | Giderek artar; kolay yalnızca en küçük ızgarada | Her gün 3 zor + 3 orta, rastgele dağılım |
| **Erişim Kısıtı** | Tür içi kilit açma (seviye tamamlandıkça) | Gelecek kilitli, geçmiş açık |
| **Odak** | Beceri geliştirme ve seviye bitirme | Günlük pratik ve alışkanlık |

---

## 8. UX Akışları

### 8.1 Kampanya

```
Ana sayfa → Kampanya → (tür seçimi yok, 6 yol alt alta)
          → Seviye ızgarası: ✓ tamamlandı · ▶ sıradaki · 🔒 kilitli
          → Seviyeye tıkla → oyun sayfası (üstte "Kampanya · Seviye 7 / 30" şeridi)
          → Çöz → kazanma kutusu: "Seviye 8 ▶" veya "Seviyeler"
```

Seviye rozetlerinde küçük etiket bulmacanın künyesidir: `5K` = 5×5 Kolay, `7Z` = 7×7 Zor.

### 8.2 Günlük Görev

```
Ana sayfa → Günlük Görev → aylık takvim + seçili günün paneli
          → Panelde 6 tür listelenir (○ çözülmedi / ✓ süre)
          → Türe tıkla → oyun sayfası (üstte "Günlük Görev · 14 Ağustos 2026" şeridi)
          → Çöz → kazanma kutusu: "Günün diğer bulmacaları" veya "Gün tamamlandı 🏁"
```

### 8.3 Oyun Sayfası

Ekranda yalnızca tahta, süre çipi, araç sırası ve ipucu dükkânı vardır. Boyut/zorluk seçimi,
"yeni oyun", "çözümü göster", aday değer panelleri ve üst istatistik satırı bulunmaz.

Araç sırasında bulunanlar: geri al/ileri, duraklat, **Baştan** (tahtayı temizler) ve
**ℹ️ Kurallar**. Altında coin ile çalışan üç kademeli ipucu dükkânı yer alır.

Kazanma ekranı sırasıyla şunları gösterir: süre, bölüm künyesi, kazanılan coin dökümü ve
ilerleme bağlantısı (sonraki seviye / günün diğer bulmacaları). Türün son bölümünde
"sonraki seviye" yerine yeni bölümlerin geleceğini söyleyen bir not çıkar.

## 9. Kayıt Yapısı

Oyuncuya ait saklanan tek şey ilerlemedir (bulmaca içeriği ya tohumdan türer ya da
`assets/levels/` altındaki hazır dosyalardan gelir):

```
pazuru.progress.campaign   { futoshiki: { "7": {time, hints, at} }, ... }
pazuru.progress.daily      { "2026-08-14": { kakuro: {time, hints}, ... } }
pazuru.<tür>.state:c7      yarım kalan kampanya tahtası (seviye başına ayrı)
pazuru.<tür>.state:d2026-08-14   yarım kalan günlük tahta (gün başına ayrı)
pazuru.wallet              { coins, earned, spent }
pazuru.rules.seen          kural modalının hangi türlerde gösterildiği
```

Yarım bırakılan tahta mod ve bölüm bazında ayrı tutulur; kampanyada 7. seviyeyi yarım
bırakıp günlük göreve geçmek ilerlemeyi bozmaz.
