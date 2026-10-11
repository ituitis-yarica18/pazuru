/* Pazuru — Play Console'un mağaza sayfası için istediği 512×512 simge.
 *
 *   npm run play-ikon          →  assets/play-icon-512.png
 *
 * Uygulamanın kendi simgesinden ayrı: Play saydamlık KABUL ETMİYOR ve tek bir
 * düz PNG istiyor (uyarlanabilir katmanlar değil). Kaynak yine assets/icon.svg,
 * yani iki simge birbirinden ayrı düşmez.
 *
 * sharp doğrudan bağımlılık değil; @capacitor/assets'in içinden kullanılıyor.
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const sharp = require(require.resolve('sharp', {
  paths: [new URL('./node_modules/@capacitor/assets', import.meta.url).pathname.replace(/^\//, '')]
}));

const CIKTI = 'assets/play-icon-512.png';
await sharp('assets/icon.svg', { density: 384 })
  .resize(512, 512)
  .flatten({ background: '#14233A' })   // saydamlık yok: Play reddediyor
  .png()
  .toFile(CIKTI);
console.log(CIKTI + '  (512×512, saydamlıksız)');
