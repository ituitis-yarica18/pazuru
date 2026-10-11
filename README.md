# Pazuru

Tarayıcıda oynanan mantık bulmacaları koleksiyonu. Kurulum, paket veya derleme adımı yok —
`index.html` dosyasını çift tıklamak yeterli (`file://` üzerinden de çalışır).

## Çalıştırma

```
index.html            → ana sayfa (iki mod)
campaign.html         → kampanya: 6 tür × 100 seviye
daily.html            → günlük görev takvimi
games/<oyun>/         → oyun sayfaları (yalnızca mod bağlantılarından açılır)
```

> Oyun sayfalarına doğrudan girilmez; kampanya/günlük bağlantıları sorgu parametresi
> kullanır (`...?mode=campaign&level=7`). Modsuz açılan bir oyun sayfası yönlendirme
> ekranı gösterir.

İçeriğin her cihazda aynı olduğunu doğrulamak için:

```
node tools/fingerprint.js            # kampanya + bugünün seti
node tools/fingerprint.js 2026-08-14 # belirli bir gün
```

Son satırdaki **TOPLAM ÖZET** iki bilgisayarda aynıysa bulmacalar birebir aynıdır.

İstersen basit bir sunucuyla da açabilirsin:

```
npx serve .
# ya da
python -m http.server 8000
```

## Durum

| # | Oyun          | Durum       |
|---|---------------|-------------|
| 1 | Futoshiki     | Oynanabilir |
| 2 | Kakuro        | Oynanabilir |
| 3 | KenKen        | Oynanabilir |
| 4 | Slitherlink   | Oynanabilir |
| 5 | Nurikabe      | Oynanabilir |
| 6 | Hashiwokakero | Oynanabilir |

Altı tür de hazır ve **Kampanya** ile **Günlük Görev** modları altında tek bir oyunda
birleşti. Web sürümünün yanında bir **Android kabuğu** da var (Capacitor): kurulum, durum
ve kalan işler `mobile/kurulum.md` içinde, yol haritası `TODO.md` içinde.

Her tür `games/<tür-adı>/` klasöründe kendi kodunu taşır; ortak `assets/` katmanı
(tema, `Pazuru.store`, `Pazuru.Stopwatch`, tohumlu rastgelelik, ilerleme ve oturum)
üstlerinde durur. Tür kataloğu tek dosyadadır: `assets/js/games.js`.

## Oynanış modları

Oyuncuya iki mod sunulur; **serbest (rastgele) oyun yoktur**. Üst bar yalnızca bu ikisini
taşır, her bulmacaya biri üzerinden girilir.

### Kampanya

Her tür için **birbirinden bağımsız 100 seviyelik bir yol**. Bir türdeki ilerleme diğerlerini
etkilemez; tür içinde seviyeler sırayla açılır (seviye N, N−1 tamamlanınca).

Zorluk eğrisi hiçbir yerde geriye düşmez: ızgara boyu hiç küçülmez, aynı boyut içinde
kolay → orta → zor yükselir ve **"kolay" yalnızca en küçük ızgarada** öğretici basamak olarak
bulunur — sonraki boyutlar doğrudan **orta**'dan başlar. Böylece "4×4 zor bitti, şimdi
5×5 kolay" geri düşüşü yaşanmaz. İlk seviye en küçük + kolay, son seviye en büyük + zor.

Merdiven **11–13 basamaktan** oluşur (türün boyut listesi kadar: k boyut → 3 + 2(k−1)
basamak) ve 100 seviye bunlara eşit bölünür, yani her **7–10 seviyede** bir tarife değişir.

Tamamlanan seviyeler tekrar oynanabilir; süre yalnızca iyileştirildiğinde güncellenir.
Bir türün 100 seviyesi de bitince ana menüdeki satır "Tamamlandı 🏁" olur ve kampanya
ekranına gider; kazanma kutusu da yeni bölümlerin bir sonraki güncellemede geleceğini yazar.

### Günlük görev

Takvim görünümü. Her gün **6 türden birer bulmaca** açılır ve istenen sırayla çözülür.

**Zorluk kuralı:** her gün 6 türden **rastgele 3'ü zor, 3'ü orta** olur; günlük görevlerde
kolay seviye bulunmaz. Hangi üçünün zor olacağı tarihten türetilen bağımsız bir üreticiyle
karılır — rastgeledir ama her cihazda aynıdır (ölçüm: 30 günde 17 farklı "zor üçlüsü").
Izgara boyu ayrıca ay gününe ve türe göre döner ki günün 6 bulmacası birbirine benzemesin.

Geçmiş günler açık kalır (yarım gün sonradan tamamlanabilir), gelecek günler kilitlidir.
Kesintisiz tamamlanan gün sayısı seri olarak gösterilir.

## Bulmacalar neden her cihazda aynı

