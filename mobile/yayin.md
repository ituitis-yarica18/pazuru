# Google Play yayını — adım adım

Bu dosya **mağazaya çıkış** sürecini anlatır. Geliştirme ortamının nasıl kurulduğu ve
emülatörle günlük test ayrı dosyada: `mobile/kurulum.md`.

Durum (2026-12-19): kod yayına hazır, imzalama anahtarı üretildi ve yedeklendi, imzalı
`.aab` üretiliyor, mağaza metinleri ve görselleri hazır (`store/metinler.md`). Kalanlar:
gizlilik adresinin yayımlanması (depo public + Pages) ve Play Console formları.
Gerçek telefon turu Galaxy A16 / Android 15'te yapıldı (bkz. §5).

---

## 0. Neyin ne olduğu

| Terim | Ne demek |
| :--- | :--- |
| **`.apk`** | Tek cihaza kurulan paket. Kendi telefonunda denemek için. Play **kabul etmez**. |
| **`.aab`** | Android App Bundle. Play'e **yüklenen** biçim budur; Play her cihaza ondan küçük bir apk üretir. |
| **Keystore (`.jks`)** | İmzalama anahtarının durduğu şifreli dosya. **Kaybedersen uygulamayı bir daha güncelleyemezsin.** |
| **versionCode** | Play'in sürümleri sıraladığı tam sayı. Her yüklemede **artmalı**. |
| **versionName** | Oyuncuya görünen metin ("1.0.0"). Sıralamada kullanılmaz. |

Şu anki değerler (`android/app/build.gradle` ve `android/variables.gradle`):

```
applicationId  com.pazuru.app        ← ilk yayından sonra DEĞİŞTİRİLEMEZ
versionCode    1
versionName    1.0.0
minSdk         24   (Android 7.0)
target/compileSdk 36 (Android 16)
```

---

## 1. İmzalama anahtarını üret ← YAPILDI (2026-10-25)

Anahtarı **sen** üretmelisin: parolası ne depoda ne de bir sohbet geçmişinde dolaşmalı.
`mobile/android/` klasöründe, JDK 21'in `keytool`'uyla:

```powershell
cd C:\Users\enesy\Desktop\pazuru\pazuru\mobile\android

& "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -v -keystore pazuru-release.jks -alias pazuru -keyalg RSA -keysize 4096 -validity 10000 -storetype PKCS12
```

Soracakları: anahtar deposu parolası (iki kez), ad-soyad, birim, kuruluş, şehir, il,
ülke kodu (`TR`). Ad-soyad dışındakileri boş geçebilirsin; hiçbiri oyuncuya görünmez.
`-validity 10000` ≈ 27 yıl — Play, anahtarın en az 2033'e kadar geçerli olmasını istiyor.

Sonra parolaları Gradle'ın okuduğu dosyaya yaz — **`mobile/android/keystore.properties`**:

```properties
storeFile=../pazuru-release.jks
storePassword=SENIN_PAROLAN
keyAlias=pazuru
keyPassword=SENIN_PAROLAN
```

**`storeFile` yolu `../` ile başlamalı:** Gradle yolu `android/app/` klasörüne göre çözer;
`pazuru-release.jks` yazarsan "Keystore file not found" ile düşer.

`keytool` tek parola sorduysa `storePassword` ile `keyPassword` aynıdır.

> Hem `.jks` hem `keystore.properties` `.gitignore`'da; depoya girmezler. Bu bilerek:
> dosya sızarsa başkası senin uygulamanın adına güncelleme imzalayabilir.

### Yedekleme — bu adımı atlama

Anahtar deposu kaybolursa Play'de o uygulama biter: yeni paket adıyla sıfırdan başlamak,
tüm yorumları ve kurulumları kaybetmek gerekir. Üretildiği gün:

1. `pazuru-release.jks` dosyasını **depo dışında** en az iki yere kopyala (şifreli bir
   bulut klasörü + bir USB bellek gibi).
2. Parolayı bir parola yöneticisine kaydet.
3. Play Console'da **Play App Signing** açık kalsın (varsayılan açıktır). O zaman senin
   anahtarın yalnızca "yükleme anahtarı" olur ve kaybolursa Google üzerinden
   sıfırlanabilir. Yine de yedekle: sıfırlama süreci günler sürüyor.

---

## 2. Derleme

