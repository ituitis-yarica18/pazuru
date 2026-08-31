# Pazuru — yapılacaklar

Tamamlananlar işaretlenir, satır silinmez: neyin ne zaman ve **neden** yapıldığı
kayıtta kalsın. Mobil kabuğun kendi kurulum durumu ayrı dosyada: `mobile/kurulum.md`.

Son güncelleme: 2026-08-30

---

## 1. Sırada — emülatör turu

`mobile/kurulum.md` §6.2'nin özeti. Otomatikleştirilebilenler geçildi; kalanlar göz
kararı ya da ikinci cihaz istiyor.

- [ ] **Nexus 5 / API 28 turu.** İkinci AVD hazır ama hiç açılmadı. Asıl aranan: eski
      WebView'de (Chrome 113 değil, çok daha eskisi) JS hatası, bozuk düzen, yavaşlık.
      Ucuz telefonlardaki WebView yıllarca geride kalabiliyor ve `shots.mjs` bunu göremez.
- [ ] Çentikli cihazda üst şerit ve süre çipi kırpılıyor mu (ölçümde taşma yok, gözle bakılmadı).
- [ ] Alt hareket çubuğu düğme sırasını örtüyor mu (ölçümde 67 px pay var).
- [ ] Tema düğmesiyle durum çubuğunun anlık güncellenmesi (kod var, elle denenmedi).
- [ ] Bir bölümü baştan sona oynayıp **kazanma akışı**: ödül kutusu, coin, "sonraki seviye".
- [ ] Gerçek bir telefonda tur (emülatör dokunma hissini vermiyor).

## 2. Karar bekleyen tasarım soruları

- [ ] **↻/↺ yön düğmesinin simgesi.** Yanındaki geri al `↶` ve ileri `↷` ile karışıyor —
      üç yuvarlak ok yan yana duruyor. Seçenekler: farklı bir simge çifti (⇄/⇆),
      düğmeyi sıranın diğer ucuna almak, ya da her zaman vurgulu göstermek.
- [ ] **Ana menüdeki "0 / 6 çözüldü".** Günlük görev kartında duruyor. Günlük ekranındaki
      aynı türden sayaçlar kaldırıldı; bu bilerek bırakıldı, kalsın mı?
- [ ] **Kampanya ekranı (`campaign.html`) tavanı gösteriyor.** Toplam seviye *yazıları*
      kaldırıldı ama 1–30 kutuları ve yüzde çubuğu hâlâ bir sonu ima ediyor. "Sınırsız
      hissi" oraya kadar uzanacaksa o ekranın yeniden düşünülmesi gerekiyor.
- [ ] **Tahta ile sayı klavyesi arasındaki boşluk.** Tahta kare ve genişlikle sınırlı
      olduğu için dikeyde artan alan kalıyor. Tahtayı yukarı yaslamak ya da klavyeyi
      büyütmek bir seçenek — şu an dikeyde ortalanmış durumda.

## 3. Seviye içeriği

- [ ] **Seviye sayısı gerçekten 30.** Arayüzde tavan gösterilmiyor ama merdiven 30'da
      bitiyor; oyuncu oraya varınca ne olacağı tanımsız. Ya seviye üretilip sayı artırılmalı
      ya da bitiş ekranı tasarlanmalı.
- [ ] Zorluk eğrisi gözden geçirilmesi: seviye 1 ile 30 arasındaki artış oynanarak
      denenmedi, yalnızca boyut/zorluk tablosundan geliyor.
- [ ] Hazır seviyelerin kalite denetimi: hepsi tek çözümlü mü? Kakuro/KenKen/Nurikabe
      için doğrulandı; diğer üçünde çözücü imzaları farklı olduğu için sadece
      "açılıyor ve oynanıyor" seviyesinde bakıldı.

## 4. Yayın öncesi

- [ ] **Uygulama ikonu ve splash görselleri.** Şu an Capacitor varsayılanı. `@capacitor/assets`
      tek kaynaktan üretir.
- [ ] `versionCode` / `versionName` düzeni (`android/app/build.gradle`).
- [ ] **İmzalama anahtarı (keystore).** Kaybolursa uygulama bir daha güncellenemez — üretildiği
      gün yedeklenmeli.
- [ ] Release derlemesi: `cd android && ./gradlew bundleRelease` → `.aab`.
- [ ] `appId` son kararı: şu an `com.pazuru.app`. Kendi alan adın olacaksa **ilk yayından
      önce** değişmeli; sonrası mümkün değil.
- [ ] Gizlilik metni ve mağaza sayfası (Play Console ekran görüntüsü, açıklama, kategori).

## 5. Oyun özellikleri

- [ ] **Reklam entegrasyonu.** Seviye sonundaki "📺 Reklam İzle (2× Kazanç)" düğmesi şu an
      yalnızca akışı simüle ediyor: 1,2 sn bekliyor ve ödülü bir kez daha veriyor.
- [ ] **Ses.** Ayarlar kutusunda "yakında" olarak duruyor.
- [ ] Gizlilik/veri ayarları — ayarlar kutusunda yer tutucu var.
- [ ] İlerlemenin cihaz dışına taşınması (yedek/aktarım). Şu an her şey `localStorage`'da
      ve uygulama ile tarayıcı **ayrı köken** olduğu için ilerleme birbirine geçmiyor.
- [ ] Günlük görev serisi (streak) için görünür bir yer — rozet üst bardan kaldırıldı.

## 6. Teknik borç

- [x] **`daily.html` sabit renkleri** tema token'larına çevrildi (2026-08-31). Açık temada
      takvimde gün numaraları okunmuyordu — koyu kutu + koyu yazı; yalnızca kendi rengini
      veren tamamlanmış günler görünüyordu.
- [ ] **Küçük dokunma hedefleri.** `shots.mjs` her turda Slitherlink'te 2, Hashiwokakero'da
      4 hedefi 34 px altında raporluyor. Bunlar SVG vurma alanları; parmakla ıskalanabilir.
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
