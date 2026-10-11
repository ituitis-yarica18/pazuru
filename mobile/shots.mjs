/* Pazuru — mobil görsel denetim.
 *
 * Telefon ölçülerinde (dokunmatik, yüksek DPI) her ekranın ekran görüntüsünü alır.
 * Kaynak koda dokunmaz; yalnızca geliştirme sunucusunu gezer.
 *
 *   node tools/devserver.js          (ayrı bir terminalde)
 *   npm run shots                    (mobile/ içinde)
 *   npm run shots -- --device tablet --only kakuro
 *
 * Çıktı: mobile/shots/<cihaz>/<ekran>.png
 */

import { chromium } from 'playwright';
import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'shots');

const DEVICES = {
  /* en dar yaygın telefon — düzen burada kırılıyorsa her yerde kırılır */
  small: { viewport: { width: 360, height: 740 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  phone: { viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  large: { viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  tablet: { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
};

const GAMES = ['futoshiki', 'kakuro', 'slitherlink', 'kenken', 'nurikabe', 'hashiwokakero'];

/** Denetlenecek ekranlar. level: kampanyada ilerledikçe tahta büyüdüğü için iki uç. */
function screens() {
  const list = [
    { name: '00-hub', url: '/index.html' },
    { name: '01-campaign', url: '/campaign.html' },
    { name: '02-daily', url: '/daily.html' }
  ];
  GAMES.forEach((g, i) => {
    const n = (k) => String(10 + i * 2 + k).padStart(2, '0');
    list.push({ name: `${n(0)}-${g}-kolay`, url: `/games/${g}/index.html?mode=campaign&level=1`, game: true });
    list.push({ name: `${n(1)}-${g}-zor`, url: `/games/${g}/index.html?mode=campaign&level=96`, game: true });
  });
  return list;
}

const argv = process.argv.slice(2);
function arg(flag, fallback) {
  const i = argv.indexOf(flag);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
}

const base = arg('--base', 'http://localhost:5173');
const deviceNames = arg('--device', 'phone').split(',');
const only = arg('--only', null);
const fullPage = argv.includes('--full');

/** Tahta üretimi bittiğinde çözülür; üretim ağır seviyelerde saniyeler sürebilir. */
async function waitForBoard(page) {
  await page.waitForFunction(() => {
    const b = document.getElementById('board');
    if (!b) return false;
    const busy = document.querySelector('#overlay:not([hidden]) .spinner');
    return !busy && (b.children.length > 0 || b.querySelector('*'));
  }, { timeout: 90000 });
  await page.waitForTimeout(250);          // son yerleşim/ölçüleme
}

const problems = [];

const browser = await chromium.launch();

for (const deviceName of deviceNames) {
  const device = DEVICES[deviceName];
  if (!device) {
    console.error(`bilinmeyen cihaz: ${deviceName} (${Object.keys(DEVICES).join(', ')})`);
    continue;
  }

  const dir = path.join(OUT, deviceName);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });

  const ctx = await browser.newContext({
    ...device,
    locale: 'tr-TR',
    timezoneId: 'Europe/Istanbul',
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 ' +
               '(KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
  });

  console.log(`\n${deviceName}  ${device.viewport.width}×${device.viewport.height}`);

  for (const s of screens()) {
    if (only && !s.name.includes(only)) continue;
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

    try {
      await page.goto(base + s.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      if (s.game) await waitForBoard(page);
      else await page.waitForTimeout(400);

      /* kural modalı ilk ziyarette açılıyor — tahtayı görebilmek için kapat */
      const modal = page.locator('.modal-back:not([hidden]) .modal-x');
      if (await modal.count()) { await modal.first().click(); await page.waitForTimeout(600); }

      await page.screenshot({ path: path.join(dir, s.name + '.png'), fullPage });

      /* yatay taşma ölçümü: gövde asla yana kaymamalı */
      const overflow = await page.evaluate(() => {
        const d = document.documentElement;
        const spill = [];
        document.querySelectorAll('body *').forEach((n) => {
          const r = n.getBoundingClientRect();
          if (r.width > 0 && (r.right > d.clientWidth + 1 || r.left < -1)) {
            spill.push({
              tag: n.tagName.toLowerCase(),
              id: n.id || null,
              cls: (n.className && n.className.baseVal !== undefined
                ? n.className.baseVal : n.className) || null,
              right: Math.round(r.right),
              left: Math.round(r.left)
            });
          }
        });
        return { docWidth: d.clientWidth, scrollWidth: d.scrollWidth, spill: spill.slice(0, 6) };
      });

      /* dokunma hedefi ölçümü: 44 CSS px altı parmakla ıskalanır */
      const smallTargets = await page.evaluate(() => {
        const bad = [];
        document.querySelectorAll('button, a, .cell, .gb-item, .hit').forEach((n) => {
          const r = n.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return;
          if (r.width < 34 || r.height < 34) {
            bad.push({
              tag: n.tagName.toLowerCase(),
              id: n.id || null,
              label: (n.textContent || '').trim().slice(0, 18),
              w: Math.round(r.width), h: Math.round(r.height)
            });
          }
        });
        /* aynı türden yüzlerce hücre olabilir; benzersizleştir */
        const seen = new Set();
        return bad.filter((b) => {
          const k = b.tag + '|' + b.w + 'x' + b.h + '|' + (b.id || b.label);
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        }).slice(0, 8);
      });

      const flags = [];
      if (overflow.scrollWidth > overflow.docWidth + 1) {
        flags.push(`yatay taşma ${overflow.scrollWidth}>${overflow.docWidth}`);
      }
      if (smallTargets.length) flags.push(`${smallTargets.length} küçük dokunma hedefi`);
      if (errors.length) flags.push(`${errors.length} JS hatası`);

      console.log(`  ${flags.length ? '!' : '·'} ${s.name}${flags.length ? '   ' + flags.join(', ') : ''}`);
      if (flags.length) {
        problems.push({ device: deviceName, screen: s.name, overflow, smallTargets, errors: errors.slice(0, 3) });
      }
    } catch (e) {
      console.log(`  x ${s.name}   ${String(e).split('\n')[0]}`);
      problems.push({ device: deviceName, screen: s.name, fatal: String(e).split('\n')[0] });
    }
    await page.close();
  }

  await ctx.close();
}

await browser.close();

console.log(`\ngörüntüler: ${OUT}`);
if (problems.length) {
  console.log('\n--- BULGULAR ---');
  console.log(JSON.stringify(problems, null, 2));
} else {
  console.log('bulgu yok');
}
