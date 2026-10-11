/* Pazuru — tek ekrana sığma denetimi.
 *
 * Oyun sayfalarının değişmez kuralı: hiçbir cihazda dikey kaydırma gerekmez.
 * Tahta, kısayol satırı ve ipucu dükkânı bir ekrana sığar. Bu betik kuralı ölçer;
 * shots.mjs yalnızca yatay taşmayı ve dokunma hedeflerini bakıyordu.
 *
 *   node tools/devserver.js          (ayrı bir terminalde)
 *   npm run fit                      (mobile/ içinde)
 *   npm run fit -- --base http://localhost:8080
 *
 * Kampanya ilerlemesi tohumlanır: son seviye normalde kilitli olurdu, oysa en büyük
 * ızgaralar (12×12 Kakuro, 11×11 Hashiwokakero) düzenin en zorlandığı yer.
 */
import { chromium } from 'playwright';

const GAMES = ['futoshiki', 'kakuro', 'kenken', 'slitherlink', 'nurikabe', 'hashiwokakero'];

/* Kampanyada en küçük ve en büyük ızgara. Üst değer PazuruProgress.LEVELS ile
   aynı kalmalı — merdivenin en zorlandığı yer son seviyedir. */
const LEVELS = [1, 100];

/* Günlük görev kampanyadan bir şerit daha taşıyor (türler arası geçiş barı), yani
 * ayrıca ölçülmeli ve EN BÜYÜK ızgarayla ölçülmeli.
 *
 * Izgara boyu `sizes[(ayın günü + tür sırası) % sizes.length]` ile dönüyor, yani
 * bir türün en büyük tahtası yalnızca belirli günlerde çıkıyor:
 *
 *   nurikabe → 1   ·   kenken, slitherlink → 2   ·   kakuro → 3   ·
 *   futoshiki, hashiwokakero → 4
 *
 * Bu dört gün altı türün de tavanını kapsıyor. Liste games.js'teki `sizes`
 * dizilerine bağlı: boyut eklenir/çıkarılırsa yeniden hesaplanmalı. (Eski liste
 * 3/5/7'ydi ve boyutlar genişletilince sessizce yanlış hâle gelmişti — en büyük
 * tahtaların hiçbiri ölçülmüyordu.) */
const DATES = ['2026-08-01', '2026-08-02', '2026-08-03', '2026-08-04'];

function targets() {
  const list = [];
  for (const game of GAMES) {
    for (const level of LEVELS) {
      list.push({ game, label: `kampanya lv${level}`, url: `mode=campaign&level=${level}` });
    }
    for (const date of DATES) {
      list.push({ game, label: `günlük ${date.slice(5)}`, url: `mode=daily&date=${date}` });
    }
  }
  return list;
}

/* small: en dar VE en kısa yaygın telefon — düzen burada kırılırsa her yerde kırılır.
 *
 * edge: hedef SDK 35'ten beri Android kenardan kenara çizimi zorunlu kılıyor, yani
 * durum çubuğu ve gezinme çubuğu artık pencerenin İÇİNDE ve safe-area dolgusuyla
 * boşaltılıyor. Tarayıcı safe-area'yı taklit edemediği için bunun karşılığı
 * yüksekliği elle kısmak: 360×640'tan ~72 px (48 üst + 24 alt) düşülmüş hâli.
 * Oyun sayfası tek ekrana sığmak zorunda olduğu için ölçülmesi gereken yer burası. */
const DEVICES = [
  { name: 'edge',  w: 360, h: 568 },
  { name: 'small', w: 360, h: 640 },
  { name: 'phone', w: 393, h: 852 },
  { name: 'large', w: 430, h: 932 }
];

const argv = process.argv.slice(2);
function arg(flag, fallback) {
  const i = argv.indexOf(flag);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
}
const base = arg('--base', 'http://localhost:5173');

const browser = await chromium.launch();
const problems = [];