Bu, tasarımın temel kuralı: **aynı seviye ve aynı gün, hangi bilgisayarda açılırsa açılsın
birebir aynı tahtayı verir.** Kural iki ayrı yolla tutulur:

- **Kampanya seviyeleri hazır dosyalarda durur.** `assets/levels/<tür>.js` içinde 100 seviyenin
  tahtası yazılı; oyun açılırken üretim yapılmaz, dosyadan okunur. Böylece seviye anında açılır
  ve tüm oyuncular aynı tahtayı görür. Dosyaları `mobile/build-levels.mjs` üretir
  (`npm run levels`) ve üretim aşağıdaki tohum kurallarına uyduğu için çıktı deterministiktir —
  betik yeniden çalıştırıldığında aynı seviyeler çıkar.
- **Günlük görev üretilmeye devam eder.** Günün bulmacası tarihten türeyen tohumla, açılışta
  hesaplanır; önceden yazılamaz çünkü her gün yenidir.

Üretimin (hem çevrimdışı hem günlük) aynılığı şuna dayanır:

1. **Tohum.** Her `(tür, seviye)` ve `(tür, tarih)` çifti tek bir tohuma karşılık gelir
   (ör. `pazuru:daily:kakuro:2026-08-14`).
2. **Tek rastgelelik kaynağı.** Üreteçler `Math.random` çağırmaz; hepsi `Pazuru.random`
   üzerinden çalışır (`assets/js/rng.js`, mulberry32 + metin karması). Aynı tohum → aynı dizi.
3. **Saat yok, sayaç var.** Üretim sınırları milisaniye değil **deneme/hamle sayısı**
   cinsindendir. Yavaş bir bilgisayar daha uzun sürer ama **aynı** bulmacayı bulur.
   (Bu, ilk sürümdeki gerçek bir kusurdu: saat bütçeli döngüler yavaş makinede farklı
   bulmaca üretirdi.)
4. **Sıralamalar tam.** Karşılaştırıcılar eşitlik durumunu da kırar, böylece sonuç motorun
   `sort` kararlılığına bağlı kalmaz.
5. **Dilimleme zararsız.** Kakuro büyük ızgarada üretimi parçalara böler; dilim boyu yalnızca
   ne zaman ara verileceğini belirler, hamle sırasını değil. Test edildi: 1 ms, 3 ms, 40 ms ve
   5000 ms dilimlerle ve senkron üretimle sonuç aynı.

Cihaza özel olan tek şey ilerlemedir (hangi seviyeler bitti, süreler) ve o da içeriği etkilemez.

> **Tipli dizi tuzağı.** Tahtalar `Int8Array`/`Int32Array` taşır ve düz `JSON.stringify` bunları
> `{"0":1,"1":2,…}` biçiminde bir nesneye çevirir; geri yüklenince `.length` ve dizi davranışı
> kaybolur, bulmaca **çözülemez** hâle gelir. Seviye dosyaları bu yüzden tipli dizileri
> `{__ta, d}` olarak sarar, `assets/js/leveldata.js` geri açar. İki tarafı `JSON.stringify` ile
> karşılaştırmak bu bozulmayı göstermez — string aynı çıkar, yalnızca tip değişir.

`tools/fingerprint.js` bunu doğrular: kampanya seviyelerinin ve günün setinin özetlerini
yazdırır, son satırdaki toplam özet iki makinede karşılaştırılabilir. İki kaynağı ayrı ayrı
okur — kampanyayı `assets/levels/` dosyalarından, günlüğü üreterek — çünkü oyun da öyle
yapıyor; kampanya için üreteci çağırmak oyunun göstermediği bir tahtayı ölçerdi.

### Mod bağlantısı

Oyun sayfaları moda URL ile girer:

```
games/futoshiki/index.html?mode=campaign&level=7
games/kakuro/index.html?mode=daily&date=2026-08-14
```

`assets/js/session.js` adresi çözer, tohumu kurar, bilgi barının metnini yazar ve bitişte
ilerlemeyi kaydeder. Sayfanın hangi türe ait olduğu `<body data-game="...">` ile işaretlenir.
Mod bilgisi yoksa yönlendirme ekranı basar ve `game.js` hiç kurulmaz.
Bulmaca sabit olduğu için sayfada boyut/zorluk seçimi ya da "yeni oyun" yoktur — "Baştan"
aynı bulmacayı sıfırlar.

Ölçülen açılış süreleri (Android emülatörü, Pixel 7 / API 34): kampanya seviyeleri hazır
dosyadan geldiği için 176–322 ms — üretim beklemesi yok. Bu seviyeler anlık üretilirken en
yavaşı (12×12 Kakuro) 1,6 sn sürüyordu. Günün 6'lı seti hâlâ üretiliyor: toplam 33 ms – 0,4 sn.

## Coin ekonomisi ve ipuçları

Her iki modda da bölüm bitirmek coin kazandırır; coin'ler ipucu almak için harcanır.

