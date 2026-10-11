/* Pazuru — kampanya seviyelerini önceden üretir.
 *
 * Playwright'a bağımlı olduğu için tools/ değil mobile/ içinde: tools/ klasörü
 * sıfır bağımlılıkla çalışan araçlara ayrılmış durumda (bkz. tools/devserver.js).
 *
 * Kampanya bulmacaları oyun açılırken üretilmez; hepsi burada bir kez üretilip
 * assets/levels/<oyun>.js içine yazılır. Böylece her oyuncu aynı seviyede aynı
 * bulmacayı görür ve seviye anında açılır (üretim beklemesi yok).
 *
 *   node tools/devserver.js        (web kökünde, ayrı bir terminalde)
 *   npm run levels                (mobile/ içinde)
 *   npm run levels -- --only kakuro
 *
 * Global ad PazuruLevelBank, PazuruLevels DEĞİL: o ad assets/js/levels.js'teki
 * bölüm seçiciye ait, üzerine yazmak onu bozar.
 *
 * Neden .js, .json değil: oyun sayfaları klasik <script> ile yükleniyor ve
 * file:// üzerinden de çalışması isteniyor (bkz. assets/js/common.js). fetch()
 * file:// altında engellenir; script etiketi engellenmez. Veri yine düz JSON,
 * yalnızca tek bir atamayla sarılı.
 *
 * Üretim tohumu seviyeyle belirlenmiş durumda (Prog.levelSpec), yani bu betik
 * tekrar çalıştırıldığında AYNI bulmacaları üretir — dosyalar deterministiktir.
 */
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '..', 'assets', 'levels');   // mobile/ -> web kökü

const argv = process.argv.slice(2);
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1] : null;
const base = argv.includes('--base') ? argv[argv.indexOf('--base') + 1] : 'http://localhost:5173';

/* Her oyunun çekirdeği farklı global adda; imza hepsinde generate(n, zorluk). */
const GAMES = [
  { id: 'futoshiki',     core: 'FutoshikiCore' },
  { id: 'kakuro',        core: 'KakuroCore' },
  { id: 'kenken',        core: 'KenKenCore' },
  { id: 'slitherlink',   core: 'SlitherCore' },
  { id: 'nurikabe',      core: 'NurikabeCore' },
  { id: 'hashiwokakero', core: 'HashiCore' }
];

/* Oyun sayfasının hiç okumadığı alanlar dosyaya girmesin: seviye bankası her oyun
   açılışında <script> olarak ayrıştırılıyor, ölü veri doğrudan açılış süresidir.
   Kırpma oyun başına ELLE yazılır — "şuna benziyorsa at" gibi bir kural sessizce
   gerekli bir alanı silebilir.

   KenKen: cage.tuples, o kafese yazılabilecek bütün geçerli dizilerin listesi ve
   yalnızca generator.js'in çözücüsü kullanıyor; game.js kafesten sadece
   {cells, op, target} alıyor (bkz. makeState). puzzle.owner da orada kafeslerden
   yeniden hesaplanıyor. İkisi birlikte seviye başına ~26 KB'ın ~25,9 KB'ıydı. */
const KIRP = {
  kenken: (p) => {
    (p.cages || []).forEach((c) => { delete c.tuples; });
    delete p.owner;
  }
};

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', (e) => console.error('  sayfa hatası:', String(e).split('\n')[0]));

/* devserver.js sunduğu her .html'e bir canlı-yenileme istemcisi ekliyor; o istemci
   web kökündeki HER değişiklikte sayfayı yeniliyor. Bu betik tam oraya yazıyor
   (assets/levels/), yani ilk türün dosyası yazılır yazılmaz sayfa altımızdan
   yenileniyor ve sıradaki tür "Execution context was destroyed" ile düşüyordu.
   EventSource baştan devre dışı bırakılırsa istemci hiç kurulmaz; sayfa kaynağına
   dokunulmuyor, yalnızca bu tarayıcı oturumu etkileniyor. */
await page.addInitScript(() => {
  window.EventSource = function () { return { close: function () {} }; };
});

let toplamBayt = 0;