```bash
cd mobile
npm run release
```

Önce iki şeyi denetler, sonra derler. Denetimler boşuna değil: ikisi de sessizce
bozuk bir paket üretir ve hata ancak mağazada ya da oyuncunun telefonunda görülür.

| Denetim | Neden |
| :--- | :--- |
| `capacitor.config.json`'da `server` bloğu var mı | `npm run live` kalıntısı. Paket senin bilgisayarına bağlanmaya çalışır → oyuncuda boş ekran |
| `android/keystore.properties` var mı | Yoksa paket imzasız çıkar → Play reddeder |

Sonra: web dosyalarını `www/`ya kopyalar → Capacitor'a aktarır → `.aab` üretir.

```
web dosyaları kopyalanıyor        ✓
Capacitor aktarımı                ✓
.aab derleniyor                   ✓

android/app/build/outputs/bundle/release/app-release.aab

Paket imzalandı. Play Console → Üretim → Yeni sürüm oluştur.
```

Anahtar yoksa son satırlar bunun yerine şöyle olur ve komut 1 dönüyücüsüyle biter:

```
*** UYARI: android/keystore.properties yok — bu paket İMZASIZ. ***
```

İmzasız `.aab`'yi Play kabul etmez. Bunu görürsen 1. adıma dön.

### İmzayı doğrula

```powershell
& "$env:JAVA_HOME\bin\keytool.exe" -printcert -jarfile app\build\outputs\bundle\release\app-release.aab
```

Sertifika sahibi olarak 1. adımda girdiğin adı görmelisin. Hiçbir sertifika çıkmıyorsa
paket imzasızdır.

### Release paketini kendi telefonunda denemek

`.aab` doğrudan kurulamaz. İmzalı bir apk istiyorsan:

```bash
cd mobile/android
gradlew.bat assembleRelease
# → app/build/outputs/apk/release/app-release.apk
```

Bunu telefona `adb install -r <yol>` ile kurabilirsin. **Mağazaya bunu değil, `.aab`'yi
yükle.**

---

## 3. Play Console

### Hesap

Tek seferlik 25 USD geliştirici kaydı. Bireysel hesaplarda kimlik doğrulaması var ve
2023 sonrası açılan bireysel hesaplarda yayından önce **12 test kullanıcısıyla 14 gün
kapalı test** şartı uygulanıyor. Bunu takvime ekle: ilk yayın "bugün yükle yarın çıksın"
değil. (Şartın sende geçerli olup olmadığını Console → Test → Kapalı test ekranı söyler.)

### Mağaza sayfası varlıkları

| Varlık | Ölçü | Durum |
| :--- | :--- | :--- |
| Uygulama simgesi | 512×512 PNG, saydamlık yok | `mobile/assets/icon.svg`'den üretilir (aşağıda) |
| Öne çıkan grafik | 1024×500 PNG/JPG | **hazır** — `npm run play-grafik` → `assets/play-feature-1024x500.png` |
| Telefon ekran görüntüleri | en az 2, en çok 8 | **hazır** — `mobile/store/` (6 adet, 1080×1920) |
| Kısa açıklama | ≤ 80 karakter | **hazır** — `store/metinler.md` |
| Tam açıklama | ≤ 4000 karakter | **hazır** — `store/metinler.md` |
| Kategori | Oyun → Bulmaca | — |
| İletişim e-postası | — | enesyarica@gmail.com |

512×512 mağaza simgesini üretmek için, `mobile/` içinde:

```bash
npm run play-ikon
```

### Ekran görüntüleri — hazır

`mobile/store/` içinde altı görsel duruyor, Play Console'a olduğu gibi yüklenebilir:

| Dosya | Ne gösteriyor |
| :--- | :--- |
| `1-ana-menu.png` | Altı bulmaca türü, günlük görev kartı, coin |
| `2-kakuro.png` | Sayı girişi: tahta + 5×2 tuş takımı + ipucu dükkânı |
| `3-slitherlink.png` | Çizgi/döngü türü, 10×10 |
| `4-nurikabe.png` | Boyama türü, 8×8 |
| `5-kampanya.png` | 100 bölümlük merdiven, ilerleme çubuğu |
| `6-gunluk.png` | Takvim ve günün altı bulmacası |

Yeniden üretmek gerekirse (tasarım değişirse):