**Kazanma**

| Kaynak | Miktar |
| :--- | :--- |
| Kampanyada seviye tamamlama | 10 🪙 |
| Günlük görevde bulmaca çözme | 10 🪙 |
| Günün 6'sını da bitirme | +60 🪙 bonus (gün toplamı 120) |
| Yeni oyuncu başlangıcı | 100 🪙 |

Ödüller yalnızca **ilk bitirişte** verilir; tamamlanmış bir bölümü tekrar oynamak coin
üretmez (yoksa kolay bir seviye döngüye alınıp sınırsız coin basılabilirdi).

> Seviye sonu ekranında bir zamanlar **📺 Reklam İzle (2× Kazanç)** düğmesi vardı. Reklam
> entegrasyonu hiç yapılmadı; düğme 1,2 sn bekleyip ödülü ikinci kez veriyordu, yani
> izlenmemiş bir reklam karşılığı ödeme yapıyordu. Mağazaya giden bir derlemede bu
> "yanıltıcı davranış" sayıldığı için v1.0'da kaldırıldı. Geri gelecekse ödülü veren yer
> gerçek bir reklam SDK'sının tamamlanma geri çağrısı olmalı.

**Harcama — üç kademeli ipucu**

| İpucu | Fiyat | Ne yapar |
| :--- | :--- | :--- |
| 🎲 Rastgele kare göster | 10 🪙 | Doğru bir kareyi/kenarı açar |
| ✓ Şu anki durumu kontrol et | 20 🪙 | Kaç doğru, kaç yanlış, kaç boş |
| 🎯 Seçili yeri göster | 30 🪙 | Gösterilen yerin doğrusunu açar |

Üçüncü kademe "önce bas, sonra tahtada yeri tıkla" şeklinde çalışır: coin ancak geçerli bir
hedef seçilince düşer, yanlışlıkla harcama olmaz. Her tür kendi tahta anlamını bilir ve
`hints.js`'e yalnızca dört kanca verir (`playable`, `revealRandom`, `status`, `revealAt`).

Eski ücretsiz "İpucu ver" ve "Kontrol et" düğmeleri kaldırıldı.

## Ana menü

`index.html` sade tutuldu — anlatım metni yok, dört bileşen var:

```
🪙 170                                    [ 🎨 ] [ ⚙ ]   ← coin · tema · ayarlar
        ┌───────────────────────┐
        │      23 Ağustos       │
        │   ★  Günlük Görev     │                        ← günlük görev kartı
        │  [       Oyna       ] │
        │      0 / 6 çözüldü    │
        └───────────────────────┘
               Pazuru                                    ← marka
              Kampanya                                   ← başlık, düğme değil
   Futoshiki                  Seviye 4
   Kakuro                     Seviye 5                   ← yalnızca kalınan seviye
   ...
```

**Oyna** doğrudan günün altı bulmacası ekranına (`daily.html`) gider.
**Kampanya** altında altı tür açılıp kapanmadan, hep görünür durur; satırda açıklama yok,
yalnızca o türde kalınan seviye yazar ve tıklayınca o seviye açılır.

Toplam seviye sayısı hiçbir yerde yazmaz — ne ana menüde ("33 / 180"), ne bilgi barında
("Seviye 7/30"), ne kampanya ekranında. Merdivenin bir tavanı varmış gibi görünmemesi
istendi; oyuncu yalnızca kaçıncı seviyede olduğunu görür.

Kampanya merdiveninin tamamı burada listelenmez — geçmiş bölümlere dönmek oyun
içindeki **▦ Bölümler** kutusundan yapılır (`assets/js/levels.js`), o da yalnızca
kampanya modunda görünür.

### Tema

🎨 düğmesi koyu ve açık tema arasında geçirir; seçim `pazuru.theme` altında saklanır
ve bütün sayfalarda geçerli olur. Seçim yapılmadıysa cihazın `prefers-color-scheme`
tercihi izlenir ve değişirse takip edilir.

Kural: **CSS'te hiçbir yerde ham renk yazılmaz.** Koyu palet `:root`'ta, açık palet
`:root[data-theme="light"]` içinde; oyun tahtalarının renkleri de aynı yerde
(`--b-*` tokenleri) — tema düğmesi tahtaları da çevirmek zorunda olduğu için.
`assets/js/theme.js` gövdeden önce, `<head>` içinde yüklenir: seçim ilk boyamadan
sonra uygulanırsa her sayfa geçişinde bir yanıp sönme görünüyordu.

Nurikabe'de rol tersine döner — "deniz" boyanan taraftır, yani açık temada da koyu
kalır. Bu yüzden ipucu pulu açık temada maviye alındı: koyu temada pul beyaz, deniz
siyahken ayrım netti; açık temada ikisi de slate tonuna düşüyordu.

## Arayüz düzeni

