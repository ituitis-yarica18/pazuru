# Google Play yayını — adım adım

Bu dosya **mağazaya çıkış** sürecini anlatır. Geliştirme ortamının nasıl kurulduğu ve
emülatörle günlük test ayrı dosyada: `mobile/kurulum.md`.

Durum (2026-12-21): kod, imzalı `.aab`, gizlilik adresi, mağaza metinleri (EN+TR) ve
İngilizce arayüzlü mağaza görselleri hazır. Kalan tek iş Play Console adımları (§3).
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

## 3. Play Console — adım adım

Hesap hazır (25 USD kaydı + kimlik doğrulaması). Aşağıdaki sırayla ilerle; her adımda
girilecek değer yazılı. Ekran adları Play Console'un İngilizce arayüzüne göre.

**Yüklenecek dosyalar** (hepsi `mobile/` altında):

| Ne | Dosya |
| :--- | :--- |
| Uygulama paketi | `android/app/build/outputs/bundle/release/app-release.aab` (`npm run release`) |
| Uygulama simgesi 512×512 | `assets/play-icon-512.png` |
| Öne çıkan grafik 1024×500 | `assets/play-feature-1024x500.png` |
| Telefon ekran görüntüleri (7 adet, 1080×1920) | `store/1-ana-menu.png` … `store/7-gunluk.png` — **bu sırayla** yükle |
| Metinler (EN + TR) | `store/metinler.md` |

### 3.1 Uygulamayı oluştur

**Home → Create app**

| Alan | Değer |
| :--- | :--- |
| App name | `Pazuru: Logic Puzzles` |
| Default language | **English (United States) – en-US** (arayüz İngilizce) |
| App or game | **Game** |
| Free or paid | **Free** (sonradan ücretliye çevrilemez; ücretsizden ücretliye geçiş yok) |
| Declarations | Developer Program Policies ✓, US export laws ✓ |

### 3.2 Uygulama içeriği (Dashboard → "Set up your app" listesi)

Hepsi **Policy and programs → App content** altında. Cevaplar:

| Bölüm | Cevap | Neden |
| :--- | :--- | :--- |
| **Privacy policy** | `https://ituitis-yarica18.github.io/pazuru/privacy.html` | Yayında, 200 dönüyor |
| **App access** | *All functionality is available without any access restrictions* | Giriş/hesap yok |
| **Ads** | **No**, my app does not contain ads | v1.0 reklamsız |
| **Content rating** | Anketi doldur (aşağıda) | |
| **Target audience** | **13–15, 16–17, 18 and over** işaretli; 13 altı İŞARETSİZ | 13 altı "Families" politikasını tetikler |
| "Appeals to children?" | **No** | |
| **News apps** | No | |
| **Data safety** | Aşağıda | |
| **Government apps** | No | |
| **Financial features** | My app doesn't provide any financial features | |
| **Health** | My app does not have any health features | |
| **Advertising ID** | **No** | Manifest'te `AD_ID` izni yok (2026-12-21 doğrulandı) |

**Content rating (IARC) anketi:**
- E-posta: enesyarica@gmail.com · Kategori: **"All Other App Types"** değil, oyun soruları için
  **Game** seç (Puzzle oyunları buraya giriyor).
- Şiddet, korku, cinsellik, küfür, uyuşturucu, kumar, ayrımcılık: hepsi **No**.
- Kullanıcılar arası etkileşim / içerik paylaşımı: **No** · Konum paylaşımı: **No** ·
  Dijital ürün satın alma: **No** (coin oyun içi kazanılıyor, satılmıyor).
- Beklenen sonuç: PEGI 3 / ESRB Everyone / USK 0.

**Data safety formu:**
- "Does your app collect or share any of the required user data types?" → **No**.
- Bu cevapla devamındaki veri türü soruları sorulmaz. Özet ekranında "No data collected"
  ve "No data shared" görünmeli.
- Gerekçe: ağ isteği yok, analitik/çökme raporu/reklam SDK'sı yok; ilerleme yalnızca
  cihazın `localStorage`'ında. `INTERNET` izni Capacitor'ın varsayılanı, kullanılmıyor;
  `VIBRATE` veri değil.

