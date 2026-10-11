/* Pazuru — Google Play'e yüklenecek paketi üretir.
 *
 *   npm run release        →  android/app/build/outputs/bundle/release/app-release.aab
 *
 * install-app.mjs'in yayın karşılığı. Sırayla: yayın öncesi denetimler → web
 * dosyalarını kopyala → Capacitor'a aktar → .aab derle.
 *
 * Denetimler neden burada: ikisi de sessizce bozuk bir paket üretiyor ve hata
 * ancak mağazada ya da oyuncunun telefonunda görülüyor.
 *   · capacitor.config.json'daki `server` bloğu (npm run live'dan kalma) paketi
 *     geliştirme bilgisayarına bağlanmaya çalıştırır → oyuncuda boş ekran.
 *   · keystore.properties yoksa paket imzasız çıkar → Play reddeder.
 *
 * Tam süreç ve Play Console adımları: mobile/yayin.md
 */
import { execFileSync, execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const AAB = 'android/app/build/outputs/bundle/release/app-release.aab';

function calistir(baslik, fn) {
  process.stdout.write(baslik.padEnd(34));
  try { fn(); console.log('✓'); }
  catch (e) { console.log('✗'); console.error('\n' + (e.stdout?.toString() || e.message)); process.exit(1); }
}

/* Gradle JAVA_HOME olmadan çalışmaz; hatası anlaşılmaz olduğu için önce burada bakılır.
   Capacitor 8 JDK 21 istiyor (bkz. android/app/capacitor.build.gradle). */
if (!process.env.JAVA_HOME) {
  console.error('JAVA_HOME tanımlı değil. JDK 21 gerekiyor — bkz. mobile/kurulum.md §1.');
  process.exit(1);
}

const cfg = JSON.parse(readFileSync('capacitor.config.json', 'utf8'));
if (cfg.server) {
  console.error('capacitor.config.json içinde bir `server` bloğu var:');
  console.error('  ' + JSON.stringify(cfg.server));
  console.error('\nBu "npm run live" kalıntısı. Mağazaya giden paket senin bilgisayarına');
  console.error('bağlanmaya çalışır ve oyuncuda boş ekran açılır. Kaldırmak için:');
  console.error('  node sync-web.mjs');
  process.exit(1);
}

const imzaVar = existsSync(path.join('android', 'keystore.properties'));

calistir('web dosyaları kopyalanıyor', () => execSync('node sync-web.mjs', { stdio: 'pipe' }));
calistir('Capacitor aktarımı', () => execSync('npx cap sync android', { stdio: 'pipe' }));
/* Tam yol + kabuk: Windows .bat dosyalarını Node doğrudan çalıştırmıyor (EINVAL)
   ve PATH'te aranmasın diye yol tırnak içinde veriliyor. */
calistir('.aab derleniyor', () =>
  execSync(`"${path.resolve('android', 'gradlew.bat')}" bundleRelease -q`,
    { cwd: 'android', stdio: 'pipe' }));

console.log('\n' + AAB);

if (imzaVar) {
  console.log('\nPaket imzalandı. Play Console → Üretim → Yeni sürüm oluştur.');
  console.log('İmzayı doğrulamak için:');
  console.log(`  & "$env:JAVA_HOME\\bin\\keytool.exe" -printcert -jarfile ${AAB.replace(/\//g, '\\')}`);
} else {
  console.log('\n*** UYARI: android/keystore.properties yok — bu paket İMZASIZ. ***');
  console.log('Play imzasız paketi kabul etmez. Anahtarı üretmek için: mobile/yayin.md §1');
  process.exitCode = 1;
}