Oyun ekranı **telefon önce** tasarlandı ve tek ekrana sığar — hiçbir cihazda dikey
kaydırma yoktur. Düzen yatay şeritlerden oluşur:

```
[⌂]  🪙 100                                         0:42     ← durum çubuğu
┌────────────────────────────────────────────────────┬───┐
│ 7×7 Zor · 5 Ağustos                                │ ℹ️ │   ← bilgi barı
└────────────────────────────────────────────────────┴───┘
[ < ] [ ⧄ ] [ ⊠ ] [ ⌐ ] [ ▨ ] [ o–o ]                        ← yalnızca günlük görevde
                    [ tahta ]                                ← kalan tüm alan
   [1] [2] [3] [4] [5]                                       ← sayı klavyesi: yalnızca
   [6] [7] [8] [9] [⌫]                                          sayı giren türlerde
   [✏️]  [↶]  [↷]  [⏸]  [🗑️]                                  ← kısayollar (satırı doldurur)
      [🎲 10]      [✓ 20]      [🎯 30]                        ← ipucu dükkânı
      Rastgele   Kontrol Et  Seçileni Göster
```

Tahta, diğer şeritlerden artan alanı kaplar ve hem genişliğe hem yüksekliğe göre
ölçülür; dar bir telefonda sınırlayan boyut çoğu zaman yüksekliktir. Yükseklik
`svh` ile ölçülüyor, `dvh` ile değil — `dvh` görünür alan değişince küçülüp tahtayı
yeniden boyutlandırıyordu.

Şeritler `flex: 0 0 auto`, tahtanın kutusu `flex: 1 1 auto; min-height: 0`. Bu yüzden
araya yeni bir şerit (sayı klavyesi gibi) girdiğinde tahta kendiliğinden küçülür ve
"kaydırma yok" kuralı elle ayar gerektirmeden korunur.

### Sayı klavyesi

Sayı giren türlerde (Kakuro, KenKen, Futoshiki) tahtanın altında 5×2'lik kendi tuş
takımımız durur: üst sırada 1–5, altta 6–9 ve ⌫. Sıfır yok — bulmacalarda 0 ve iki
basamaklı sayı kullanılmıyor. Izgaranın kabul etmediği rakamlar soluk ve basılamaz
(4×4'te 5–9 kapalı), ama yerlerinde kalır: tuşlar tahtadan tahtaya yer değiştirmemeli.

Cihazın kendi klavyesi **kullanılmaz**. Önceden görünmez bir `<input>` odaklanıp işletim
sisteminin sayı klavyesi açılıyordu; o klavye ekranın yarısını kaplıyor, tahtayı ittiriyor
ve her cihazda farklı davranıyordu. Çizgi/döngü çeken türlerde tuş takımı hiç yüklenmez.

**🗑️ Baştan** tahtadaki tüm hamleleri temizler (bulmaca sabit olduğu için "yeni oyun" yok).

### ⌂ Ana menü ve onay

Durum çubuğunun solundaki ev düğmesi doğrudan çıkmaz: yarım tahtayı sileceği için
önce onay ister (`assets/js/confirm.js`). Onaylanırsa o bölümün kaydı
(`pazuru.<tür>.state:<mod>`) silinip ana sayfaya dönülür, vazgeçilirse oyun kaldığı
yerden sürer.

Tarayıcının kendi geri düğmesi bu yoldan geçmez ve **hiçbir şey silmez** — orası
"çıkmadım, geri baktım" demek. Ayrım kasıtlı: ilerlemeyi yalnızca oyuncunun bilerek
bastığı düğme siler.

### Günün türleri arasında geçiş

Günlük görevde bilgi barının altında altı türün simgesi tek satırda durur; içinde
bulunulan tür vurgulu renkle işaretlidir. Bir simgeye basmak aynı günün başka
bulmacasına sayfadan çıkmadan geçirir. Onay istenmez: her oyun her hamlede tahtasını
kaydettiği için geçip dönünce kaldığın yerden devam edersin.

Bar **yalnızca günlük görevde** çizilir; kampanyada "günün diğer türleri" diye bir
küme yok, seviye merdivenleri türden bağımsız ilerliyor. Simgeler tür kataloğunda
(`assets/js/games.js`, `icon` alanı) çizim olarak duruyor — metin glyph'i ("3 < 4",
"16 ↘") 22px'te okunmuyordu.

Düzenin tek ekrana sığdığı ölçülerek doğrulanır:

```
node tools/devserver.js     # ayrı bir terminalde
cd mobile && npm run fit    # 3 cihaz × 6 tür × (kampanya en küçük/en büyük + 3 günlük tarih)
```

Ölçüm yalnızca taşmaya bakmıyor: günlük ekranda geçiş barının altı düğmesi ve tek
aktif işareti, kampanyada barın gizli olduğu, kural modalının hiçbir yerde
kendiliğinden açılmadığı da denetleniyor.