for (const game of GAMES) {
  if (only && game.id !== only) continue;

  /* Oyun sayfası açılıyor: generator ve progress modülleri orada zaten yüklü. */
  await page.goto(`${base}/games/${game.id}/index.html?mode=campaign&level=1`,
    { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.PazuruProgress && window.Pazuru, { timeout: 30000 });

  const toplamSeviye = await page.evaluate(() => window.PazuruProgress.LEVELS);
  const out = {};
  const sure = {};
  let hata = null;

  /* Seviyeler tek tek üretiliyor: tek bir uzun evaluate zaman aşımına takılıyordu
     ve hangi seviyede takıldığı görünmüyordu. */
  for (let lv = 1; lv <= toplamSeviye && !hata; lv++) {
    let r;
    try {
      r = await page.evaluate(async ({ core, lv }) => {
        const Prog = window.PazuruProgress;
        const Core = window[core];
        const spec = Prog.levelSpec(document.body.dataset.game, lv);
        window.Pazuru.setSeed(spec.seed);
        const t0 = performance.now();

        let puzzle;
        if (Core.createJob && Core.tick) {
          /* Kakuro dilimli üretiyor; game.js de bu yolu kullanıyor. Çevrimdışı
             üretimde bütçe cömert: ekranda kimse beklemiyor. */
          const job = Core.createJob(spec.size, spec.difficulty);
          while (performance.now() - t0 < 120000) {
            puzzle = Core.tick(job, 50);
            if (puzzle) break;
            await new Promise((r) => setTimeout(r, 0));
          }
          /* Profile tam uyan bulunamazsa game.js'in düştüğü yere düş: tek çözümlü
             eldeki aday. Seviyenin boş kalmasındansa bu iyidir. */
          if (!puzzle && Core.settle) puzzle = Core.settle(job);
        } else {
          puzzle = Core.generate(spec.size, spec.difficulty);
        }
        /* Tahtalar Int8Array/Int32Array gibi tipli diziler taşıyor. Düz JSON bunları
           {"0":1,"1":2,...} biçiminde bir NESNEYE çevirir; geri yüklendiğinde .length
           ve dizi davranışı kaybolur, çözücü de bulmacayı çözemez hale gelir. Bu
           yüzden tipli diziler tip adıyla birlikte sarılıyor, leveldata.js geri açıyor. */
        function sar(v) {
          if (ArrayBuffer.isView(v) && !(v instanceof DataView)) {
            return { __ta: v.constructor.name, d: Array.prototype.slice.call(v) };
          }
          if (Array.isArray(v)) return v.map(sar);
          if (v && typeof v === 'object') {
            const o = {};
            for (const k in v) if (Object.prototype.hasOwnProperty.call(v, k)) o[k] = sar(v[k]);
            return o;
          }
          return v;
        }

        return { puzzle: puzzle ? sar(puzzle) : null, ms: Math.round(performance.now() - t0) };
      }, { core: game.core, lv });
    } catch (e) {
      /* Tarayıcı tarafı düşerse yalnızca bu tür atlanır, betik sürer: tek bir
         türün hatası kalan beşin dosyasını yazılmamış bırakmamalı. */
      hata = `seviye ${lv}: ` + (e && e.message ? e.message : String(e));
      break;
    }

    if (!r.puzzle) { hata = `seviye ${lv} üretilemedi`; break; }
    if (KIRP[game.id]) KIRP[game.id](r.puzzle);
    out[lv] = r.puzzle;
    sure[lv] = r.ms;
  }

  if (hata) { console.error(`x ${game.id}: ${hata}`); continue; }
  const levels = { levels: out, sure };

  const body = JSON.stringify(levels.levels);
  const file =
    `/* Pazuru — ${game.id} kampanya seviyeleri (üretilmiş dosya, elle düzenleme).\n` +
    `   Üreten: mobile/build-levels.mjs (npm run levels) — tohumlar seviyeye bağlı, çıktı deterministiktir. */\n` +
    `window.PazuruLevelBank = window.PazuruLevelBank || {};\n` +
    `window.PazuruLevelBank[${JSON.stringify(game.id)}] = ${body};\n`;

  await writeFile(path.join(OUT, game.id + '.js'), file, 'utf8');
  toplamBayt += file.length;

  const sureler = Object.values(levels.sure);
  const enYavas = Math.max(...sureler);
  console.log(`· ${game.id.padEnd(14)} ${Object.keys(levels.levels).length} seviye  ` +
    `${(file.length / 1024).toFixed(0)} KB  en yavaş üretim ${enYavas} ms`);
}

await browser.close();
console.log(`\ntoplam ${(toplamBayt / 1024).toFixed(0)} KB → ${OUT}`);
