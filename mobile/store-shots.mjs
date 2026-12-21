/* Pazuru — Play Console mağaza sayfası için ekran görüntüleri.
 *
 *   node tools/devserver.js       (web kökünde, ayrı bir terminalde)
 *   npm run store                 (mobile/ içinde)   → mobile/store/*.png
 *
 * shots.mjs'den FARKI: o bir test aracı (dokunma hedefi ve taşma ölçer, çıktısı
 * geçici ve .gitignore'da). Bu betik mağazaya YÜKLENECEK görselleri üretir;
 * çıktısı depoda durur ve Play Console'a elle yüklenir.
 *
 * Ölçü: 1080×1920, yani tam 9:16. Play telefon görselinde kenar oranını sınırlıyor
 * ve gerçek cihaz karesi (ör. 1080×2400 = 9:20) bu sınırın dışında kalıyor. Bu
 * yüzden tarayıcı 450×800 CSS piksellik bir pencerede, 2,4 ölçekle çiziyor:
 * 450×2,4 = 1080, 800×2,4 = 1920.
 *
 * 450×800 keyfi değil: ana menüde altı türün SONUNCUSU ancak bu yükseklikte
 * kırpılmadan sığıyor (ölçüldü — 405×720de 783px içerik, 720px görünür alan).
 *
 * Ekranlar boş görünmesin diye ilerleme tohumlanıyor (bitmiş bölümler, çözülmüş
 * günler, dolu cüzdan) ve oyun ekranlarında ipucu düğmesine basılarak tahtanın bir
 * kısmı DOĞRU değerlerle açılıyor — elle oynamadan "oynanmış tahta" görüntüsü
 * veren tek yol bu.
 */
import { chromium } from 'playwright';
import { mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';

const base = process.argv.includes('--base')
  ? process.argv[process.argv.indexOf('--base') + 1]
  : 'http://localhost:5173';

const OUT = 'store';
const GENISLIK = 450;
const YUKSEKLIK = 800;
const OLCEK = 2.4;               // 450×2,4 = 1080, 800×2,4 = 1920

/* `ipucu`: kaç kez "🎲 Rastgele" basılacağı. Tahta dolsun ama bitmesin — amaç
   "oynanıyor" görüntüsü, çözülmüş tahta değil. Sayı tahta büyüklüğüyle orantılı:
   10×10 bir Slitherlink'te 12 kenar hiçbir şey göstermiyor. */
const EKRANLAR = [
  { ad: '1-ana-menu', url: '/index.html' },
  /* KenKen pastel kafeslerle (Faz B2) en renkli tahta — ilk bakılan ikinci kareye. */
  { ad: '2-kenken', url: '/games/kenken/index.html?mode=campaign&level=18', ipucu: 14 },
  { ad: '3-kakuro', url: '/games/kakuro/index.html?mode=campaign&level=12', ipucu: 14 },
  { ad: '4-nurikabe', url: '/games/nurikabe/index.html?mode=campaign&level=70', ipucu: 22 },
  { ad: '5-slitherlink', url: '/games/slitherlink/index.html?mode=campaign&level=90', ipucu: 34 },
  /* Kampanya ekranı ilerlemesi YÜKSEK bir türe açılıyor: Kakuro 11/100'de duruyor
     ve ızgara baştan aşağı kilit gösteriyordu — 100 bölümü anlatmak yerine 'her şey
     kapalı' izlenimi veriyor. Slitherlink 89/100 ile dolu ızgara + sıradaki bölüm
     vurgusu gösteriyor. */
  { ad: '6-bolumler', url: '/campaign.html#slitherlink' },
  { ad: '7-gunluk', url: '/daily.html' }
];

/* Ekranlarda görünen ilerleme. İki işi birden yapıyor:
 *   1. ana menü ve kampanya ekranı boş görünmesin,
 *   2. yukarıda çekilecek seviyeler KILİTLİ olmasın — session.js kilitli seviyeyi
 *      sessizce nextLevel()'a düşürür ve başka bir tahta çekilir.
 *
 * Seviyeler ayrıca IDĞRA BOYUNA göre seçildi: merdivenin başındaki 5×5'ler mağaza
 * görselinde küçük ve boş duruyor. Slitherlink 90 → 10×10, Nurikabe 70 → 8×8,
 * Kakuro 12 → 8×8 (daha büyüğü okunaklılığı düşürüyor). */
const ILERLEME = { futoshiki: 23, kakuro: 11, kenken: 17, slitherlink: 89, nurikabe: 69, hashiwokakero: 14 };

/* Yalnızca eski PNG'ler silinir: klasörde mağaza metinleri (metinler.md) de duruyor
   ve eskiden klasörün tamamı siliniyordu. */
await mkdir(OUT, { recursive: true });
for (const f of await readdir(OUT)) if (f.endsWith('.png')) await rm(path.join(OUT, f));

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: GENISLIK, height: YUKSEKLIK },
  deviceScaleFactor: OLCEK,
  isMobile: true,
  hasTouch: true,
  locale: 'tr-TR',
  timezoneId: 'Europe/Istanbul'
});