Kurallar tahtanın yanında sabit metin olarak durmuyor: bilgi barındaki **ℹ️** düğmesi
bir modal açar (kurallar + taktikler + kontroller). Modal **hiçbir durumda
kendiliğinden açılmaz** — bir tür ilk kez oynanırken bile. Oyuncu tahtayla
karşılaşmadan önce bir kutu kapatmak zorunda kalmasın diye.

**Ekranda bilinçli olarak bulunmayanlar:**

- **"Çözümü göster" yok** — pes etme düğmesi kaldırıldı; takılan oyuncu ipucu dükkânını
  kullanır. Böylece coin ekonomisi tek anlamlı çıkış yolu olur.
- **Aday/olası değer panelleri yok** — Kakuro'nun kombinasyon listesi ve KenKen'in kafes
  kümeleri kaldırıldı; bu bilgiyi isteyen ücretli ipucu alır.
- **Üst istatistik satırı yok** — "kalan hücre", "ipucu sayısı" ve "en iyi süre" göstergeleri
  kaldırıldı. Süreler ilerleme kaydında tutuluyor ve seviye/gün ekranlarında görünüyor.
  Yalnız kalan **süre** durum çubuğunun sağ ucunda küçük bir çip olarak duruyor.
- **Marka başlığı, tür rozeti ve mod geçiş barı yok** — oyun ekranı yalnızca oyuna
  ayrıldı; çıkış için durum çubuğundaki ev düğmesi var.
- **Rakam tuş takımı yok** — girişler klavyeden yapılır. Dokunmatik cihazda hücreye
  basınca `assets/js/numinput.js` görünmez bir alana odaklanır ve işletim sistemi
  kendi sayı klavyesini açar; masaüstünde fiziksel klavye zaten çalışıyordu.
- **Kısayol düğmelerinde yazı yok** — yalnızca simge; ad `title` ve `aria-label`'da
  taşınır. Telefon genişliğinde beş etiket yan yana sığmıyor. İpucu düğmelerinde
  etiket var, çünkü orada üç düğme var — beş değil.

## Dosya düzeni

```
index.html                     ana sayfa: iki mod
campaign.html                  kampanya yolları ve seviye ızgaraları
daily.html                     aylık takvim + günün 6 bulmacası
assets/css/base.css            tema değişkenleri, panel & düğme, geçiş barı, oturum şeridi
assets/js/common.js            store (localStorage), Stopwatch, formatTime
assets/js/rng.js               tohumlanabilir rastgelelik (Pazuru.random)
assets/js/wallet.js            coin bakiyesi, ödül ekleme/harcama, rozet
assets/js/rules.js             tür kuralları + "i" bilgi modalı
assets/js/hints.js             üç kademeli ipucu dükkânı (coin ile)
assets/js/numinput.js          oyun içi 5×2 sayı klavyesi (yalnızca sayı giren türler)
assets/js/leveldata.js         hazır kampanya seviyelerini okur (PazuruLevelBank)
assets/js/dirtoggle.js         ↻/↺ yön düğmesi — dokunmatikte sağ tıkın karşılığı
assets/js/shell.js             yerel kabuk: geri tuşu, splash, durum çubuğu (Capacitor)
assets/levels/<tür>.js         üretilmiş kampanya seviyeleri (elle düzenlenmez)
assets/js/confirm.js           evet/hayır onay kutusu (ana menüye dönüş)
assets/js/theme.js             koyu/açık tema (<html data-theme>), <head>'de yüklenir
assets/js/settings.js          ayarlar kutusu (tema · ses ve gizlilik yakında)
assets/js/levels.js            oyun içi bölüm seçici (kampanya)
assets/css/menu.css            ana menüye özgü düzen
assets/js/games.js             oyun kataloğu + üst geçiş barı
assets/js/progress.js          kampanya merdivenleri, günlük set, ilerleme kaydı
assets/js/session.js           URL modu → tohum + bilgi şeridi + ilerleme kaydı
tools/fingerprint.js           içerik parmak izi (cihazlar arası aynılık denetimi)
tools/devserver.js             sıfır bağımlılıklı geliştirme sunucusu (canlı yenileme)
mobile/                        Android/iOS kabuğu — kurulum ve durum: mobile/kurulum.md
mobile/build-levels.mjs        seviye dosyalarını üretir (npm run levels)
mobile/shots.mjs               mobil ölçüde ekran görüntüsü + JS hatası denetimi
mobile/fit.mjs                 "tek ekrana sığıyor mu" denetimi
games/<oyun>/index.html        oyun sayfası
games/<oyun>/style.css         tahtaya özgü stiller
games/<oyun>/generator.js      üreteç + çözücü (arayüzden bağımsız, saf mantık)
games/<oyun>/game.js           arayüz ve oyun döngüsü
<oyun>.md                      kural ve teknik rehberi
game_mechanics_and_mods.md     mod tasarım dokümanı (GDD)
```

