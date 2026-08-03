# Pazuru

Tarayıcıda oynanan mantık bulmacaları koleksiyonu. Kurulum, paket veya derleme adımı yok —
`index.html` dosyasını çift tıklamak yeterli (`file://` üzerinden de çalışır).

## Çalıştırma

```
index.html            → koleksiyon sayfası
games/<oyun>/         → tek tek oyunlar
```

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

Altı oyun da hazır. Sıradaki adım hepsini ortak bir kabuk altında tek bir oyun olarak birleştirmek.
Bu yüzden her oyun `games/<oyun-adı>/` klasöründe kendi başına çalışacak şekilde,
ortak `assets/` katmanını (tema değişkenleri, `Pazuru.store`, `Pazuru.Stopwatch`) kullanarak yazılıyor.

Her sayfanın üstündeki geçiş barı `assets/js/games.js` içindeki tek katalogdan üretilir —
yeni bir oyun eklerken oradaki kaydı `ready: true` yapmak yeterli; hem bar hem de
koleksiyon sayfasındaki kart kendiliğinden görünür.

## Dosya düzeni

```
index.html                     koleksiyon / oyun seçimi
assets/css/base.css            tema değişkenleri, panel & düğme stilleri, geçiş barı
assets/js/common.js            store (localStorage), Stopwatch, formatTime
assets/js/games.js             oyun kataloğu + üst geçiş barı
games/<oyun>/index.html        oyun sayfası
games/<oyun>/style.css         tahtaya özgü stiller
games/<oyun>/generator.js      üreteç + çözücü (arayüzden bağımsız, saf mantık)
games/<oyun>/game.js           arayüz ve oyun döngüsü
<oyun>.md                      kural ve teknik rehberi
```

## Futoshiki

- 4×4 – 7×7 ızgara, üç zorluk seviyesi (kolay / orta / zor).
- Bulmacalar tarayıcıda üretilir; her biri **tek çözümlü** olacak şekilde doğrulanır.
  - *Kolay:* bol başlangıç ipucu, fazladan eşitsizlik işareti, sadece temel eleme ile çözülür.
  - *Orta:* daha az ipucu, yine tahmin gerektirmez.
  - *Zor:* minimum ipucu; temel eleme yetmez, ileri teknik gerekir.
- Not (kalem) modu, geri al/ileri, ipucu, kontrol, duraklat, sayaç ve en iyi süre kaydı.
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
- Seçili hücrenin yatay/dikey bloklarının olası kombinasyonları yan panelde listelenir.
- Not modu, geri al/ileri, ipucu, kontrol, duraklat, sayaç, en iyi süre, yarım kalan oyun.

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
- Seçili kafesin hedefi ve olası rakam kümeleri yan panelde listelenir.
- Not modu, geri al/ileri, ipucu, kontrol, duraklat, sayaç, en iyi süre, yarım kalan oyun.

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
- Dallanan noktalar ve ihlal edilen sayılar anında kırmızıya döner; tamamlanan sayılar soluklaşır.
- Geri al/ileri, ✕'leri temizle, kontrol, ipucu, duraklat, sayaç, en iyi süre, yarım kalan oyun.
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
- Sol tık: boş → **deniz** → **ada işareti** → boş; sağ tık ters yönde. Basılı tutup sürükleyerek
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
- İki ada arasına tıkla: köprü yok → tek → çift → yok; sağ tık ters yönde.
- Sayısı tamamlanan ada yeşile, aşılan ada kırmızıya döner; kesişen köprüler kırmızı çizilir.
- Geri al/ileri, kontrol, ipucu, duraklat, sayaç, en iyi süre, yarım kalan oyun.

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
