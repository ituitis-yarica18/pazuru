# Mobil kabuk — kurulum durumu ve kalan işler

Bu dosya 2026-08-23'te bir **yapılacaklar listesi** olarak yazılmıştı. 2026-08-30'da
adımlar bu bilgisayarda uygulandı; dosya o günün sonucunu yansıtacak şekilde
yeniden yazıldı. Artık iki şeyi birden anlatıyor: **neyin kurulu olduğunu** (ve
bunun başka bir bilgisayarda nasıl tekrarlanacağını) ve **neyin kalmadığını**.

Kısa özet: Android kabuğu kuruldu, uygulama derlendi ve **emülatörde çalışıyor**.
Kabuk kodu yazıldı, §6 denetimlerinin otomatikleştirilebilir olanları geçildi ve
iki gerçek hata bulunup düzeltildi. Kalanlar §6.2'de; çoğu göz kararı verilecek
şeyler ve ikinci cihazda (eski WebView) yapılacak tur.

---

## 0. Durum

### 0.1 Sanallaştırma — çözüldü

Bir süre tek engel buydu: BIOS'ta VT-x kapalıydı (`VirtualizationFirmwareEnabled: False`,
Intel i5-1235U) ve emülatör açılmıyordu. Yazılımsal emülasyon (`-accel off`) da işe
yaramadı — qemu 10 dakikada yalnızca 4 saniye CPU kullandı, yani boot ilerlemiyordu.

Çözüm iki adımdı ve **ikisi de yapıldı**:

1. BIOS/UEFI → **Intel Virtualization Technology (VT-x)** → Enabled.
2. Hipervizör sürücüsü, yönetici olarak bir kez:
   `%LOCALAPPDATA%\Android\Sdk\extras\google\Android_Emulator_Hypervisor_Driver\silent_install.bat`

Şimdiki durum:

```
emulator -accel-check  →  accel: 0
                          AEHD (version 2.2) is installed and usable.
```

Boot süresi 50–70 sn. Aynı hata başka bir makinede çıkarsa sıra yine budur.

### 0.2 Kurulu olanlar

| Bileşen | Sürüm / yer |
| :--- | :--- |
| Node.js | 24.19.0 (npm 11.17.0) |
| JDK | Microsoft OpenJDK **21**.0.12.101 — `JAVA_HOME` kullanıcı ortamına yazıldı (JDK 17 de duruyor, artık kullanılmıyor) |
| Android Studio | 2026.1.3.7 |
| Android SDK | `%LOCALAPPDATA%\Android\Sdk` — `ANDROID_HOME` / `ANDROID_SDK_ROOT` yazıldı |
| SDK paketleri | platform-tools · platforms;android-34 **ve 36** · build-tools;34.0.0 · emulator · cmdline-tools;latest |
| Sistem imajları | `android-36`, `android-34` ve `android-28` (hepsi `google_apis;x86_64`) |
| AVD | `Pazuru_Pixel7_API36` · `Pazuru_Pixel7_API34` · `Pazuru_Nexus5_API28` |
| APK | `mobile/android/app/build/outputs/apk/debug/app-debug.apk` (~4,0 MB) |

Toplam SDK diski ≈ 8,4 GB.

### 0.3 Depoya giren yeni dosyalar

```
mobile/capacitor.config.json   uygulama kimliği, renkler, eklenti ayarları
mobile/sync-web.mjs            web kökü → mobile/www/ (+ --live sunucu bloğu)
mobile/build-levels.mjs        kampanya seviyelerini üretir (npm run levels)
mobile/android/                Android Studio projesi (53 dosya)
assets/js/shell.js             kabuk davranışı — geri tuşu, splash, durum çubuğu
assets/js/dirtoggle.js         sağ tıkın dokunmatik karşılığı (§5.2)
assets/js/leveldata.js         hazır seviyeleri okur (PazuruLevelBank)
assets/levels/<tür>.js         üretilmiş kampanya seviyeleri (elle düzenlenmez)
```