### Saklanan veriler (`localStorage`)

```
pazuru.progress.campaign   { futoshiki: { "7": {time, hints, at} }, ... }
pazuru.progress.daily      { "2026-08-07": { futoshiki: {time, hints}, ... } }
pazuru.<tür>.state:c7      yarım kalan kampanya tahtası (seviye başına ayrı)
pazuru.<tür>.state:d2026-08-07   yarım kalan günlük tahta (gün başına ayrı)
pazuru.wallet              { coins, earned, spent }
```

## Futoshiki

- 4×4 – 7×7 ızgara, üç zorluk kademesi. Boyut ve zorluk moddan gelir, oyuncu seçmez.
- Bulmacalar **tek çözümlü** olacak şekilde doğrulanır. Kampanya seviyeleri önceden
  üretilip `assets/levels/` altında saklanır; günlük görev açılışta üretilir.
  - *Kolay:* bol başlangıç ipucu, fazladan eşitsizlik işareti, sadece temel eleme ile çözülür.
  - *Orta:* daha az ipucu, yine tahmin gerektirmez.
  - *Zor:* minimum ipucu; temel eleme yetmez, ileri teknik gerekir.
- Not (kalem) modu, geri al/ileri, duraklat, Baştan; ipuçları coin ile alınır.
- Kural ihlalleri (satır/sütun tekrarı, ihlal edilen `<` `>` işareti) anında kırmızı gösterilir.
- Yarım kalan oyun ve rekorlar `localStorage`'da tutulur.

### Çözücü hakkında

`generator.js` DOM'a dokunmaz; Node'dan da doğrudan kullanılabilir:

```js
FutoshikiCore.generate(n, 'orta')          // {n, givens, solution, cons}
FutoshikiCore.solve(n, givens, cons)       // çözüm dizisi ya da null
FutoshikiCore.countSolutions(n, g, c, 2)   // teklik kontrolü
FutoshikiCore.solvableByLogic(n, g, c)     // tahminsiz çözülür mü
```

Hücreler tek indeksle (`satır * n + sütun`), adaylar bit maskesiyle tutulur.
`cons` listesindeki her `[a, b]` çifti "a hücresinin değeri b'den küçük" demektir.

## Kakuro

- 8×8, 10×10, 12×12 ızgara (ipucu satırı/sütunu dahil), üç zorluk.
- Her bulmaca **tek çözümlü** ve **tahmin gerektirmeden** çözülebilir.
  - *Kolay:* en fazla 4 hücrelik bloklar — kombinasyon tablosundan doğrudan okunur.
  - *Orta:* en fazla 6 hücrelik bloklar.
  - *Zor:* 9 hücreye kadar bloklar; temel kombinasyon tablosu yetmez, blok-içi
    eşleme ve "her seçenekte geçen rakam" çıkarımı gerekir.
- Not modu, geri al/ileri, duraklat, Baştan, yarım kalan oyun; ipuçları coin ile alınır.

### Üretim neden böyle

Rastgele bir dolgudan toplamları okuyup "tek çözümlü mü" diye bakmak işe yaramıyor:
ölçümde **~26.000 dolgudan yalnızca biri** tek çözümlüydü. Bunun yerine iki kaldıraç kullanılıyor:

1. **Uç toplam eğilimi** — her bloğa bir kutup atanıp rakamlar o yöne itilir, böylece
   az kombinasyonlu (bağlayıcı) toplamlar oluşur. Tek başına ~240× iyileştirdi.
2. **Tepe tırmanma** — bir blok içindeki iki rakam takas edilir (o bloğun toplamı sabit
   kalır, kesişen blokların toplamları değişir); yayılımın eleyebildiği aday sayısı
   artıyorsa hamle kabul edilir.

Yayılım tüm hücreleri tek adaya indirdiğinde çözüm hem **tek**tir hem de tahminsiz
bulunabilir — yayılım hiçbir zaman bir çözümde geçen değeri elemediği için.
Ölçülen üretim süresi: 8×8 ~15–40 ms, 10×10 ~85–420 ms, 12×12 ~0,4–5 sn.
Büyük ızgaralar sekmeyi dondurmasın diye üretim `createJob` / `tick(job, ms)` ile
40 ms'lik dilimler hâlinde çalıştırılır.

```js
KakuroCore.generate(rows, 'orta')      // senkron; {rows, cells, runs, solution, ...}
KakuroCore.createJob(rows, 'orta')     // dilimli üretim için iş
KakuroCore.tick(job, 40)               // 40 ms çalış → bulmaca ya da null
KakuroCore.solve(puzzle)               // çözüm dizisi ya da null
KakuroCore.countSolutions(puzzle, 2)   // teklik kontrolü
KakuroCore.combos(len, sum)            // toplam kombinasyonları (bit maskesi)
```

## KenKen

