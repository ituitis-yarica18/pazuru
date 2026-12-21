# Pazuru — yapılacaklar

Tamamlananlar işaretlenir, satır silinmez: neyin ne zaman ve **neden** yapıldığı
kayıtta kalsın. Mobil kabuğun kendi kurulum durumu ayrı dosyada: `mobile/kurulum.md`.

Son güncelleme: 2026-12-19

---

## 1. Sırada — emülatör turu

`mobile/kurulum.md` §6.2'nin özeti. Otomatikleştirilebilenler geçildi; kalanlar göz
kararı ya da ikinci cihaz istiyor.

- [ ] **Android 16 (API 36) turu** — Android 15 gerçek cihazda geçti (aşağıda); kenardan
      kenara davranış 15 ile aynı olduğundan bu madde artık düşük öncelikli. `npm run emu -- --yeni`. Hedef SDK ile aynı sürüm;
      kenardan kenara çizim YALNIZCA orada gerçek. Görülmesi gereken: `.wrap` ve
      `.game-page .wrap` safe-area dolguları içeriği durum çubuğundan kurtarıyor mu,
      şeridin rengi ne oluyor, çentik nasıl davranıyor. AVD oluşturuldu ve imaj
      indirildi ama **bu makinede açılamadı**: entegre GPU'da ilk açılış 25 dakikada
      bitmedi (hem `swiftshader` hem `angle` denendi; AEHD çalışıyor, log'da hata yok,
      yalnızca çok yavaş). Daha güçlü bir makine ya da gerçek bir Android 15/16
      telefonu gerekiyor.
- [ ] **Nexus 5 / API 28 turu.** İkinci AVD hazır ama hiç açılmadı. Asıl aranan: eski
      WebView'de (Chrome 113 değil, çok daha eskisi) JS hatası, bozuk düzen, yavaşlık.
      Ucuz telefonlardaki WebView yıllarca geride kalabiliyor ve `shots.mjs` bunu göremez.
- [x] **Gerçek telefon turu — Galaxy A16, Android 15 (API 35), 1080×2340** (2026-12-19).
      Kablosuz hata ayıklamayla imzalı release apk kuruldu. Geçenler: üst şerit ve süre
      çipi durum çubuğunun altında kalmıyor; 3 düğmeli gezinme çubuğu düğme sıralarını
      örtmüyor; Kakuro 8×8, Hashi 11×11, Nurikabe 10×10 tek ekrana sığıyor; tema
      düğmesi durum çubuğu simgelerini anında çeviriyor; geri tuşu oyun → kampanya
      sayfası → menü; sayı girişi ve toplam vurgusu çalışıyor. Bulunup düzeltilen iki hata:
      · **Kaydırılan içerik durum çubuğunun altından geçiyordu** (kampanya sayfası türün
        bölümüne kayınca başlık saatin altına giriyordu). `base.css`'e safe-area
        yüksekliğinde sabit `body::before` şeridi + `scroll-padding-top` eklendi.
      · **Nurikabe'de sürükleyerek boyama dokunmatikte hiç çalışmıyordu.** Olaylar
        `mousedown`/`mouseover` idi; dokunmada bunlar yalnızca tek dokunuşta üretiliyor.
        Pointer olaylarına + `touch-action: none`'a geçildi; sürükleme tek geri al adımı.
- [x] Kazanma akışı gerçek cihazda baştan sona oynandı (2026-12-19, kullanıcı; ödül kutusu,
      coin, "sonraki seviye").
- [x] Nurikabe koyu temada boyanmış deniz ile boş hücre ayrımı (2026-12-19, Faz A): deniz
      #3f6f9e, boş hücreden AÇIK mavi; 3.22:1 (B2'de hücre bir tık açılınca 3.12:1, eşik
      3:1). Kullanıcı ve yönetici onayladı.

- [x] **Arayüz İngilizce, kurallar 7 dilde** (2026-12-19, kullanıcı kararı). Bütün
      arayüz metinleri İngilizce; yalnızca "How to play" kutusu çok dilli: en, tr, de,
      es, fr, pt, ru (`assets/js/rules/<dil>.js`, yalnızca seçilen dil yüklenir). Dil
      sırası: kutudaki seçim (kalıcı) → cihaz dili → İngilizce. Mağaza listesi de
      varsayılan en-US, Türkçe çeviri (`mobile/store/metinler.md`).