Değişenler: `assets/css/base.css`, `assets/js/rules.js`, `index.html`,
`campaign.html`, `daily.html` ve altı oyunun `index.html`'i, üç oyunun `game.js`'i.

---

## Günlük kullanım — oyunu test etmek

Bilgisayar her kapandığında emülatör de kapanır; bu normaldir. **AVD'ler ve içine kurulu
uygulama silinmez** — sanal diskte durur, yalnızca emülatörü yeniden başlatmak gerekir.

İki komut yeter, ikisi de `mobile/` klasöründe çalışır:

```bash
cd mobile

npm run emu     # 1) emülatörü aç — bu terminali AÇIK BIRAK
npm run app     # 2) başka bir terminalde: derle, kur, başlat
```

- **`npm run emu`** Pixel 7 / API 34'ü açar (ilk açılış 50–70 sn). Terminali kapatırsan
  emülatör de kapanır. Zaten açıksa ikinci kez başlatmaz — iki emülatör aynı anda RAM'i
  tüketiyor. Eski WebView turu için: `npm run emu -- --eski` (Nexus 5 / API 28).
- **`npm run app`** kodda ne değiştiyse onu emülatöre taşır: web dosyalarını kopyalar,
  Capacitor'a aktarır, APK'yı derler, kurar ve uygulamayı açar. **Kod değiştirdiğin her
  seferde tek çalıştırman gereken komut budur.** Emülatör açık değilse derlemeye
  başlamadan uyarır.

> Yalnızca oynamak istiyorsan `npm run app` şart değil: uygulama emülatörde zaten
> kurulu, uygulama çekmecesinden **Pazuru** simgesine dokunman yeter. `npm run app`
> son kod değişikliklerini içeri almak içindir.

### Emülatörde siyah ekran

Uygulama çalışıyor ama emülatör penceresi siyah kalıyorsa sorun oyunda değil, emülatörün
grafik katmanındadır. Bu makinede bir kez yaşandı: logcat'te kare süreleri
`app_time_stats avg=59993ms` (60 saniye!) çıkıyordu ve `adb exec-out screencap -p` boş kare
veriyordu — oysa WebView içeriği sağlamdı, sayfa yüklü ve tahta çizilmişti.

Sebep, emülatörün varsayılan `-gpu host` modunun entegre GPU'da tıkanması. `npm run emu`
artık **ANGLE** arka ucuyla açıyor (`-gpu angle_indirect`) ve sorun tekrarlamadı.

Yine olursa sırasıyla:

```bash
npm run emu -- --yazilim     # swiftshader: CPU ile çizer, yavaş ama en sağlam
```

Ekranın gerçekten çizilip çizilmediğini şununla ayırt edebilirsin — dolu kare yüzlerce KB,
boş/siyah kare ~10 KB olur:

```bash
adb exec-out screencap -p > kontrol.png
```

Tarayıcıda test etmek istersen (daha hızlı döngü, mobil kabuk davranışı hariç):

```bash
node tools/devserver.js      # web kökünde — http://localhost:5173
```

---

## 1. Ön koşullar — nasıl kuruldu

Başka bir bilgisayarda tekrarlanacaksa sıra budur. Hepsi `winget` ile yapıldı:

```powershell
winget install --id OpenJS.NodeJS.LTS     --exact --source winget --silent
winget install --id Google.AndroidStudio  --exact --source winget --silent
winget install --id Microsoft.OpenJDK.21  --exact --source winget --silent
```

