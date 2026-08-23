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
 * Kampanya ilerlemesi tohumlanır: seviye 30 normalde kilitli olurdu, oysa en büyük
 * ızgaralar (12×12 Kakuro, 11×11 Hashiwokakero) düzenin en zorlandığı yer.
 */
import { chromium } from 'playwright';

const GAMES = ['futoshiki', 'kakuro', 'kenken', 'slitherlink', 'nurikabe', 'hashiwokakero'];
const LEVELS = [1, 30];                  // en küçük ve en büyük ızgara

/* small: en dar VE en kısa yaygın telefon — düzen burada kırılırsa her yerde kırılır. */
const DEVICES = [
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

  await ctx.addInitScript((games) => {
    const done = {};
    games.forEach((g) => {
      done[g] = {};
      for (let i = 1; i <= 29; i++) done[g][i] = { time: 60, hints: 0, at: 0 };
    });
    localStorage.setItem('pazuru.progress.campaign', JSON.stringify(done));
    /* Kural modalı ilk ziyarette açılıp ölçümü gölgeliyor; görülmüş say. */
    localStorage.setItem('pazuru.rules.seen', JSON.stringify(
      games.reduce((a, g) => (a[g] = true, a), {})));
  }, GAMES);

  console.log(`\n${d.name}  ${d.w}×${d.h}`);

  for (const game of GAMES) {
    for (const level of LEVELS) {
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

      try {
        await page.goto(`${base}/games/${game}/index.html?mode=campaign&level=${level}`,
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
          return {
            overflow: de.scrollHeight - de.clientHeight,
            viewH: de.clientHeight,
            board: Math.round(r.width) + '×' + Math.round(r.height),
            shopBottom: shop ? Math.round(shop.getBoundingClientRect().bottom) : null
          };
        });

        const flags = [];
        if (m.overflow > 1) flags.push(`dikey taşma ${m.overflow}px`);
        if (m.shopBottom === null) flags.push('ipucu dükkânı yok');
        else if (m.shopBottom > m.viewH) flags.push(`dükkân ekran altında ${m.shopBottom}>${m.viewH}`);
        if (errors.length) flags.push(`${errors.length} JS hatası`);

        console.log(`  ${flags.length ? '!' : '·'} ${game} lv${level}  tahta ${m.board}` +
          (flags.length ? '   ' + flags.join(', ') : ''));
        if (flags.length) problems.push({ device: d.name, game, level, ...m, errors: errors.slice(0, 3) });
      } catch (e) {
        const msg = String(e).split('\n')[0];
        console.log(`  x ${game} lv${level}   ${msg}`);
        problems.push({ device: d.name, game, level, fatal: msg });
      }
      await page.close();
    }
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