- [x] **Ana menü tek ekrana sığıyor** (2026-12-19): "Daily Challenge" tek satır, yıldız
      küçüldü, boşluklar daraldı; "Kampanya" başlığı → "Progress". Galaxy A16'da
      kaydırma yok.
- [x] **Kazanma konfetisi** (2026-12-19): `assets/js/confetti.js`, `session.afterWin`'den
      çağrılıyor (altı oyunun ortak noktası). "Hareketi azalt" açıksa çalışmaz.
- [x] **Bölüm kutusu etiketi** (2026-12-19): "8K"/"7O" (boyut + Kolay/Orta/Zor baş harfi)
      oyuncuya anlamsız geliyordu → "8×8" + zorluk noktaları ●○○ / ●●○ / ●●●.
- [x] **Bölümler ekranı sadeleşti** (2026-12-19): altı türün simge sekmesi, bir seferde
      tek tür; yalnızca bitirilmiş bölümler + sıradaki bölüm. Kilitli ileri bölümler,
      sayaç, ilerleme çubuğu, lejant ve zorluk etiketi kaldırıldı. Oyun içi ⊞ kutusu
      da aynı kurala uyuyor.
- [x] **Masaüstü ve bilgilendirme metinleri kaldırıldı** (2026-12-19): kural kutusundaki
      Ctrl+Z / sağ tık satırları (7 dilde), "ilerleme bu cihazda saklanır" notları,
      işlevsiz "ses yok" ayarı. Klavye kısayol KODU duruyor, yalnızca yazısı gitti.
- [x] **🗑️ artık geri alınabilir** (2026-12-19): çöp kutusu restart() çağırıp geri alma
      geçmişini, süreyi ve ipuçlarını da siliyordu. Altı oyunda `clearBoard()`: geçmişe
      yazar, yalnızca oyuncu girdilerini temizler; süre ve ipucu hücreleri kalır (sil +
      geri al ile süre hilesi olmasın). Çözülmüş tahtada eski tam sıfırlama.