```bash
node tools/devserver.js      # web kökünde, ayrı terminalde
npm run store                # mobile/ içinde
```

Ölçü **1080×1920**, yani tam 9:16. Bu keyfi değil: Play telefon görselinde kenar
oranını sınırlıyor ve gerçek cihaz karesi (1080×2400 = 9:20) bu sınırın dışında
kalıyor — emülatörden alınan ham ekran görüntüsünü doğrudan yükleyemezsin.

Görseller gerçek oyundan, sahte çizim değil; ilerleme ve cüzdan betik tarafından
tohumlanıyor ki ekranlar boş görünmesin.

### Gizlilik politikası

Play her uygulamada **herkese açık bir URL** istiyor. Metin hazır: `privacy.html`
(uygulama içinden de açılıyor: Ayarlar → Gizlilik politikası → Oku).

En kolay yayımlama yolu GitHub Pages:

1. GitHub'da depo ayarları: **Settings → Pages → Source: Deploy from a branch →
   Branch: `main` / `/ (root)` → Save**.
2. Birkaç dakika sonra adres şu olur:

   ```
   https://ituitis-yarica18.github.io/pazuru/privacy.html
   ```

   Açılıp açılmadığını tarayıcıda **doğrula**; Play erişilemeyen bir adresi
   kabul etmiyor.
3. Bu adresi Play Console → **Uygulama içeriği → Gizlilik politikası** alanına yaz.

İletişim adresi metne işlendi: **enesyarica@gmail.com** (hem Türkçe hem İngilizce
bölümde). Değiştirmek istersen `privacy.html` içinde iki yerde geçiyor.

### Veri güvenliği formu

Oyun hiçbir veri toplamıyor, form kısa sürer:

- Uygulamanız kullanıcı verisi topluyor ya da paylaşıyor mu → **Hayır**
- Devamındaki veri türü soruları sorulmaz.

Cevap bu çünkü: ağ isteği yok, reklam SDK'sı yok, analitik yok, çökme raporlama yok.
İlerleme yalnızca cihazın `localStorage`'ında duruyor.

> Bu cevaplar **reklam eklendiği gün değişir.** AdMob reklam kimliği (AD_ID) toplar;
> formda "Uygulama etkinliği" ve "Cihaz veya diğer kimlikler" işaretlenmesi gerekir.

### İçerik derecelendirmesi

Anket: şiddet yok, cinsellik yok, küfür yok, kumar yok, kullanıcılar arası iletişim yok,
konum paylaşımı yok, uygulama içi satın alma yok. Sonuç her bölgede en düşük derece
(PEGI 3 / ESRB Everyone) çıkmalı.

### Reklam beyanı

**"Uygulamanız reklam içeriyor mu?" → Hayır.** v1.0'da reklam yok; sahte "2× kazanç"
düğmesi bilerek kaldırıldı (bkz. `game_mechanics_and_mods.md` §5.2).

### Hedef kitle

Yaş aralığında **13 yaş altını işaretlememek** süreci kısaltır: 13 altı işaretlenirse
"Çocuklar ve Aileler" politikası devreye girer (ek beyanlar, daha sıkı inceleme). Oyun
her yaşa uygun ama hedef kitle olarak 13+ seçmek v1.0 için yeterli.

---

## 4. Sürüm yükseltme (v1.0.0'dan sonrası)

Her yeni yüklemede `android/app/build.gradle` içinde:

```gradle
versionCode 2          // HER ZAMAN artar, asla düşmez
versionName "1.1.0"    // oyuncuya görünen
```

`versionCode`'u artırmayı unutursan Play yüklemeyi reddeder.

---

## 5. Gerçek cihaz denetimi — YAPILDI (2026-12-19, Galaxy A16 / Android 15)

Sonuç ve bulunan iki hata `TODO.md` §1'de. Aşağıdaki metin, sonraki sürümlerde aynı
turu tekrarlamak için duruyor.

