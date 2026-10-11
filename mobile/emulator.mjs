/* Pazuru — emülatörü açar (bilgisayar her kapandığında gerekir).
 *
 * Emülatör bir programdır; makine kapanınca kapanır. AVD'ler ve içine kurulu
 * uygulama SİLİNMEZ — sanal diskte durur, yalnızca yeniden başlatılması gerekir.
 *
 *   npm run emu                 Pixel 7 / API 34 (günlük test cihazı, en hızlı açılan)
 *   npm run emu -- --yeni       Pixel 7 / API 36 (hedef SDK ile aynı sürüm)
 *   npm run emu -- --eski       Nexus 5 / API 28 (eski WebView turu için)
 *   npm run emu -- --yazilim    ekran siyah kalırsa: yazılımsal render (yavaş ama sağlam)
 *
 * **API 36 neden ayrı bir cihaz:** hedef SDK 35'ten itibaren Android kenardan kenara
 * çizimi zorunlu kılıyor ve `StatusBar.setBackgroundColor`'ı etkisizleştiriyor. Yani
 * safe-area dolguları ve sistem çubuklarının rengi API 34 imajında GERÇEKÇİ ÖLÇÜLMEZ;
 * o ekranlara dokunan bir değişiklik --yeni ile de denenmelidir. İlk açılışı uzun
 * sürüyor (entegre GPU'da birkaç dakika), sonrakiler hızlanır.
 *
 * Terminali kapatmadan bırak: emülatör bu süreçle birlikte kapanır.
 */
import { spawn, execFileSync } from 'node:child_process';
import path from 'node:path';

const SDK = process.env.ANDROID_HOME || path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk');
const emulator = path.join(SDK, 'emulator', 'emulator.exe');
const adb = path.join(SDK, 'platform-tools', 'adb.exe');

const avd = process.argv.includes('--eski') ? 'Pazuru_Nexus5_API28'
  : process.argv.includes('--yeni') ? 'Pazuru_Pixel7_API36'
  : 'Pazuru_Pixel7_API34';

/* Render arka ucu ANGLE'a sabitlendi. Varsayılan "-gpu host" bu makinenin entegre
   GPU'sunda tıkanıyordu: uygulama sorunsuz çalışırken emülatör penceresi SİYAH
   kalıyor, logcat'te kare süreleri 30–60 SANİYE'ye çıkıyordu (app_time_stats
   avg=59993ms) ve adb screencap boş kare veriyordu. ANGLE ile kare süreleri normale
   döndü. Yine siyah ekran görürsen sıradaki seçenek: --yazilim (swiftshader). */
const gpu = process.argv.includes('--yazilim') ? 'swiftshader_indirect' : 'angle_indirect';

/* Zaten açıksa ikinci kez başlatma: iki emülatör aynı anda RAM'i tüketiyor. */
try {
  const cihazlar = execFileSync(adb, ['devices'], { encoding: 'utf8' });
  if (/emulator-\d+\s+device/.test(cihazlar)) {
    console.log('Emülatör zaten açık:\n' + cihazlar.trim());
    console.log('\nUygulamayı kurmak/güncellemek için:  npm run app');
    process.exit(0);
  }
} catch { /* adb yoksa aşağıda zaten patlar */ }

console.log(`${avd} açılıyor… (ilk açılış 30–70 sn sürer, render: ${gpu})`);
console.log('Bu pencereyi açık bırak — kapatırsan emülatör de kapanır.\n');

const p = spawn(emulator, ['-avd', avd, '-no-snapshot', '-no-audio', '-gpu', gpu], { stdio: 'inherit' });
p.on('exit', (code) => process.exit(code ?? 0));