for (const d of DEVICES) {
  const ctx = await browser.newContext({
    viewport: { width: d.w, height: d.h },
    deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    locale: 'tr-TR', timezoneId: 'Europe/Istanbul'
  });

  /* Ölçülecek en üst seviyenin bir ALTINA kadar tamamlanmış sayılır. Aksi hâlde o
     seviye kilitli olur ve session.js sessizce nextLevel()'a düşer — ölçüm
     sanıldığı seviyeyi değil, kalınan seviyeyi ölçer. (Seviye sayısı 30'dan
     100'e çıkarıldığında tam bu oldu: "lv100" satırları seviye 30'u ölçüyordu.) */
  const EN_UST = Math.max(...LEVELS);
  await ctx.addInitScript(({ games, enUst }) => {
    const done = {};
    games.forEach((g) => {
      done[g] = {};
      for (let i = 1; i < enUst; i++) done[g][i] = { time: 60, hints: 0, at: 0 };
    });
    localStorage.setItem('pazuru.progress.campaign', JSON.stringify(done));
  }, { games: GAMES, enUst: EN_UST });

  console.log(`\n${d.name}  ${d.w}×${d.h}`);

  for (const t of targets()) {
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

    try {
      await page.goto(`${base}/games/${t.game}/index.html?${t.url}`,
        { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForFunction(() => {
        const b = document.getElementById('board');
        return b && (b.children.length > 0 || b.querySelector('*'));
      }, { timeout: 90000 });
      await page.waitForTimeout(250);            // son yerleşim/ölçüleme

      const m = await page.evaluate(() => {
        const de = document.documentElement;
        const r = document.getElementById('board').getBoundingClientRect();
        const shop = document.querySelector('.hint-row');
        const bar = document.getElementById('daily-switch');
        return {
          overflow: de.scrollHeight - de.clientHeight,
          viewH: de.clientHeight,
          board: Math.round(r.width) + '×' + Math.round(r.height),
          /* Tahta kutusuna sığıyor mu? Sayfa kaydırması bunu GÖSTERMEZ: .board-stage
             `overflow: hidden` taşıyor, yani sığmayan alt sıralar sessizce kesilir
             ve bulmaca oynanamaz hâle gelir. sizeBoard() hücreyi bir alt sınırın
             altına indirmediği için kısa ekranlarda olabiliyor.

             Hem sahneye hem tahtaya bakılıyor: Futoshiki'nin #board'u taşmayı
             kırpmaz (kutusu büyür, sahne keser), KenKen'inki kendi içinde de
             `overflow: hidden` taşır. Yalnızca birine bakmak ötekini kaçırıyordu. */
          boardClip: (function () {
            var en = 0;
            ['.board-stage', '#board'].forEach(function (sel) {
              var e = document.querySelector(sel);
              if (!e) return;
              en = Math.max(en, e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth);
            });
            return en;
          })(),
          shopBottom: shop ? Math.round(shop.getBoundingClientRect().bottom) : null,
          switchers: bar && !bar.hidden ? bar.querySelectorAll('.ds-item').length : 0,
          active: bar ? bar.querySelectorAll('.ds-item.active').length : 0,
          /* Kural modalı hiçbir koşulda kendiliğinden açılmamalı. */
          autoModal: !!document.querySelector('.modal-back:not([hidden])')
        };
      });

      const daily = t.url.indexOf('daily') >= 0;
      const flags = [];
      if (m.overflow > 1) flags.push(`dikey taşma ${m.overflow}px`);
      if (m.boardClip > 1) flags.push(`TAHTA KIRPILIYOR ${m.boardClip}px`);
      if (m.shopBottom === null) flags.push('ipucu dükkânı yok');
      else if (m.shopBottom > m.viewH) flags.push(`dükkân ekran altında ${m.shopBottom}>${m.viewH}`);
      if (daily && m.switchers !== 6) flags.push(`geçiş barı ${m.switchers}/6`);
      if (daily && m.active !== 1) flags.push(`aktif işaret ${m.active}`);
      if (!daily && m.switchers) flags.push('kampanyada geçiş barı görünüyor');
      if (m.autoModal) flags.push('kural modalı kendiliğinden açıldı');
      if (errors.length) flags.push(`${errors.length} JS hatası`);

      console.log(`  ${flags.length ? '!' : '·'} ${t.game} ${t.label}  tahta ${m.board}` +
        (flags.length ? '   ' + flags.join(', ') : ''));
      if (flags.length) problems.push({ device: d.name, ...t, ...m, errors: errors.slice(0, 3) });
    } catch (e) {
      const msg = String(e).split('\n')[0];
      console.log(`  x ${t.game} ${t.label}   ${msg}`);
      problems.push({ device: d.name, ...t, fatal: msg });
    }
    await page.close();
  }
  await ctx.close();
}

await browser.close();

if (problems.length) {
  console.log('\n--- BULGULAR ---');
  console.log(JSON.stringify(problems, null, 2));
  process.exitCode = 1;
} else {
  console.log('\nhepsi tek ekrana sığıyor');
}
