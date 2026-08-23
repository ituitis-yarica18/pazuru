# Mobil kabuk — yapılacaklar (asıl geliştirme bilgisayarında)

Bu dosya bir **yapılacaklar listesidir**, tamamlanmış bir kurulum anlatımı değil. Pazuru şu an
yalnızca web olarak çalışıyor; telefon tarayıcısından test edilebiliyor ama ortada kurulabilir
bir Android uygulaması **yok**. Aşağıdakiler o boşluğu kapatmak için gereken adımlar.

Yazıldığı tarih: 2026-08-23. Yazıldığı ortamda kasten hiçbir kurulum yapılmadı — bütün adımlar
hedef bilgisayarda ilk kez uygulanacak.

---

## 0. Durum: elimizde ne var, ne yok

`mobile/` klasörüne bir Capacitor katmanı **planlanmış**, bağımlılıkları seçilmiş, ama proje
hiç oluşturulmamış. Depoda izlenen dosyalar yalnızca şunlar:

```
mobile/package.json          ✓ bağımlılıklar ve betikler tanımlı
mobile/package-lock.json     ✓
mobile/shots.mjs             ✓ Playwright ile mobil ölçü denetimi (çalışıyor)
```

**Eksik olanlar** — `package.json` bunlara atıf yapıyor ama dosyalar yok:

| Eksik | Ne işe yarar |
| :--- | :--- |
| `capacitor.config.json` | Uygulama kimliği, adı, `webDir`, eklenti ayarları |
| `sync-web.mjs` | Web kökünü `mobile/www/`ye kopyalar — `npm run sync/android/live` bunu çağırıyor |
| `mobile/android/` | Gerçek Android Studio projesi (`npx cap add android` üretir) |

Bu yüzden bugün `npm run android` yazılırsa **"Cannot find module sync-web.mjs"** hatası verir.
Sıra önemli: önce iskelet, sonra Studio, sonra emülatör.

`mobile/node_modules/` `.gitignore`'da — hedef bilgisayarda `mobile/` içinde `npm install`
çalıştırmayı unutma.

---

## 1. Ön koşullar

| Gereksinim | Sürüm | Kontrol komutu |
| :--- | :--- | :--- |
| Node.js | 18+ (Capacitor 6 şartı) | `node -v` |
| JDK | **17** — Java 8/11 **yetmez** | `java -version` |
| Android Studio | Hedgehog (2023.1) veya yenisi | — |
| Android SDK | Platform **34** + Build-Tools 34 | — |
| Donanım sanallaştırma | BIOS'ta açık | `systeminfo` → "Hyper-V Requirements" |

> **JDK notu:** Android Studio kendi JDK'sını (JBR 17) getirir ve Gradle'ı ona yönlendirebilirsin
> (Settings → Build, Execution, Deployment → Build Tools → Gradle → **Gradle JDK: jbr-17**).
> Yani sistem geneline ayrıca JDK 17 kurmak şart değil, ama komut satırından `gradlew`
> çalıştıracaksan gerekir.

---

## 2. Adım 1 — Capacitor iskeleti

Bu adım hiçbir kurulum gerektirmez, sadece dosya oluşturmak ve `npm install`.

### 2.1 `mobile/capacitor.config.json`

```json
{
  "appId": "com.pazuru.app",
  "appName": "Pazuru",
  "webDir": "www",
  "android": {
    "backgroundColor": "#111418"
  },
  "plugins": {
    "SplashScreen": {
      "launchShowDuration": 800,
      "launchAutoHide": true,
      "backgroundColor": "#111418",
      "androidScaleType": "CENTER_CROP"
    },
    "StatusBar": {
      "style": "DARK",
      "backgroundColor": "#111418"
    }
  }
}
```

