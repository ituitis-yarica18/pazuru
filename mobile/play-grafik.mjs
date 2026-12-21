/* Pazuru — Play Console'un "öne çıkan grafik" alanı için 1024×500 görsel.
 *
 *   npm run play-grafik        →  assets/play-feature-1024x500.png
 *
 * Simge assets/icon.svg'den, telefon kareleri store/ içindeki gerçek ekran
 * görüntülerinden alınıyor; yani tasarım değişip `npm run store` yeniden
 * çalıştırılınca bu görsel de aynı komutla tazelenir. Play bu görselde
 * saydamlık kabul etmiyor, bu yüzden zemin düz bir degrade.
 */
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const CIKTI = 'assets/play-feature-1024x500.png';
const veri = (yol, tip) => `data:${tip};base64,${readFileSync(yol).toString('base64')}`;

const ikon = veri('assets/icon.svg', 'image/svg+xml');
// Oyunun kendi yazı tipi (Faz B2): grafik uygulamadaki ekranlarla aynı görünsün.
const font = veri('../assets/fonts/nunito-latin.woff2', 'font/woff2');
const kareler = ['store/3-kakuro.png', 'store/2-kenken.png', 'store/4-nurikabe.png']
  .map(y => veri(y, 'image/png'));

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
  @font-face { font-family: "Nunito"; src: url(${font}) format("woff2"); font-weight: 400 800; }
  * { margin: 0; box-sizing: border-box; }
  body { width: 1024px; height: 500px; overflow: hidden;
         font-family: "Nunito", "Segoe UI", system-ui, sans-serif; color: #e9f2fb;
         background: linear-gradient(135deg, #2f6aa8 0%, #1d4470 45%, #14233a 100%); }
  .sol { position: absolute; left: 64px; top: 0; bottom: 0; width: 420px;
         display: flex; flex-direction: column; justify-content: center; gap: 18px; }
  .marka { display: flex; align-items: center; gap: 20px; }
  .marka img { width: 96px; height: 96px; border-radius: 22px;
               box-shadow: 0 8px 24px rgba(0,0,0,.35); }
  h1 { font-size: 72px; font-weight: 700; letter-spacing: -1px; }
  p { font-size: 26px; line-height: 1.3; color: #cfe8ff; }
  .turler { font-size: 17px; color: #9cc4ea; letter-spacing: .3px; }
  .tel { position: absolute; width: 210px; height: 373px; border-radius: 26px;
         border: 6px solid #0b0f14; overflow: hidden; background: #0e1116;
         box-shadow: 0 18px 40px rgba(0,0,0,.5); }
  .tel img { width: 100%; display: block; }
  .t1 { left: 540px; top: 92px;  transform: rotate(-6deg); }
  .t3 { left: 790px; top: 92px;  transform: rotate(6deg); }
  .t2 { left: 662px; top: 52px;  z-index: 2; }
</style></head><body>
  <div class="sol">
    <div class="marka"><img src="${ikon}"><h1>Pazuru</h1></div>
    <p>Six classic logic puzzles,<br>one calm game.</p>
    <div class="turler">Kakuro · KenKen · Futoshiki · Slitherlink · Nurikabe · Hashiwokakero</div>
  </div>
  <div class="tel t1"><img src="${kareler[0]}"></div>
  <div class="tel t3"><img src="${kareler[2]}"></div>
  <div class="tel t2"><img src="${kareler[1]}"></div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 500 } });
await page.setContent(html, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: CIKTI, type: 'png', omitBackground: false });
await browser.close();
console.log(CIKTI + '  (1024×500, saydamlıksız)');