/* devserver her .html'e canlı yenileme istemcisi ekliyor; ekran görüntüsü
   alınırken sayfa yenilenmesin (bkz. build-levels.mjs'teki aynı not). */
await ctx.addInitScript(() => {
  window.EventSource = function () { return { close: function () {} }; };
});

await ctx.addInitScript((ilerleme) => {
  const kampanya = {};
  for (const [tur, bitmis] of Object.entries(ilerleme)) {
    kampanya[tur] = {};
    for (let i = 1; i <= bitmis; i++) {
      kampanya[tur][i] = { time: 90 + ((i * 37) % 240), hints: 0, at: '2026-10-05' };
    }
  }
  localStorage.setItem('pazuru.progress.campaign', JSON.stringify(kampanya));

  /* Takvim: son günlerin bir kısmı tam, bir kısmı yarım — ikisi de renklensin. */
  const turler = Object.keys(ilerleme);
  const gunler = {};
  const bugun = new Date();
  for (let geri = 1; geri <= 12; geri++) {
    const d = new Date(bugun.getFullYear(), bugun.getMonth(), bugun.getDate() - geri);
    const anahtar = d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
    const kac = geri % 4 === 0 ? 3 : turler.length;      // her 4 günde biri yarım
    gunler[anahtar] = {};
    for (let i = 0; i < kac; i++) gunler[anahtar][turler[i]] = { time: 120 + i * 25, hints: 0 };
  }
  localStorage.setItem('pazuru.progress.daily', JSON.stringify(gunler));

  localStorage.setItem('pazuru.wallet', JSON.stringify({ coins: 2480, earned: 3200, spent: 720 }));
  localStorage.setItem('pazuru.theme', 'dark');
}, ILERLEME);

for (const ekran of EKRANLAR) {
  const page = await ctx.newPage();
  const hatalar = [];
  page.on('pageerror', (e) => hatalar.push(e.message));

  await page.goto(base + ekran.url, { waitUntil: 'domcontentloaded', timeout: 30000 });

  if (ekran.ipucu) {
    await page.waitForFunction(() => {
      const b = document.getElementById('board');
      return b && (b.children.length > 0 || b.querySelector('*'));
    }, { timeout: 90000 });
    await page.waitForTimeout(400);

    /* "🎲 Rastgele" doğru bir kareyi açar. Cüzdan dolu olduğu için düğme etkin. */
    for (let i = 0; i < ekran.ipucu; i++) {
      const dugme = await page.$('.hint-btn[data-tier="random"]:not([disabled])');
      if (!dugme) break;
      await dugme.click();
      await page.waitForTimeout(90);
    }
    /* Bildirim balonları kendiliğinden kalkana kadar bekle: ekranı kapatıyorlar. */
    await page.waitForTimeout(3200);
    /* Süre çipi "oynanıyor" izlenimi versin ama ipucu sayısı kadar şişmesin. */
  } else {
    await page.waitForTimeout(700);
  }

  const dosya = path.join(OUT, ekran.ad + '.png');
  await page.screenshot({ path: dosya });
  console.log(`· ${ekran.ad.padEnd(14)} ${hatalar.length ? 'HATA: ' + hatalar[0] : 'tamam'}`);
  await page.close();
}

await browser.close();
console.log(`\n${EKRANLAR.length} görsel → mobile/${OUT}/  (1080×1920, 9:16)`);