> **JDK 21 neden şart:** Capacitor 8 ürettiği projede `sourceCompatibility`/
> `targetCompatibility` değerlerini **JavaVersion.VERSION_21** olarak yazıyor
> (`android/app/capacitor.build.gradle`, her `cap sync`'te yeniden üretilir).
> JDK 17 ile derleme başlamadan düşüyor. Capacitor 7 de aynısını istiyor, yani
> API 35'e çıkmanın da koşulu buydu.
>
> Kurulumdan sonra `JAVA_HOME` JDK 21'e bakmalı:
>
> ```powershell
> [Environment]::SetEnvironmentVariable("JAVA_HOME", "C:\Program Files\Microsoft\jdk-21.0.12.101-hotspot", "User")
> ```
>
> **Eski not (Capacitor 6 dönemi, artık geçerli değil):** o proje **Gradle 8.2.1 + AGP 8.2.1**
> kullanıyor (`android/gradle/wrapper/gradle-wrapper.properties`). Android Studio'nun
> kendi JDK'sı (JBR) bu kurulumda **25** geldi ve Gradle 8.2.1 onu desteklemiyor.
> Yani "Studio kendi JDK'sını getirir, ayrıca kurmaya gerek yok" bu sürümde geçerli
> değil — ayrı bir JDK 17 gerekiyor ve `JAVA_HOME` ona bakmalı.

Ortam değişkenleri (kullanıcı seviyesinde, kalıcı):

```powershell
[Environment]::SetEnvironmentVariable("JAVA_HOME",        "<jdk-17 yolu>",                "User")
[Environment]::SetEnvironmentVariable("ANDROID_HOME",     "$env:LOCALAPPDATA\Android\Sdk", "User")
[Environment]::SetEnvironmentVariable("ANDROID_SDK_ROOT", "$env:LOCALAPPDATA\Android\Sdk", "User")
```

### 1.1 SDK paketleri — GUI'siz kurulum

Studio'nun sihirbazı yerine komut satırı kullanıldı. `cmdline-tools`
([commandlinetools-win-11076708](https://dl.google.com/android/repository/commandlinetools-win-11076708_latest.zip))
indirilip `%ANDROID_HOME%\cmdline-tools\latest\` altına açıldı, sonra:

```powershell
sdkmanager platform-tools "platforms;android-34" "build-tools;34.0.0" emulator `
           "system-images;android-34;google_apis;x86_64" `
           "system-images;android-28;google_apis;x86_64"
```

> **Tuzak — lisanslar:** `sdkmanager` lisansı kabul ettirmek için interaktif giriş
> ister. Girişin olmadığı bir ortamda (betik, CI, ajan) soruyu boş cevap sayıp
> **bütün paketleri sessizce atlar** ve `exit 0` ile çıkar — hata vermez, hiçbir şey
> kurmaz. Kurulumdan sonra dosyaların gerçekten yerinde olduğu doğrulanmalı.
> Çözüm, `%ANDROID_HOME%\licenses\` altına lisans hash dosyalarını yazmaktır;
> `sdkmanager --licenses` de aynı şeyi yapar, yalnızca soruyu insana sorar.

> **Zip açarken:** Windows'un `Expand-Archive`'i `cmdline-tools`'un derin yollarında
> MAX_PATH'e takılıyor. `tar -xf` (Windows 10+ ile geliyor) sorunsuz açıyor.

### 1.2 Sanal cihazlar

```powershell
avdmanager create avd -n Pazuru_Pixel7_API36 -k "system-images;android-36;google_apis;x86_64" -d pixel_7   --force
avdmanager create avd -n Pazuru_Pixel7_API34 -k "system-images;android-34;google_apis;x86_64" -d pixel_7   --force
avdmanager create avd -n Pazuru_Nexus5_API28 -k "system-images;android-28;google_apis;x86_64" -d "Nexus 5" --force
```

İki cihaz, çünkü ikisi farklı şeyi yakalar:

| Cihaz | Neden |
| :--- | :--- |
| **Pixel 7 / API 36** | Hedef SDK ile aynı sürüm. **Kenardan kenara zorunlu** — safe-area dolguları ve durum çubuğu davranışı YALNIZCA burada gerçekçi ölçülür |
| **Pixel 7 / API 34** | Eski pencere modeli; sistem çubukları pencerenin dışında |
| **Nexus 5 / API 28** | 360 dp genişlik (en dar yaygın ekran) ve **eski WebView** |

> Özgün planda Pixel 8 vardı; bu `cmdline-tools` sürümünün cihaz listesi `pixel_7`'ye
> kadar gidiyor. Çentik ve hareket çubuğu davranışı aynı olduğu için fark etmiyor.

---

## 2. Capacitor iskeleti — yapıldı

```bash
cd mobile
npm install
npm run sync          # www/ üretilir
npx cap add android   # mobile/android/ üretilir
```

### 2.1 `capacitor.config.json`

`appId` **`com.pazuru.app`** olarak seçildi.

> **`appId` bir kere seçilir.** Google Play'e yüklendikten sonra değiştirilemez.
> Kendi alan adın varsa `com.<alanadın>.pazuru` daha doğru olurdu; değiştirilecekse
> **ilk yayından önce** değiştirilmeli.

İki nokta özgün taslaktan bilerek saptı:

- **Renk `#0e1116`**, taslaktaki `#111418` değil. Taslağın kendi kuralı "renkleri
  `base.css`'ten birebir al" diyordu; oradaki gerçek `--bg` değeri bu. Kabuk rengiyle
  sayfa rengi tutmazsa açılışta göz alıcı bir "flaş" oluyor.
- **`launchAutoHide: false`.** Splash'i süre dolunca Capacitor değil, `shell.js`
  kapatıyor — tahta ekrana gelince (§5.4). Otomatik kapansaydı ağır seviyelerde
  oyuncu üretim biterken boş ekrana bakardı.

### 2.2 `sync-web.mjs`

Web kökünü `mobile/www/` içine kopyalar. Kopyalama tek yönlü; kaynak dosyalara
dokunulmaz.

Kopyalananlar **beyaz liste** ile belirlendi: `index.html`, `campaign.html`,
`daily.html`, `assets/`, `games/` — ve `.md` dosyaları elenir.

> **Neden kara liste değil:** web köküne yarın eklenecek bir klasörün sessizce
> apk'ya sızması, fark edilmesi zor bir hatadır. Beyaz listede yeni bir şeyi
> **eklemeyi unutmak** hemen görünür; kara listede **çıkarmayı unutmak** görünmez.

`--live` bayrağı kopyalama yerine `capacitor.config.json`'a sunucu bloğu yazar,
bayraksız çalıştırınca **kaldırır**:

```json
"server": { "url": "http://10.0.2.2:5173", "cleartext": true }
```

Bu davranış test edildi: `npm run live` bloğu yazıyor, `npm run sync` siliyor.
Blok yapıda unutulursa mağazaya giden derleme de geliştirme sunucusuna bakar —
dağıtılmış bir uygulamayı bozan klasik hata budur.

---

## 3. Derleme ve çalıştırma

### 3.1 Derleme — yapıldı

```bash
cd mobile/android
./gradlew assembleDebug
```

İlk derleme 3 dk 10 sn sürdü (bağımlılık indirmesi dahil), `BUILD SUCCESSFUL`,
160 görev. Sonraki derlemeler çok daha hızlı.

### 3.2 Emülatörde çalıştırma — yapıldı

Uygulama `Pazuru_Pixel7_API34` üzerinde kurulu ve çalışıyor. Akış:

```bash
cd mobile
npm run sync
npx cap run android --list     # hedefleri listeler
npx cap run android            # seçilen emülatörde başlatır
```

ya da elle:

```bash
emulator -avd Pazuru_Pixel7_API34 &
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

`npm run android` betiği Android Studio'yu açar (`cap open android`); emülatöre
doğrudan kurmak için yukarıdaki `cap run` yolu daha kısa.

---

## 4. Emülatörde canlı yenileme

`tools/devserver.js` kaynak değişince açık sekmeleri yeniliyor. Emülatörde
**adres farklı**:

| Nereden bakıyorsun | Adres |
| :--- | :--- |
| Geliştirme bilgisayarının tarayıcısı | `http://localhost:5173` |
| **Android emülatörü** | `http://10.0.2.2:5173` ← emülatörde `localhost` emülatörün kendisidir |
| Aynı Wi-Fi'deki gerçek telefon | `http://<LAN-IP>:5173` (devserver bunu ekrana basıyor) |

Alternatif ve daha temiz yol — portu cihaza tünelle, böylece her yerde `localhost`
çalışır:

```bash
adb reverse tcp:5173 tcp:5173
```

`server.url` ile `http://` kullanılacaksa `"cleartext": true` şart; Android 9+
varsayılan olarak şifresiz HTTP'yi engelliyor.

---

## 5. Kabuk davranışı — yazıldı

Tamamı `assets/js/shell.js` ve `assets/js/dirtoggle.js` içinde.

> **Sözleşme:** `shell.js` `window.Capacitor` yoksa ilk satırlarda çıkar. Yani web
> sürümü etkilenmez, ayrı bir yapı (build) gerekmez, aynı dosyalar hem tarayıcıda
> hem kabukta çalışır. Yeni kabuk davranışı eklerken bu korunmalı.
>
> Proje paketleyici kullanmadığı için eklentilere `window.Capacitor.Plugins`
> üzerinden erişiliyor — `import` yok, olması da gerekmiyor. Kod ES5/IIFE stilinde,
> çünkü hedeflerden biri API 28'in eski WebView'i.

### 5.1 Donanım geri tuşu ✔

`@capacitor/app`'in `backButton` olayı yakalanıyor. Sıra:

1. Açık modal varsa kapanır — kural, onay, ayarlar ve bölüm seçici kutularının
   hepsi `.modal-back` kullandığı için tek kural yetiyor.
2. Ana menüde açık kampanya listesi varsa toplanır.
3. Oyun sayfasında → geldiği mod sayfasına (kampanya ya da günlük).
4. Kampanya / günlük sayfasında → ana menü.
5. Ana menüde → "Çıkmak istiyor musunuz?" onayı, sonra `App.exitApp()`.

> Geri tuşu yarım tahtayı **silmez**. Bilgi barındaki "ana menü" düğmesi siliyor ve
> bu yüzden onay istiyor; geri tuşu ise "çıkmadım, geri baktım" demektir — oyuncu
> döndüğünde kaldığı yerden devam eder.

### 5.2 Sağ tık sorunu ✔ — karar: **yön düğmesi**

Üç oyun sağ tıkla ters yönde ilerliyordu ve dokunmatikte sağ tık yok. Seçilen
çözüm: tahtanın altındaki düğme sırasına eklenen **↻ / ↺ düğmesi** (`PazuruDir`).
Basılıyken dokunuşlar döngüyü ters yönde ilerletir.

Neden diğer ikisi değil:

- **Uzun basma** — Nurikabe'de basılı tutup sürükleyerek boyama var, çakışıyor.
- **Çift dokunma** — tek dokunmanın tepkisini geciktiriyor, hızlı oynarken tökezliyor.

Sağ tık masaüstünde çalışmayı sürdürüyor ve düğmeye **göre** ters yöne gidiyor;
iki giriş yolu birbirini iptal etmiyor. Bağlandığı yerler:

- [games/slitherlink/game.js:410](../games/slitherlink/game.js#L410)
- [games/hashiwokakero/game.js:405](../games/hashiwokakero/game.js#L405)
- [games/nurikabe/game.js:425](../games/nurikabe/game.js#L425)

> Üç oyuna daha döngülü etkileşim eklenirse aynı `PazuruDir` kullanılmalı; yeni bir
> dokunma jesti icat edilmemeli.

### 5.3 Safe-area ✔

`campaign.html` ve `daily.html`'de `viewport-fit=cover` eksikti, eklendi — diğer
sayfalarda zaten vardı. `base.css` ve `menu.css` içindeki
`env(safe-area-inset-*)` dolguları da yerinde.

### 5.4 Splash ve durum çubuğu ✔

`SplashScreen.hide()` tahta ekrana gelince çağrılıyor (`#board` dolana kadar
`MutationObserver` bekliyor), menü sayfalarında hemen. **15 saniyelik üst sınır**
var: JS bir yerde patlarsa splash sonsuza kadar kalmasın.

`StatusBar` rengi `--bg` tokeninden okunuyor ve `PazuruTheme.onChange` ile temaya
bağlı — tema değişince durum çubuğu da değişiyor.

### 5.5 Dokunma ayrıntıları ✔

`base.css`'e eklendi: `overscroll-behavior: none` (tahtayı sürüklerken sayfanın
"aşağı çekip yenile" hareketini tetiklemesi veri kaybı demek) ve
`-webkit-touch-callout: none` (uzun basınca çıkan kopyala/paylaş balonu).
`touch-action: manipulation` ile `user-select: none` altı oyunda zaten vardı.

### 5.6 `localStorage` kökeni — sürpriz olmasın

Bütün ilerleme, cüzdan ve yarım tahtalar `localStorage`'da (`pazuru.progress.*`,
`pazuru.wallet`). Uygulama içinde köken `http://localhost:5173` değil,
`https://localhost` / `capacitor://localhost` olur. **Tarayıcıda biriktirdiğin
ilerleme uygulamaya geçmez.** Bu bir hata değil, beklenen davranış — ama test
ederken "ilerlemem gitti" diye paniklememek için bilmek gerekiyor.

---

## 6. Emülatörde denetlenecekler

### 6.1 Geçilenler

Emülatörde (Pixel 7 / API 34) ölçülerek doğrulandı. Dokunma testleri sahte tıklamayla
değil, `adb shell input tap` ile **gerçek dokunma** göndererek yapıldı — kullanıcı
hareketi gerektiren davranışlar (odak, klavye) yalnızca öyle ortaya çıkıyor.

| Denetim | Sonuç |
| :--- | :--- |
| Geri tuşu — açık kutuyu kapatır | ✔ |
| Geri tuşu — oyundan geldiği mod sayfasına (`campaign.html#kakuro`) | ✔ |
| Geri tuşu — mod sayfasından ana menüye | ✔ |
| Geri tuşu — ana menüde çıkış onayı, uygulama kapanmaz | ✔ *(hata bulundu, düzeltildi)* |
| Durum çubuğu rengi ve stili temayla uyumlu | ✔ *(hata bulundu, düzeltildi)* |
| Arka plana alıp dönünce sayaç, tahta ve kayıt korunuyor | ✔ |
| Splash süresi ve boş ekran | ✔ açılış 1,4 sn, içerik 1,1 sn'de hazır |
| Kampanya seviyesi açılışı (6 oyun × 4 seviye) | ✔ 176–322 ms, JS hatası yok |
| Sayı girişi — gerçek dokunmayla rakam yazılıyor ve siliniyor | ✔ *(hata bulundu, düzeltildi)* |
| Çizgi/döngü türlerinde dokunma hamle yapıyor | ✔ |
| Yatay mod | ✘ tahta kullanılamaz küçülüyordu → **dikey kilit** eklendi |
| Uygulama adı ve sürümü | ✔ "Pazuru", versionName 1.0 |
| Tek ekrana sığma (sayı klavyesi eklendikten sonra) | ✔ 90 ölçümde kaydırma yok |

**Bulunan üç hata:**

1. **Ana menüde geri tuşu sormadan çıkıyordu.** `confirm.js` yalnızca oyun sayfalarına
   bağlıydı, `shell.js`'in onay dalı devreye giremiyordu. `index.html`'e eklendi.
2. **Durum çubuğu tema rengini almıyordu.** Splash kapanışı `shell.js`'in çağrısını
   eziyor; renk tutuyor, style `DARK`'a düşüyordu. Splash sonrası ve arka plandan
   dönüşte yeniden boyanıyor (`repaintSoon`).
3. **Hücreye basınca sayı klavyesi hiç açılmıyordu.** `numinput.js` yalnızca
   `(pointer: coarse)`'a bakıyordu; emülatör fare işaretçisi bildirdiği için false
   dönüyordu. Sonradan bu mekanizma tamamen kaldırıldı — yerine oyun içi 5×2 tuş
   takımı geldi (§6.3).

### 6.2 Kalanlar

Ölçülemeyen, göz kararı verilecek ya da ikinci cihazı gerektirenler:

- [ ] **Eski WebView'li cihazda** (Nexus 5 / API 28) tur: JS hatası, düzen, hız.
      İkinci AVD hazır ama henüz açılmadı. `chrome://inspect` ile konsol izlenebilir.
- [ ] **↻/↺ yön düğmesi** gerçek parmakla kullanışlı mı. Simge, yanındaki geri al `↶` /
      ileri `↷` ile karışabiliyor — karar verilmedi (bkz. `TODO.md`).
- [ ] Çentikli cihazda üst şerit ve süre çipinin kırpılması — ölçümde taşma yok ama
      göz kontrolü yapılmadı.
- [ ] Alt hareket çubuğunun düğme sırasını örtmesi — ölçümde 67 px pay var, gözle bakılmadı.
- [ ] Tema değiştirme düğmesiyle durum çubuğunun anlık güncellenmesi (kod var, elle denenmedi).
- [ ] Uygulama **ikonu** — ad doğru ama ikon hâlâ Capacitor varsayılanı (§7).
- [ ] Bir bölümü baştan sona oynayıp kazanma akışı: ödül, coin, "sonraki seviye" düğmesi.

### 6.3 Sonradan eklenenler

§6 listesi yazıldıktan sonra girenler, ikisi de emülatörde doğrulandı:

- **Oyun içi sayı klavyesi.** Cihazın klavyesi kullanılmıyor; tahtanın altında 5×2 tuş
  takımı var (1–9 ve ⌫), ızgaranın kabul etmediği rakamlar soluk. Yalnızca sayı giren
  türlerde yüklenir.
- **Hazır kampanya seviyeleri.** Seviyeler `assets/levels/` altında; üretim beklemesi
  kalktı (12×12 Kakuro 1,6 sn → ~250 ms). Üretici: `npm run levels`.

> **Not:** WebView içeriğini masaüstü Chrome'dan gerçek geliştirici araçlarıyla
> inceleyebilirsin: `chrome://inspect` → emülatördeki WebView. Konsol, ağ, DOM — hepsi
> çalışır. Betikle sürmek için `adb forward tcp:9222 localabstract:webview_devtools_remote_<pid>`.

---

## 7. Yayın öncesi (sonraki tur)

- Uygulama ikonu ve splash görselleri — `@capacitor/assets` tek kaynaktan üretir
- `versionCode` / `versionName` — `android/app/build.gradle`
- İmzalama anahtarı (keystore) — **kaybedilirse uygulama bir daha güncellenemez**, yedekle
- Release derlemesi: `cd android && ./gradlew bundleRelease` → `.aab`
- Reklam entegrasyonu: seviye sonundaki **📺 Reklam İzle (2× Kazanç)** düğmesi şu an
  akışı yalnızca simüle ediyor (bkz. README, coin ekonomisi bölümü)
- `appId` gözden geçirilecekse **ilk yayından önce** (§2.1)

---

## 8. iOS

**Windows'ta iOS simülatörü çalıştırmak mümkün değil.** Xcode yalnızca macOS'ta
çalışır; bu teknik bir engel, aşılabilir bir zorluk değil. Seçenekler:

1. Bir Mac'e erişmek (kendi ya da ödünç) — `npx cap add ios` sonrası akış Android'inkine benzer
2. Bulut Mac / CI (Codemagic, MacinCloud, GitHub Actions'ın macOS koşucuları)
3. Önce Android'i yayınlayıp iOS'u sonraki tura bırakmak

Kod tarafında iOS için ek iş az — Capacitor katmanı aynı, `webDir` aynı, `shell.js`
aynı. Farklar: safe-area davranışı (iOS'ta daha belirgin), `StatusBar` kipi ve App
Store'un ayrı inceleme süreci.

---

## Kalan sıra

```
1. §6.2'deki kalan denetimler                 ← sıradaki iş
   · Nexus 5 / API 28 turu (eski WebView)
   · göz kararı verilecek maddeler
2. §6.2'den çıkan düzeltmeler
3. Uygulama ikonu ve splash görselleri        (§7)
4. Yayın hazırlığı: imzalama, versionCode     (§7)
```

Kurulum, kod ve emülatör tarafında engel yok. Bütün yol haritası (mobil + oyun)
depo kökündeki `TODO.md` içinde.