- 4×4 – 7×7 ızgara, üç zorluk. Her satır/sütun 1–N; kafesler köşedeki hedefi tutturmalı.
- Her bulmaca **tek çözümlü**; kolay ve orta seviyeler **tahmin gerektirmeden** çözülebilir.
  - *Kolay:* en fazla 3 hücrelik kafesler, bol tek hücreli (hazır) kafes, kısıtlayıcı işlem seçimi.
  - *Orta:* 4 hücreye kadar kafesler, az sayıda hazır hücre.
  - *Zor:* 5 hücreye kadar kafesler, hazır hücre yok, işlemler kasten gevşek seçilir;
    temel yayılım yetmez.
- Not modu, geri al/ileri, duraklat, Baştan, yarım kalan oyun; ipuçları coin ile alınır.

### Üretim ve çözüm

Rastgele Latin kare → rastgele bitişik kafes bölüntüsü → her kafese, çözümdeki değerlerle
tutarlı bir işlem. İşlem seçimi kısıtlayıcılığa göre yanlıdır: kolay/orta seviyede en az
seçenekli işlem (ör. asal çarpım) tercih edilir, zor seviyede en gevşek olan. Komşusu
kalmadığı için istemeden tek hücreli kalan kafesler bitişik bir kafese yutturulur —
yoksa zor seviyede bile bedava rakamlar çıkıyordu.

Her kafes için geçerli değer dizileri (satır/sütun tekrarına düşmeyenler) bir kez üretilip
hem yayılımda hem aramada kullanılır. Kolay/orta seviyede kabul ölçütü tek bir yayılım
çağrısıdır: yayılım tüm hücreleri tek adaya indiriyorsa çözüm zaten tektir.
Ölçülen üretim süresi 4×4–6×6 için 0–12 ms, 7×7 zor için ~40 ms.

```js
KenKenCore.generate(n, 'orta')                    // {n, cages, owner, solution}
KenKenCore.solve(puzzle)                          // çözüm dizisi ya da null
KenKenCore.countSolutions(puzzle, 2)              // teklik kontrolü
KenKenCore.cageOptions(cells, op, target, n)      // kafesin olası rakam kümeleri
KenKenCore.applyOp(op, values)                    // '=' '+' '-' '*' '/'
```

## Slitherlink

- 5×5, 7×7, 10×10 ızgara, üç zorluk. Tahta SVG olarak çizilir.
- Kenara sol tık: boş → çizgi → ✕ → boş; sağ tık ters yönde ilerler.
- Dokunmatikte sağ tık yoktur: tahtanın altındaki **↻/↺** düğmesi yönü çevirir
  (`assets/js/dirtoggle.js`).
- Dallanan noktalar ve ihlal edilen sayılar anında kırmızıya döner; tamamlanan sayılar soluklaşır.
- Geri al/ileri, ✕'leri temizle, duraklat, Baştan, yarım kalan oyun; ipuçları coin ile alınır.
- Zorluk ipucu yoğunluğu ve gereken teknikle ayarlanır:
  - *Kolay:* ipuçların ~%66'sı durur.
  - *Orta:* tahminsiz çözülebilirlik korunarak en aza indirilir.
  - *Zor:* yalnızca teklik korunur; temel yayılım yetmez, ileri çıkarım gerekir.

### Üretim ve çözüm

Tek kapalı döngü, **basit bağlantılı ve sıkışma noktası olmayan** bir hücre bölgesinin
sınırıdır. Üreteç rastgele böyle bir bölge büyütür (her eklemede delik oluşmadığı ve
köşede çapraz temas doğmadığı denetlenir), sınırını döngü olarak alır, ipuçlarını oradan
okur ve teklik bozulmadan olabildiğince çok ipucu siler.

Silme iki aşamalı: önce **tahminsiz çözülebilirlik** korunarak (yayılım tüm kenarları
belirliyorsa çözüm zaten tektir — yayılım bir çözümde geçen değeri elemez, yani pahalı
sayıma gerek kalmaz), sonra zor seviyede yalnızca teklik korunarak. İkinci aşamadaki her
deneme tam bir teklik kanıtı gerektirdiği için deneme sayısı ızgara boyuna göre sınırlanır.
Ölçülen üretim süresi: 5×5 ve 7×7 için 1–7 ms, 10×10 için 1–55 ms.

Çözücü kenar tabanlı: hücre kuralı (ipucu kadar çizgi), nokta kuralı (derece 0 ya da 2)
ve halka kapanınca "kalan tüm kenarlar kapalı olmalı" çıkarımı bir iş kuyruğunda
sabit noktaya kadar uygulanır; kalan belirsizlik geri izlemeyle çözülür.