### 3.3 Mağaza ayarları

**Grow users → Store presence → Store settings**
- App category: **Game → Puzzle**
- Tags: Puzzle, Logic, Brain games (en fazla 5; uygun olanları seç)
- Contact details: e-posta **enesyarica@gmail.com** (zorunlu), web sitesi isteğe bağlı:
  `https://ituitis-yarica18.github.io/pazuru/`

### 3.4 Ana mağaza girişi (en-US)

**Store presence → Main store listing**
- App name / Short description / Full description: `store/metinler.md` → **English (en-US)** bölümü.
- App icon: `assets/play-icon-512.png` · Feature graphic: `assets/play-feature-1024x500.png`
- Phone screenshots: `store/` altındaki 7 PNG, 1'den 7'ye. Tablet görselleri **boş bırakılabilir**.
- Video: boş.

**Türkçe çeviri:** aynı ekranda **Manage translations → Add your own translations →
Turkish – tr-TR**; metinler `store/metinler.md` → Türkçe bölüm. Görseller aynı kalabilir
(arayüz İngilizce).

### 3.5 Kapalı test — 12 test kullanıcısı, 14 gün

2023 sonrası açılan **bireysel** hesaplarda üretime çıkmadan önce zorunlu: en az **12 test
kullanıcısı**, testi **14 gün kesintisiz** kabul etmiş olmalı. Şartın hesabına uygulanıp
uygulanmadığını Dashboard söyler ("Apply for production access" kilitliyse geçerli).

1. **Test and release → Testing → Closed testing → Create track** (ya da hazır "Alpha").
2. **Countries/regions:** hepsini seç (Add countries → All).
3. **Testers:** *Create email list* → en az 12 Gmail adresi (aile, arkadaş; kendi adresin de
   olabilir ama sayılmayabilir — 13-14 kişi eklemek güvenli). Liste kaydedilince bir
   **katılım bağlantısı** (opt-in URL) çıkar; bunu test kullanıcılarına gönder.
4. **Create new release:**
   - App signing: ilk yüklemede **"Use Google-generated key"** (Play App Signing) — varsayılanı
     bırak. Senin `pazuru-release.jks` anahtarın *yükleme anahtarı* olur; kaybolursa Google
     üzerinden sıfırlanabilir.
   - App bundle: `app-release.aab` yükle. Sürüm adı otomatik `1 (1.0.0)` gelir.
   - Release notes (en-US): `First release: six classic logic puzzles, 600 levels and a new
     Daily Challenge every day.` · tr-TR: `İlk sürüm: altı klasik mantık bulmacası, 600 bölüm
     ve her gün yeni Daily Challenge.`
5. **Review release → Start rollout to Closed testing.** İlk inceleme birkaç saat ile birkaç
   gün sürebilir.
6. Test kullanıcıları bağlantıdan **"Become a tester"** deyip uygulamayı Play'den kurar.
   14 günlük sayaç, 12. kişi katıldığında başlar; bu süre boyunca **testten çıkmasınlar**.
   Gerçekten oynamaları ve geri bildirim vermeleri başvuruda soruluyor.

### 3.6 Üretime başvuru ve yayın

14 gün dolunca **Dashboard → Apply for production access**: test sürecini anlatan kısa bir
anket (kaç kişi test etti, nasıl geri bildirim topladın, ne düzelttin). Onay genelde birkaç gün.

Onaydan sonra **Test and release → Production → Create new release**: kapalı testteki
sürümü "Add from library" ile al (yeniden yüklemek gerekmez) → ülkeler → **Start rollout to
Production**. İlk yayında kademeli dağıtım (%20 gibi) seçmek riskleri azaltır.

> Kapalı test sürerken hata düzeltirsen: `android/app/build.gradle` → `versionCode`'u artır
> (2, 3…), `npm run release`, kapalı teste **yeni sürüm** olarak yükle. Test kullanıcıları
> güncellemeyi Play'den alır; 14 günlük sayaç sıfırlanmaz.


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