> **`appId` bir kere seçilir.** Google Play'e yüklendikten sonra değiştirilemez — uygulamanın
> kalıcı kimliğidir. Ters alan adı biçiminde olmalı, tire içeremez. Kendi alan adın varsa
> `com.<alanadın>.pazuru` kullan.
>
> Renkleri `assets/css/base.css` içindeki tema değişkenlerinden alıp buraya birebir yazmak
> gerekiyor — açılışta kabuğun rengiyle sayfanın rengi tutmazsa göz alıcı bir "flaş" oluyor.

### 2.2 `mobile/sync-web.mjs`

Görevi: web kökünü (`..`) `mobile/www/` içine kopyalamak. **Web kökü bu katmandan habersiz
kalmalı** — `package.json`'daki açıklama da bunu söylüyor; kopyalama tek yönlü, kaynak dosyalara
asla dokunulmaz.

Kopyalanacaklar: `index.html`, `campaign.html`, `daily.html`, `assets/`, `games/`
Kopyalanmayacaklar: `mobile/`, `.git/`, `.claude/`, `tools/`, `node_modules/`, `*.md`

`--live` bayrağı ise kopyalama yerine `capacitor.config.json`'a bir `server` bloğu yazmalı
(canlı yenileme için, ayrıntısı §5'te):

```json
"server": { "url": "http://10.0.2.2:5173", "cleartext": true }
```

`--live` olmadan çalıştırıldığında bu blok **kaldırılmalı**, yoksa mağazaya giden yapı da
geliştirme sunucusuna bakmaya çalışır — bu, dağıtılmış bir uygulamayı bozan klasik hatadır.

### 2.3 Android projesini üret

```bash
cd mobile
npm install
npm run sync          # www/ oluşsun — cap add bunu arıyor
npx cap add android   # mobile/android/ üretilir
```

`mobile/android/` **depoya girmeli** (`.gitignore` yalnızca `android/build/`, `android/app/build/`,
`android/.gradle/` ve `local.properties`'i dışlıyor — doğru ayarlanmış).

---

## 3. Adım 2 — Android Studio ve emülatör

### 3.1 Kurulum

```powershell
winget install Google.AndroidStudio
```

İlk açılışta sihirbaz "Standard" kurulumu önerir; kabul et. Sonra **SDK Manager**'dan şunların
işaretli olduğunu doğrula:

- Android SDK Platform **34**
- Android SDK Build-Tools **34**
- Android SDK Platform-Tools
- Android Emulator
- **Google APIs Intel x86_64 Atom System Image** (API 34)

Toplam disk: Studio + SDK + bir sistem imajı ≈ **12–15 GB**.

### 3.2 Sanal cihaz (AVD)

Device Manager → Create Device. İki cihaz oluştur, çünkü ikisi farklı şeyi yakalar:

| Cihaz | Neden |
| :--- | :--- |
| **Pixel 8 / API 34** | Güncel referans; çentik + hareket çubuğu (safe-area) davranışı |
| **Küçük ekranlı, API 26–28** | En dar ekran ve **eski WebView** — düzen ve JS uyumu burada kırılır |

Eski API'li ikinci cihaz önemli: laptopundaki Chrome güncel, ucuz bir Android telefondaki
WebView iki yıl geride olabilir ve `shots.mjs` bunu göremez.

### 3.3 Çalıştır

```bash
cd mobile
npm run android          # sync + cap sync + cap open android
# ya da doğrudan:
npx cap run android --list    # hedefleri listeler
npx cap run android           # seçtiğin emülatörde başlatır
```

İlk Gradle derlemesi bağımlılıkları indirdiği için uzun sürer (5–15 dk); sonrakiler hızlıdır.

---

## 4. Emülatörde canlı yenileme

`tools/devserver.js` kaynak değişince açık sekmeleri yeniliyor. Aynısını emülatörde de
kullanabilirsin, ama **adres farklı**:

| Nereden bakıyorsun | Adres |
| :--- | :--- |
| Geliştirme bilgisayarının tarayıcısı | `http://localhost:5173` |
| **Android emülatörü** | `http://10.0.2.2:5173` ← emülatörde `localhost` emülatörün kendisidir |
| Aynı Wi-Fi'deki gerçek telefon | `http://<LAN-IP>:5173` (devserver bunu ekrana basıyor) |

Alternatif ve daha temiz yol — portu cihaza tünelle, böylece her yerde `localhost` çalışır:

```bash
adb reverse tcp:5173 tcp:5173
```

`server.url` ile `http://` kullanacaksan `"cleartext": true` şart; Android 9+ varsayılan olarak
şifresiz HTTP'yi engelliyor.

---

## 5. Kabuk davranışı — yazılması gereken kod

Bunlar tarayıcıda **hiç görünmez**, yalnızca gerçek kabukta ortaya çıkar. Bağımlılıklar
`package.json`'da zaten var (`@capacitor/app`, `@capacitor/splash-screen`, `@capacitor/status-bar`)
ama hiçbiri henüz kullanılmıyor.

### 5.1 Donanım geri tuşu — *en kritik madde*

Android'de geri tuşuna basıldığında WebView'de gidilecek yer yoksa **uygulama kapanır**. Yarım
kalmış bir bulmacadan çıkarken bu çok kötü bir deneyim. `@capacitor/app` ile yakalanmalı:

- Oyun sayfasındaysa → geldiği moda dön (kampanya ya da günlük)
- Kural modalı açıksa → önce modalı kapat
- Ana sayfadaysa → "Çıkmak istiyor musun?" onayı, sonra `App.exitApp()`

### 5.2 Sağ tık sorunu — *tasarım kararı gerektiriyor*

Üç oyun sağ tıkla ters yönde ilerliyor ve dokunmatikte sağ tık **yoktur**:

- [games/slitherlink/game.js:412](games/slitherlink/game.js#L412)
- [games/hashiwokakero/game.js:407](games/hashiwokakero/game.js#L407)
- [games/nurikabe/game.js:431](games/nurikabe/game.js#L431)

Telefonda karşılığı ne olacak? Üç seçenek: **uzun basma**, tahtanın altında bir **yön düğmesi**
(ileri/geri kipi), ya da **çift dokunma**. Nurikabe'de sürükleyerek boyama olduğu için uzun
basma orada çakışabilir — bu yüzden karar oyun bazında verilmeli. Emülatöre geçmeden, telefon
tarayıcısında test ederken de denenebilir.

### 5.3 Safe-area (çentik ve alt hareket çubuğu)

Depoda `safe-area` geçen tek bir satır yok ve viewport meta etiketlerinde `viewport-fit=cover`
eksik. Çentikli cihazda üst şerit, hareket çubuğu olan cihazda alt düğme sırası kırpılır.

- Bütün `index.html` dosyalarında:
  `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`
- `assets/css/base.css` içinde `env(safe-area-inset-top/bottom)` dolgusu

### 5.4 Splash ve durum çubuğu

Açılışta `SplashScreen.hide()` çağrılmalı (tahta üretimi bitince — bazı seviyelerde üretim
saniyeler sürüyor, splash'i erken kapatmak boş ekran gösterir). `StatusBar` rengi temayla
eşleşmeli; tema değiştirilebiliyorsa durum çubuğu da güncellenmeli.

### 5.5 Dokunma ayrıntıları

`touch-action: manipulation` ve `user-select: none` altı oyunun `style.css`'inde **zaten var** —
bu iyi. Eksik kalanlar:

- `-webkit-touch-callout: none` — uzun basınca çıkan "kopyala/paylaş" balonunu engeller
- `overscroll-behavior: none` — tahtayı sürüklerken sayfanın "yenile" hareketini tetiklemesini engeller

### 5.6 `localStorage` kökeni — sürpriz olmasın

Bütün ilerleme, cüzdan ve yarım tahtalar `localStorage`'da (`pazuru.progress.*`, `pazuru.wallet`).
Uygulama içinde köken `http://localhost:5173` değil, `https://localhost` / `capacitor://localhost`
olur. **Tarayıcıda biriktirdiğin ilerleme uygulamaya geçmez.** Bu bir hata değil, beklenen
davranış — ama test ederken "ilerlemem gitti" diye paniklememek için bilmek gerekiyor.

---

## 6. Emülatörde denetlenecekler (kontrol listesi)

Tarayıcı testinin **söyleyemediği**, yalnızca burada anlaşılacak şeyler:

- [ ] Geri tuşu her ekranda doğru davranıyor mu, uygulama beklenmedik yerde kapanıyor mu
- [ ] Çentikli cihazda üst şerit ve süre çipi kırpılıyor mu
- [ ] Alt hareket çubuğu, tahtanın altındaki düğme sırasını örtüyor mu
- [ ] Splash ekranı ne kadar duruyor, kapanınca boş ekran görünüyor mu
- [ ] Durum çubuğu rengi tema ile uyumlu mu
- [ ] **Eski WebView'li cihazda** (API 26–28) JS hatası var mı — konsol için `chrome://inspect`
- [ ] 12×12 Kakuro üretimi emülatörde ne kadar sürüyor (masaüstünde 0,4–5 sn; telefon çok daha yavaş)
- [ ] Uygulama arka plana alınıp geri dönülünce süre sayacı ve yarım tahta korunuyor mu
- [ ] Telefon döndürülünce (yatay mod) tahta ne oluyor — kilitlensin mi?
- [ ] Uygulama ikonu ve adı doğru mu

> **Not:** WebView içeriğini masaüstü Chrome'dan gerçek geliştirici araçlarıyla inceleyebilirsin:
> Chrome'da `chrome://inspect` → emülatördeki WebView. Konsol, ağ, DOM — hepsi çalışır.

---

## 7. Yayın öncesi (sonraki tur)

- Uygulama ikonu ve splash görselleri — `@capacitor/assets` tek kaynaktan üretir
- `versionCode` / `versionName` — `android/app/build.gradle`
- İmzalama anahtarı (keystore) — **kaybedilirse uygulama bir daha güncellenemez**, yedekle
- Release derlemesi: `cd android && ./gradlew bundleRelease` → `.aab`
- Reklam entegrasyonu: seviye sonundaki **📺 Reklam İzle (2× Kazanç)** düğmesi şu an akışı
  yalnızca simüle ediyor (bkz. README, coin ekonomisi bölümü)

---

## 8. iOS

**Windows'ta iOS simülatörü çalıştırmak mümkün değil.** Xcode yalnızca macOS'ta çalışır; bu
teknik bir engel, aşılabilir bir zorluk değil. Seçenekler:

1. Bir Mac'e erişmek (kendi ya da ödünç) — `npx cap add ios` sonrası akış Android'inkine benzer
2. Bulut Mac / CI (Codemagic, MacinCloud, GitHub Actions'ın macOS koşucuları)
3. Önce Android'i yayınlayıp iOS'u sonraki tura bırakmak

Kod tarafında iOS için ek iş az — Capacitor katmanı aynı, `webDir` aynı. Farklar: safe-area
davranışı (iOS'ta daha belirgin), `StatusBar` kipi ve App Store'un ayrı inceleme süreci.

---

## Özet sıra

```
1. mobile/ içinde npm install
2. capacitor.config.json yaz            (§2.1)
3. sync-web.mjs yaz                     (§2.2)
4. npm run sync && npx cap add android  (§2.3)
5. Android Studio + SDK 34 + iki AVD    (§3)
6. npx cap run android                  (§3.3)
7. §5'teki kabuk kodunu yaz             ← asıl geliştirme burada
8. §6 kontrol listesini emülatörde geç
```

1–4 arası kurulum gerektirmez, birkaç dakikadır. 5. adım indirme beklemesi. Asıl iş 7. adımda.