```js
const topo = SlitherCore.buildTopology(rows, cols);
SlitherCore.generate(rows, 'orta')          // {clues, solution, inside, clueCount}
SlitherCore.solve(topo, clues)              // kenar durumları ya da null
SlitherCore.countSolutions(topo, clues, 2)  // teklik kontrolü
SlitherCore.isSolution(edges, topo, clues)  // tek kapalı döngü + ipuçlar tam mı
```

## Nurikabe

- 5×5, 7×7, 9×9 ızgara, üç zorluk.
- Sol tık: boş → **deniz** → **ada işareti** → boş; sağ tık ters yönde; dokunmatikte
  **↻/↺** düğmesi. Basılı tutup sürükleyerek
  birden çok hücre boyanır (tamamı tek "geri al" adımıdır).
- Boyanmamış her hücre ada sayılır — kazanmak için denizi doğru boyamak yeter; ada işareti
  yalnızca oyuncunun notudur.
- Canlı uyarı yalnızca **kesin** ihlallerde: 2×2 deniz bloğu, ipuçsuz kapalı beyaz bölge,
  kendi sayısından küçük kalmış ada. Henüz ayrılmamış çok ipuçlu bölgeler sessiz geçilir,
  yoksa tahta ilk hamleden önce baştan aşağı kırmızı olurdu.

### Üretim ve çözüm

Önce rastgele birkaç ada serpilir, sonra denizde kalan her 2×2 blok bir hücresi adaya
çevrilerek kırılır; her adımda denizin tek parça kaldığı denetlenir. Böylece kural gereği
geçerli bir yerleşim doğrudan kurulur, ipuçları oradan okunur.

Çözücü hücre boyamak yerine **ada şekilleri** üzerinden arar: her ipucu için o büyüklükteki
tüm bağlantılı şekiller bir kez üretilir, sonra "çakışmasın ve temas etmesin" kısıtıyla bir
şekil seçimi aranır. Hücre kümeleri bit maskesi olduğundan denetim birkaç işlemle biter;
şekil listeleri her adımda yalnızca yeni yerleşen şeklin çevresine karşı süzülür.

Zorluk **ada boyutuyla değil ada sayısıyla** ayarlanıyor. Ölçüm: tek çözümlülük ada boyuyla
çöküyor — 7×7'de en büyük ada 3 iken rastgele yerleşimlerin %12'si tek çözümlü, ada 5 iken
%0,7, ada 6 iken %0; 9×9'da ada boyu 4 hiç tek çözüm vermiyor. Bu yüzden bütçe içinde tek
çözümlü adaylar toplanıp zorluğa göre seçiliyor: kolay bol ipuçlusunu, zor en seyreğini alır.
Ölçülen üretim süresi: 5×5–7×7 için 1–120 ms, 9×9 için 150–650 ms.

```js
NurikabeCore.generate(n, 'orta')       // {n, clues, solution, islandCount}
NurikabeCore.solve(puzzle)             // 1 = ada, 0 = deniz
NurikabeCore.countSolutions(puzzle, 2) // teklik kontrolü
```

## Hashiwokakero

- 7×7, 9×9, 11×11 ızgara, üç zorluk.
- İki ada arasına tıkla: köprü yok → tek → çift → yok; sağ tık ters yönde; dokunmatikte
  **↻/↺** düğmesi.
- Sayısı tamamlanan ada yeşile, aşılan ada kırmızıya döner; kesişen köprüler kırmızı çizilir.
- Geri al/ileri, duraklat, Baştan, yarım kalan oyun; ipuçları coin ile alınır.

### Üretim ve çözüm

Ağ doğrudan bağlantılı kurulur: mevcut bir adadan boş bir doğrultuda 2–5 hücre ötede yeni ada
açılır, aradaki koridor köprüyle işaretlenir. Adalar hiçbir zaman bitişik konmaz — bitişik iki
ada sıfır uzunlukta bir köprü doğurur ve arayüzde tıklanamaz olurdu. Kaynak ada her adımda
serbest yönü olanlar arasından seçilir, yoksa ağ ilk tohumun çevresine kümeleniyordu.
Ardından görüş hattı temiz çiftlere fazladan köprüler eklenerek döngüler katılır.

Çözücü kenar değerlerini `[lo, hi]` aralıklarıyla daraltır: ada derecesi toplam kısıtı,
kesişen kenar çiftleri ve "hi > 0 kenarlarla bile tüm adalara ulaşılamıyorsa çıkmaz"
bağlanabilirlik budaması. Kolay/orta seviyede kabul ölçütü yine tek bir yayılım çağrısıdır.
Ölçülen üretim süresi her boyut ve zorlukta 0–4 ms.

```js
const topo = HashiCore.buildTopology(n, islands);
HashiCore.generate(n, 'orta')            // {n, islands, solution, islandCount, bridgeCount}
HashiCore.solve(topo)                    // kenar başına 0/1/2
HashiCore.countSolutions(topo, 2)        // teklik kontrolü
HashiCore.connectedSolution(state, topo) // ağ tek parça mı
```
