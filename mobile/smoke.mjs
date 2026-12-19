/* Pazuru — hızlı duman testi.
 *
 * fit.mjs düzeni, shots.mjs dokunma hedeflerini ölçüyor; ikisi de yalnızca OYUN
 * sayfalarına bakıyor. Bu betik menü sayfalarını ve durum geçişlerini kapsar:
 * her sayfa JS hatası vermeden açılıyor mu, moda girmeden açılan oyun sayfası
 * yönlendirme ekranını basıyor mu, kampanyası bitmiş oyuncu doğru ekranı
 * görüyor mu?
 *
 *   node tools/devserver.js      (web kökünde, ayrı bir terminalde)
 *   npm run smoke                (mobile/ içinde)
 *
 * Hata bulursa çıkış kodu 1'dir.
 */
import { chromium } from 'playwright';
const base = 'http://localhost:5173';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, locale: 'tr-TR' });
const page = await ctx.newPage();
await page.addInitScript(() => { window.EventSource = function () { return { close() {} }; }; });
const hatalar = [];
page.on('pageerror', e => hatalar.push('PAGEERROR ' + e.message));
page.on('console', m => { if (m.type() === 'error') hatalar.push('CONSOLE ' + m.text()); });

async function ac(url, ad) {
  const n = hatalar.length;
  await page.goto(base + url, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(400);
  const yeni = hatalar.slice(n);
  console.log((yeni.length ? 'x ' : '· ') + ad.padEnd(34) + (yeni.length ? yeni.join(' | ') : 'temiz'));
}

for (const [u, a] of [['/index.html','ana menü'],['/campaign.html','kampanya'],['/daily.html','günlük'],['/privacy.html','gizlilik']]) await ac(u, a);
for (const g of ['futoshiki','kakuro','kenken','slitherlink','nurikabe','hashiwokakero'])
  await ac(`/games/${g}/index.html?mode=campaign&level=100`, g + ' seviye 100');
await ac('/games/kakuro/index.html', 'moda girmeden (bounce)');

/* Kampanyası bitmiş oyuncu: bütün türlerde 100 seviye tamam. */
await page.goto(base + '/index.html');
await page.evaluate(() => {
  const all = {};
  for (const g of window.PazuruGames.list) {
    all[g.id] = {};
    for (let i = 1; i <= 100; i++) all[g.id][i] = { time: 60, hints: 0, at: '2026-10-10' };
  }
  localStorage.setItem('pazuru.progress.campaign', JSON.stringify(all));
});
await ac('/index.html', 'bitmiş kampanya — ana menü');
const satirlar = await page.$$eval('.cr-level', els => els.map(e => e.textContent.trim()));
console.log('  satırlar:', JSON.stringify(satirlar));
const linkler = await page.$$eval('.camp-row', els => els.map(e => e.getAttribute('href')));
console.log('  bağlantılar:', JSON.stringify(linkler.slice(0, 2)), '...');
await ac('/campaign.html', 'bitmiş kampanya — kampanya');
const notlar = await page.$$eval('.path-done', els => els.length);
console.log('  "tamamlandı" notu sayısı:', notlar, '(1 olmalı — sekmeli ekranda tek tür görünür)');

/* Temiz başlangıca dön ki başka testler etkilenmesin. */
await page.evaluate(() => localStorage.removeItem('pazuru.progress.campaign'));
await b.close();
console.log('\ntoplam hata:', hatalar.length);
process.exit(hatalar.length ? 1 : 0);