Kablo yerine **kablosuz hata ayıklama** kullanıldı (Samsung'da Windows'un genel WinUSB
sürücüsü ADB arayüzünü `adb`'ye göstermiyor): telefonda Geliştirici seçenekleri →
Kablosuz hata ayıklama → Eşleştirme kodu; sonra `adb pair IP:PORT KOD` ve ana ekrandaki
portla `adb connect IP:PORT`. Eşleştirme kalıcı, bağlantı portu her açılışta değişir.

### Eski metin

**Android 15 veya 16 çalışan gerçek bir telefonda bir tur at.** Hedef SDK 36 olduğu
için Android pencereyi kenardan kenara çiziyor; içeriğin durum çubuğunun altında
kalmaması CSS'teki safe-area dolgularına bağlı ve bu davranış **yalnızca o
sürümlerde** gerçek. Emülatör tarafı denendi (`npm run emu -- --yeni`) ama bu
bilgisayarın entegre GPU'sunda API 36 imajı açılmadı.

Bakılacaklar: üst şeritte kesilen bir şey var mı, alt hareket çubuğu düğme sırasını
örtüyor mu, tahta tek ekrana sığıyor mu. Telefona kurmak için:

```bash
cd mobile/android
gradlew.bat assembleRelease     # imzalı apk
adb install -r app/build/outputs/apk/release/app-release.apk
```

## 6. Tuzaklar

- **`npm run live` sonrası release almak.** Canlı kip `capacitor.config.json`'a bir
  `server` bloğu yazar; o blok yapıda kalırsa mağazadaki uygulama senin bilgisayarına
  bağlanmaya çalışır ve boş ekran açılır. `node sync-web.mjs` (bayraksız) bloğu kaldırır
  ve `npm run release` bunu ilk adımda zaten yapar — yine de `.aab` almadan önce
  `capacitor.config.json`'da `server` olmadığını gözle doğrula.

- **`npx capacitor-assets generate` simge XML'ini geri yazar.** Araç uyarlanabilir
  simgenin ARKA katmanına da `<inset>` koyuyor ve zeminin dışı saydam kalıyor.
  `mipmap-anydpi-v26/ic_launcher.xml` ve `ic_launcher_round.xml` elle düzeltildi: arka
  katman `@drawable/ic_launcher_bg` (tam alanı kaplayan gradyan), yalnızca ÖN katman
  içeri çekiliyor. Simgeleri yeniden üretirsen bu iki dosyayı tekrar düzelt.

- **Seviye sayısını değiştirip `npm run levels` çalıştırmamak.** `PazuruProgress.LEVELS`
  ile `assets/levels/*.js` birbirine bağlı; dosyada olmayan seviye üreticiye düşer ve
  oyuncu dakikalarca bekleyebilir. Boyut listeleri (`games.js`) değişirse de aynısı
  geçerli, ayrıca `fit.mjs`'teki test tarihleri yeniden hesaplanmalı.

- **Sistem çubuklarının rengi artık JS'ten verilmiyor.** Hedef SDK 35'ten itibaren
  `StatusBar.setBackgroundColor` eklentinin kendi içinde devre dışı kalıyor
  (`StatusBar.java` → `shouldSetStatusBarColor`). Çözüm Android tarafında: çubuklar
  **saydam** (`res/values/styles.xml`) ve altlarında pencere arka planı
  (`@color/pazuruWindowBackground`, `res/values/colors.xml`) duruyor — değeri oyunun
  koyu zeminiyle (`base.css` bg tokeni) aynı. **İkisi birlikte değişmeli**; biri
  değişirse oyunun üstünde başka renkte bir bant kalır.

  Denenip **geri alınan** iki yol, tekrar denenmesin diye: `WindowCompat
  .setDecorFitsSystemWindows(window, false)` ve `StatusBar.setOverlaysWebView(true)`.
  İkisi de WebView'i çubukların altına taşımadı (Capacitor WebView'i CoordinatorLayout
  içine koyuyor ve insets'i orada tüketiyor); `shortEdges` çentik kipiyle birlikte
  ana menünün HUD satırını ekran dışına itti.

- **Oyuncu açık temaya geçerse** Android 14 ve altında çubuklar koyu kalır
  (pencere arka planı sabit). Android 15+ kenardan kenara çizdiği için orada
  böyle bir şerit yok. v1.0 için kabul edildi.

- **Dikey mod kilidi büyük ekranlarda yok sayılır.** Hedef SDK 36'da Android,
  `screenOrientation="portrait"` kısıtını 600 dp'den geniş ekranlarda (tabletler,
  açılmış katlanabilirler) uygulamıyor. Telefonlarda kilit çalışmayı sürdürüyor. Oyun
  yatayda kullanışsız olduğu için tabletler v1.0'ın hedefi değil.
