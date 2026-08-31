/* Pazuru — kodu derleyip açık emülatöre kurar ve başlatır.
 *
 *   npm run app
 *
 * Sırayla: web dosyalarını www/ya kopyala → Capacitor'a aktar → APK derle →
 * emülatöre kur → uygulamayı aç. Kodda bir şey değiştirdiğinde tek çalıştırman
 * gereken komut budur.
 */
import { execFileSync, execSync } from 'node:child_process';
import path from 'node:path';

const SDK = process.env.ANDROID_HOME || path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk');
const adb = path.join(SDK, 'platform-tools', 'adb.exe');
const APK = 'android/app/build/outputs/apk/debug/app-debug.apk';
const UYGULAMA = 'com.pazuru.app/.MainActivity';

function calistir(baslik, fn) {
  process.stdout.write(baslik.padEnd(34));
  try { fn(); console.log('✓'); }
  catch (e) { console.log('✗'); console.error('\n' + (e.stdout?.toString() || e.message)); process.exit(1); }
}

/* Gradle JAVA_HOME olmadan çalışmaz; hatası anlaşılmaz olduğu için önce burada bakılır. */
if (!process.env.JAVA_HOME) {
  console.error('JAVA_HOME tanımlı değil. Kurulumda ayarlanmıştı — bkz. mobile/kurulum.md §1.');
  process.exit(1);
}

/* Emülatör açık değilse derlemeye başlamanın anlamı yok. */
const cihazlar = execFileSync(adb, ['devices'], { encoding: 'utf8' });
if (!/emulator-\d+\s+device/.test(cihazlar)) {
  console.error('Açık emülatör yok. Önce başka bir terminalde:  npm run emu');
  process.exit(1);
}

calistir('web dosyaları kopyalanıyor', () => execSync('node sync-web.mjs', { stdio: 'pipe' }));
calistir('Capacitor aktarımı', () => execSync('npx cap sync android', { stdio: 'pipe' }));
/* Tam yol + kabuk: Windows .bat dosyalarını Node doğrudan çalıştırmıyor (EINVAL),
   PATH'te de aramasın diye yol tırnak içinde veriliyor. */
calistir('APK derleniyor', () =>
  execSync(`"${path.resolve('android', 'gradlew.bat')}" assembleDebug -q`,
    { cwd: 'android', stdio: 'pipe' }));
calistir('emülatöre kuruluyor', () => execFileSync(adb, ['install', '-r', APK], { stdio: 'pipe' }));
calistir('uygulama başlatılıyor', () => {
  execFileSync(adb, ['shell', 'am', 'force-stop', 'com.pazuru.app']);
  execFileSync(adb, ['shell', 'am', 'start', '-n', UYGULAMA], { stdio: 'pipe' });
});

console.log('\nHazır — emülatör penceresine geç.');
