/* Pazuru — web kökünü mobil kabuğa taşır.
 *
 * Kopyalama tek yönlüdür: web kökü (..) okunur, mobile/www/ yazılır. Kaynak
 * dosyalara asla dokunulmaz — web sürümü bu katmandan habersiz kalmalı.
 *
 *   npm run sync                     (mobile/ içinde)  → www/ tazelenir
 *   npm run live                     → www/ yerine canlı sunucuya bakılır
 *
 * --live, capacitor.config.json'a bir server bloğu yazar; bayraksız çalıştırınca
 * o blok kaldırılır. Blok yapıda unutulursa mağazaya giden derleme de geliştirme
 * sunucusuna bakmaya çalışır — dağıtılmış uygulamayı bozan klasik hata budur.
 */

import { cp, mkdir, rm, writeFile, readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.resolve(HERE, '..');
const WWW = path.join(HERE, 'www');
const CONFIG = path.join(HERE, 'capacitor.config.json');

/* Beyaz liste: yalnızca burada sayılanlar kabuğa girer. Kara liste yerine beyaz
   liste, çünkü web köküne yarın eklenecek bir klasörün sessizce apk'ya sızması
   fark edilmesi zor bir hatadır. mobile/, .git/, .claude/, tools/, *.md dışarıda. */
const COPY = ['index.html', 'campaign.html', 'daily.html', 'privacy.html', 'assets', 'games'];

/* Emülatörde localhost emülatörün kendisidir; geliştirme bilgisayarı 10.0.2.2'dir. */
const LIVE_SERVER = { url: 'http://10.0.2.2:5173', cleartext: true };

const live = process.argv.includes('--live');

async function exists(p) {
  try { await access(p); return true; } catch { return false; }
}

/** capacitor.config.json'daki server bloğunu ekler ya da kaldırır. */
async function setServer(enabled) {
  const cfg = JSON.parse(await readFile(CONFIG, 'utf8'));
  if (enabled) cfg.server = LIVE_SERVER;
  else delete cfg.server;
  await writeFile(CONFIG, JSON.stringify(cfg, null, 2) + '\n');
}

/** Web kökünden www/ye kopyalar; www/ önce tamamen silinir (bayat dosya kalmasın). */
async function copyWeb() {
  await rm(WWW, { recursive: true, force: true });
  await mkdir(WWW, { recursive: true });

  for (const name of COPY) {
    const from = path.join(WEB, name);
    if (!await exists(from)) {
      console.error(`  x ${name}   web kökünde yok`);
      process.exitCode = 1;
      continue;
    }
    await cp(from, path.join(WWW, name), {
      recursive: true,
      filter: (src) => !src.endsWith('.md')
    });
    console.log(`  · ${name}`);
  }
}

if (live) {
  await setServer(true);
  /* cap sync webDir'in var olmasını şart koşuyor; canlı kipte içeriği kullanılmaz. */
  if (!await exists(WWW)) {
    await mkdir(WWW, { recursive: true });
    await writeFile(path.join(WWW, 'index.html'),
      '<!doctype html><meta charset="utf-8"><title>Pazuru</title>\n' +
      '<p>Canlı kip: içerik ' + LIVE_SERVER.url + ' adresinden geliyor.\n');
  }
  console.log(`canlı kip açık → ${LIVE_SERVER.url}`);
  console.log('geliştirme sunucusu: node tools/devserver.js  (web kökünde)');
  console.log('tünel (isteğe bağlı): adb reverse tcp:5173 tcp:5173');
} else {
  await setServer(false);
  console.log(`${WEB}  →  ${WWW}`);
  await copyWeb();
  if (process.exitCode) console.log('\neksik dosyalar var, yukarı bak');
}