- [x] **Günlük ekran tek sayfaya sığıyor** (2026-12-19), "Back to menu" metni kısaldı.
- [x] **Görsel yenileme** (2026-12-19, üç tur). Gerekçe ve karar raporları depo DIŞINDA:
      `c:\Users\enesy\Desktop\pazuru\tasarim-raporlari\` (`1-queenzle-raporu.md`,
      `2-genel-tasarim-raporu.md`, `3-karar.md`).
      · Faz A: token düzeltmeleri (Nurikabe koyu deniz, Kakuro blok), ses sistemi, yön
        düğmesi tam daire ok, menü/günlük sığma.
      · Faz B1: titreşim, yön düğmesi balonu, grup tamamlanınca parıltı, renge bağlı
        olmayan durum işaretleri (köşe noktası, üstü çizili toplam, ✓ / kesikli çerçeve).
      · Faz B2: karo tahta (hücreler arası 2–3 px boşluk, yuvarlak köşe) + tahta paspası
        (`Pazuru.tileFit`, `--b-mat`); KenKen'de pastel kafes dolgusu (komşu kafes aynı
        renk almaz, 🗑️ ile renkler karışır); koyu tema tahta tokenleri yeniden ayarlandı;
        Nunito (OFL) gömüldü, `assets/fonts/` (latin+latin-ext 52 KB, Kiril 19 KB).
- [x] **Mağaza görselleri yenilendi** (2026-12-21): İngilizce arayüz + görsel yenilemeyle
      7 ekran görüntüsü (KenKen pastel kafesleri 2. sırada) ve öne çıkan grafik (Nunito,
      "Six classic logic puzzles, one calm game."). `store-shots.mjs` artık `store/`
      klasörünü komple silmiyor — `metinler.md` de orada duruyor.
- [ ] **Play Console** — adım adım rehber `mobile/yayin.md` §3 (elle yapılacak).
- [x] **↻/↺ yön düğmesinin simgesi.** Yanındaki geri al `↶` ve ileri `↷` ile karışıyor —
      üç yuvarlak ok yan yana duruyor. Seçenekler: farklı bir simge çifti (⇄/⇆),
      düğmeyi sıranın diğer ucuna almak, ya da her zaman vurgulu göstermek.
      → 2026-12-19 (Faz A, A6): simge TAM daire oka çevrildi (icons.js cycle-cw/ccw);
      geri al/yinele yarım kıvrık ok. Faz B1'de basınca yeni dokunuş sırasını gösteren
      balon eklendi (dirtoggle.js) — düğmenin ne yaptığı artık simgeye bağlı değil.
- [x] **Ana menüdeki "0 / 6 çözüldü".** Günlük görev kartında duruyor. Günlük ekranındaki
      aynı türden sayaçlar kaldırıldı; bu bilerek bırakıldı, kalsın mı?
      → 2026-12-19 (Faz B1): yazı kalktı, yerine Play düğmesinin altında altı türün küçük
      simgeleri; çözülen tür kendi kimlik renginde.
- [x] **Kampanya ekranı (`campaign.html`) tavanı gösteriyor.** Toplam seviye *yazıları*
      kaldırıldı ama 1–30 kutuları ve yüzde çubuğu hâlâ bir sonu ima ediyor. "Sınırsız
      hissi" oraya kadar uzanacaksa o ekranın yeniden düşünülmesi gerekiyor.
      → 2026-12-19: sekmeli yeniden tasarımla çözüldü (§1 "Bölümler ekranı sadeleşti"):
      yalnızca bitmiş bölümler + sıradaki; kilitli kutular ve yüzde çubuğu yok.
- [ ] **Tahta ile sayı klavyesi arasındaki boşluk.** Tahta kare ve genişlikle sınırlı
      olduğu için dikeyde artan alan kalıyor. Tahtayı yukarı yaslamak ya da klavyeyi
      büyütmek bir seçenek — şu an dikeyde ortalanmış durumda.

## 3. Seviye içeriği

- [x] **Seviye sayısı 30 → 100** (2026-10-10). Altı tür × 100 = 600 bulmaca önceden
      üretildi. Merdiven de inceltildi: boyut listeleri genişletildi (Kakuro 8–12,
      Slitherlink/Nurikabe 5–10, Futoshiki/KenKen 4–8, Hashi 7–11), böylece basamak
      sayısı 7'den 11–13'e çıktı. Üç boyutla 100 seviye arka arkaya 14 kez aynı
      tarifeye düşüyordu. Eklenen her ara boyut önce üretim süresiyle ölçüldü;
      Kakuro 13×13 tek çözümlü bulmaca vermediği için tavan 12'de kaldı.
- [x] **Merdivenin sonu tanımlandı** (2026-10-10). 100. bölüm bitince ana menü satırı
      "Tamamlandı 🏁" gösterip kampanya ekranına gidiyor (eskiden sonsuza kadar
      "Seviye 30" yazıyor ve bitmiş bölümü yeniden açıyordu). Kazanma kutusu ve
      kampanya ekranı yeni bölümlerin güncellemeyle geleceğini yazıyor.
- [ ] Zorluk eğrisi gözden geçirilmesi: seviye 1 ile 100 arasındaki artış oynanarak
      denenmedi, yalnızca boyut/zorluk tablosundan geliyor.
- [x] **Hazır seviyelerin kalite denetimi** (2026-12-19): `tools/check-unique.js`, altı tür
      için bağımsız sayan çözücü (2 çözümde durur, ~2 sn). 600/600 tek çözümlü, kayıtlı
      çözümle birebir. `npm run levels` artık denetimi kendiliğinden çalıştırıyor.
      Yan bulgu düzeltildi: Nurikabe üretecinin `enumerateShapes` budaması geçerli ada
      şekillerini atıyordu (çözücü bazı bulmacalara "0 çözüm" diyor, ikinci çözümü
      kaçırabiliyordu → günlük görevlerde tek-çözüm güvencesi delikti). Düzeltme bazı
      günlerin 10×10 günlük Nurikabe'sini değiştirdi; yayından önce olduğu için sorun değil.
- [x] **Hedef API 34 → 36** (2026-10-10). Play yeni uygulamalarda güncel API'yi şart
      koşuyor; Capacitor 6 `compileSdk 34`'te kilitliydi, bu yüzden Capacitor 8.5.3'e
      yükseltildi (Gradle 8.14.3, AGP 8.13.0, minSdk 24) ve JDK 21 kuruldu — Cap 7 ve 8
      `JavaVersion.VERSION_21` istiyor, JDK 17 yetmiyordu.
- [x] **Uygulama ikonu ve splash görselleri** (2026-10-10). Kaynak `mobile/assets/*.svg`,
      `@capacitor/assets` ile üretiliyor. Uyarlanabilir simgenin arka katmanı elle
      düzeltildi: araç ona da `<inset>` koyuyor ve zeminin dışı saydam kalıyordu.
- [x] `versionCode 1` / `versionName "1.0.0"` (2026-10-10).
- [x] **İmzalama yapılandırması** (2026-10-10). `keystore.properties` varsa release
      imzalanıyor, yoksa Gradle açıkça uyarıyor — sessizce imzasız `.aab` çıkmasın.
      Anahtar ve parolalar `.gitignore`'da.
- [x] Release derlemesi uçtan uca denendi: `npm run release` → `app-release.aab` (3,0 MB).
- [x] `appId` kararı: **`com.pazuru.app`** kalıyor (2026-10-10).
- [x] **Gizlilik metni** yazıldı: `privacy.html`, uygulama içinden de açılıyor
      (Ayarlar → Gizlilik politikası → Oku).
- [x] **İmzalama anahtarı üretildi ve yedeklendi** (2026-10-25). `pazuru-release.jks` +
      `keystore.properties`, iki bilgisayarda. `npm run release` imzalı `.aab` üretiyor,
      `keytool -printcert` sertifikayı gösteriyor (CN=enes yarica, 2054'e kadar geçerli).
      Tuzak: `storeFile` yolu `android/app/` klasörüne göre çözülüyor, bu yüzden
      `storeFile=../pazuru-release.jks` yazılmalı (ilk denemede "Keystore file not found").
- [x] `privacy.html` iletişim adresi yazıldı: enesyarica@gmail.com (2026-10-12).
- [x] **Mağaza ekran görüntüleri** üretildi (2026-10-12): `mobile/store/` içinde altı adet,
      1080×1920. Betik `mobile/store-shots.mjs` (`npm run store`). Ölçü 9:16 seçildi çünkü
      Play telefon görselinde kenar oranını sınırlıyor ve gerçek cihaz karesi
      (1080×2400 = 9:20) kabul edilmiyor. İlerleme ve cüzdan tohumlanıyor, oyun
      ekranlarında ipucu düğmesine basılarak tahtanın bir kısmı doğru değerlerle
      açılıyor — ekranlar boş görünmesin diye.
- [x] 512×512 mağaza simgesi: `npm run play-ikon` → `mobile/assets/play-icon-512.png`.
- [x] **(ELLE)** Gizlilik metnini herkese açık bir adrese koy — 2026-12-19: GitHub Pages açık,
      `https://ituitis-yarica18.github.io/pazuru/privacy.html` 200 dönüyor. Eski not: GitHub Pages açılınca adres
      `https://ituitis-yarica18.github.io/pazuru/privacy.html` olacak. Play URL istiyor.
      2026-11-15 itibarıyla adres 404: yerel git deposunda hiç commit yok ve uzak depo
      (`remote`) tanımlı değil; GitHub'da `pazuru` deposu açılıp itilmeli, sonra Pages açılmalı.
- [x] **Mağaza sayfasının kalanı** (2026-12-19): öne çıkan grafik
      `mobile/assets/play-feature-1024x500.png` (`npm run play-grafik`, gerçek ekran
      görüntülerinden), uygulama adı / kısa / tam açıklama `mobile/store/metinler.md`.

## 5. Oyun özellikleri

- [x] **Sahte reklam düğmesi kaldırıldı** (2026-10-10). "📺 Reklam İzle (2× Kazanç)"
      1,2 sn bekleyip ödülü ikinci kez veriyordu, yani izlenmemiş bir reklam karşılığı
      ödeme yapıyordu; mağazaya giden derlemede bu "yanıltıcı davranış" sayılır.
      v1.0 reklamsız çıkıyor.
- [ ] **Gerçek reklam entegrasyonu (v1.1+).** Sıra: AdMob hesabı ve ödüllü reklam birimi →
      `@capacitor-community/admob` → `AD_ID` izni → GDPR/UMP onay akışı → `app-ads.txt` →
      gizlilik metnine reklam bölümü → Veri Güvenliği formunu güncelle. Ödülü veren yer
      SDK'nın tamamlanma geri çağrısı olmalı, `setTimeout` değil.
- [x] **Ses.** 2026-12-19 (Faz A): assets/js/sound.js — Web Audio sentezi, dosyasız. Ayarlar
      → Sound effects ve duraklat kutusunda Açık/Kapalı (varsayılan açık, pazuru.sound).
      Hamle/hata/tamamlama/ipucu/kazanma sesleri fx.js üzerinden. Titreşim Faz B.
- [x] Gizlilik politikası ayarlar kutusundan açılıyor (2026-10-10); "Yakında" yazan
      devre dışı düğmeler kaldırıldı. Ses satırı bilgi satırına indi.
- [ ] İlerlemenin cihaz dışına taşınması (yedek/aktarım). Şu an her şey `localStorage`'da
      ve uygulama ile tarayıcı **ayrı köken** olduğu için ilerleme birbirine geçmiyor.
- [ ] Günlük görev serisi (streak) için görünür bir yer — rozet üst bardan kaldırıldı.

## 6. Teknik borç

- [x] **`daily.html` sabit renkleri** tema token'larına çevrildi (2026-08-31). Açık temada
      takvimde gün numaraları okunmuyordu — koyu kutu + koyu yazı; yalnızca kendi rengini
      veren tamamlanmış günler görünüyordu.
- [x] **Küçük dokunma hedefleri büyütüldü** (2026-10-10). Slitherlink kenar şeridi 15 → 22
      birim (uçları da kısaldı: köşede yatay/dikey kenarın alanları üst üste biniyor ve
      yanlış kenar seçiliyordu), Hashiwokakero köprü şeridi 22 → 26. Rapor Slitherlink'te
      2 → 1 (o da 33×33, eşiğin 1 px altında), Hashi'de 4 hedef 22 → 26 px. Mutlak 34 px'e
      çıkmak mümkün değil: 10×10 tahtada hücrenin kendisi ~29 px.
- [x] **`campaign.html` sabit renkleri** tema token'larına çevrildi (2026-10-10). `daily.html`
      ile aynı hataydı ve gözden kaçmıştı: açık temada seviye kutuları koyu zemin + koyu
      yazı kalıyor, numaralar okunmuyordu.
- [x] **Tahta kırpılması** düzeltildi (2026-10-10). `sizeBoard()` hücre boyutuna 22–28 px
      taban koyuyordu; sığmayan tahta zorla büyüyor ve `.board-stage`'in `overflow: hidden`
      kuralı ALT SIRALARI sessizce kesiyordu. 360×640'ta bile oluyordu. `fit.mjs` bunu
      görmüyordu çünkü yalnızca sayfa kaydırmasına bakıyordu — ölçüm eklendi, taban kalktı.
- [x] **`fit.mjs` yanlış seviyeyi ölçüyordu** (2026-10-10): ilerlemeyi 1–29 tohumluyor,
      "seviye 100" isteyince kilitli olduğu için `nextLevel()`'a düşüyordu. Ayrıca günlük
      test tarihleri (3/5/7) boyut listeleri genişleyince artık en büyük tahtaları
      kapsamıyordu; 1/2/3/4 olarak yeniden hesaplandı.
- [x] **`build-levels.mjs` canlı yenilemeye takılıyordu** (2026-10-10): seviye dosyalarını
      devserver'ın izlediği ağaca yazıyor, sayfa altından yenileniyor ve sıradaki tür
      "Execution context was destroyed" ile düşüyordu. EventSource devre dışı bırakıldı,
      ayrıca bir türün hatası artık kalan türleri iptal etmiyor.
- [x] **KenKen seviye dosyası 585 KB → 85 KB** (2026-10-10). `cage.tuples` yalnızca
      üretecin çözücüsüne ait; `game.js` kafesten {cells, op, target} alıyor, `owner`'ı
      da yeniden hesaplıyor. Her oyun açılışında ayrıştırılan ölü veriydi.
- [x] **Sistem çubukları beyaz kalıyordu** (2026-10-11). Koyu oyunun üstünde ve altında
      beyaz bant vardı (ölçüldü: #fafafa, yani pencere arka planı).
      `StatusBar.setBackgroundColor` hedef SDK 35+ olan uygulamalarda eklentinin kendisi
      tarafından yutuluyor (`StatusBar.java` → `shouldSetStatusBarColor`).
      Çözüm Android tarafında: sistem çubukları saydam bırakıldı ve altlarında pencere
      arka planı (`@color/pazuruWindowBackground` = `#0E1116`) duruyor — oyunun koyu
      zemininin aynısı. API 34 emülatöründe ölçüldü: çubuk alanları artık tam olarak
      `#0e1116`.
      Denenip GERİ ALINAN iki yol (tekrar denenmesin): `setDecorFitsSystemWindows(false)`
      ve `StatusBar.setOverlaysWebView(true)`. WebView'i çubukların altına taşımadılar
      — Capacitor WebView'i CoordinatorLayout içine koyuyor ve insets orada tüketiliyor
      — `shortEdges` çentik kipiyle birlikte ana menünün HUD satırını ekran dışına itti.
      Kalan küçük kusur: oyuncu açık temaya geçerse Android ≤14'te şerit koyu kalır
      (pencere arka planı sabit). Android 15+ kenardan kenara çizdiği için orada böyle
      bir şerit yok.
- [x] Oyun `style.css`'lerindeki ölü `.actions` kuralları kaldırıldı (2026-08-31).
- [ ] `campaign.html` ve `daily.html` kendi `<style>` bloklarını taşıyor; ortak katmana
      taşınabilir.

## 7. iOS

- [ ] Windows'ta iOS simülatörü **çalışmıyor** (Xcode yalnızca macOS'ta). Seçenekler: bir Mac,
      bulut Mac/CI (Codemagic, GitHub Actions macOS koşucuları), ya da Android'i önce yayınlamak.
- [ ] Kod tarafında ek iş az: Capacitor katmanı, `webDir` ve `shell.js` aynı. Farklar
      safe-area (iOS'ta daha belirgin), `StatusBar` kipi ve App Store inceleme süreci.

---

## Tamamlananlar

- [x] Android kabuğu kuruldu, APK derlendi, emülatörde çalışıyor — `mobile/kurulum.md`
- [x] Donanım geri tuşu: modal → mod sayfası → ana menü → çıkış onayı
- [x] Splash ve durum çubuğu; tema değişince ve arka plandan dönüşte yeniden boyanıyor
- [x] Safe-area (`viewport-fit=cover`) ve dokunma ayrıntıları (`overscroll-behavior`, touch-callout)
- [x] Sağ tıkın dokunmatik karşılığı: ↻/↺ yön düğmesi (üç oyunda)
- [x] Dikey mod kilidi — yatayda tahta kullanılamaz hale geliyordu
- [x] Ana menüde akordeon kaldırıldı, altı tür doğrudan listeleniyor
- [x] Toplam seviye sayısı arayüzden kaldırıldı ("0/180", "Seviye 7/30")
- [x] Günlük görev ekranı sadeleştirildi: kampanya geçişi, başlık barı, lejant, tarih, sayaçlar
- [x] Tamamlanan günlük görev satırında süre solda ve satır ayrı renkte
- [x] Kısayol düğmeleri büyütüldü ve satırı dolduruyor
- [x] Kampanya seviyeleri önceden üretiliyor (`assets/levels/`) — 12×12 Kakuro 1,6 sn → ~250 ms
- [x] Oyun içi 5×2 sayı klavyesi; cihaz klavyesi tamamen devre dışı
- [x] Günlük ekranı üst barı: ev ikonu, fazladan rozet kaldırıldı
- [x] Bitmiş bulmacada ana menüye dönerken onay sorulmuyor — silinecek hamle yok (2026-08-31)
- [x] Kural modalındaki kontrol metinleri mobil gerçeğe göre yazıldı: dokunma + tuş takımı +
      düğmeler; klavye tek satırlık nota indi. "Yan panelde listelenir" maddeleri de kalktı,
      öyle bir panel yoktu (2026-08-31)
- [x] Temizlik turu (2026-08-31): ölü CSS kuralları, kullanılmayan API'ler ve türetilmiş
      ekran görüntüleri kaldırıldı; `fingerprint.js` kampanyayı artık hazır dosyalardan
      okuyor (üreteci çağırmak oyunun göstermediği tahtayı ölçüyordu)
