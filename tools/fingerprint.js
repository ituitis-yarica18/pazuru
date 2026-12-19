/* Pazuru — içerik parmak izi.
 *
 * Kampanya seviyelerinin ve günlük görevlerin özetini (parmak izini) yazdırır. İki farklı
 * bilgisayarda çalıştırıp çıktıları karşılaştırırsan içeriğin gerçekten HER CİHAZDA AYNI
 * olduğunu görürsün.
 *
 * İki kaynak ayrı ayrı okunur, çünkü oyun da öyle yapıyor:
 *   · kampanya → assets/levels/<tür>.js içindeki hazır tahtalar
 *   · günlük   → tarihten türeyen tohumla o an üretilen tahta
 * Kampanya için üreteci çağırmak YANLIŞ olurdu: oyun o tahtayı değil, dosyadakini
 * gösteriyor ve ikisi ayrışabilir (Kakuro'nun dilimli üretimi senkron üretimden farklı
 * sonuç verebiliyor).
 *
 *   node tools/fingerprint.js                  → kampanya + bugünün günlük seti
 *   node tools/fingerprint.js 2026-08-14       → o günün seti
 *   node tools/fingerprint.js --full           → tüm seviyeler (yavaş)
 *
 * Çıktının son satırındaki TOPLAM ÖZET tek başına karşılaştırmaya yeter.
 */
'use strict';

var fs = require('fs');
var path = require('path');
var ROOT = path.join(__dirname, '..');

// Tarayıcı ortamını asgari düzeyde taklit et
var store = {};
var win = {
  localStorage: {
    getItem: function (k) { return k in store ? store[k] : null; },
    setItem: function (k, v) { store[k] = String(v); },
    removeItem: function (k) { delete store[k]; }
  },
  document: { readyState: 'complete', addEventListener: function () {}, querySelectorAll: function () { return []; } },
  /* leveldata.js sarılmış tipli dizileri global'den kurar (Int8Array vb.) */
  Int8Array: Int8Array, Uint8Array: Uint8Array, Int16Array: Int16Array,
  Uint16Array: Uint16Array, Int32Array: Int32Array, Uint32Array: Uint32Array,
  Float32Array: Float32Array, Float64Array: Float64Array
};
global.document = win.document;

function load(rel) {
  new Function('window', fs.readFileSync(path.join(ROOT, rel), 'utf8'))(win);
}
['assets/js/common.js', 'assets/js/games.js', 'assets/js/rng.js', 'assets/js/progress.js',
 'assets/js/leveldata.js'].forEach(load);
['futoshiki', 'kakuro', 'kenken', 'slitherlink', 'nurikabe', 'hashiwokakero']
  .forEach(function (g) {
    load('games/' + g + '/generator.js');
    load('assets/levels/' + g + '.js');       // hazır kampanya seviyeleri
  });

var P = win.Pazuru, Catalog = win.PazuruGames, Prog = win.PazuruProgress;

/** Bulmacanın oynanışı belirleyen parçalarını tek bir dizeye indirger. */
var SIGN = {
  futoshiki: function (p) {
    return p.givens.join('') + '|' + p.cons.map(function (c) { return c[0] + '<' + c[1]; }).join(',');
  },
  kakuro: function (p) {
    return Array.prototype.join.call(p.cells, '') + '|' + p.solution.join('');
  },
  kenken: function (p) {
    return p.solution.join('') + '|' +
      p.cages.map(function (c) { return c.cells.join('.') + c.op + c.target; }).join(',');
  },
  slitherlink: function (p) {
    return p.clues.join(',') + '|' + Array.prototype.join.call(p.solution, '');
  },
  nurikabe: function (p) {
    return p.clues.join(',') + '|' + p.solution.join('');
  },
  hashiwokakero: function (p) {
    return p.islands.map(function (i) { return i.r + '.' + i.c + '.' + i.deg; }).join(',') +
      '|' + p.solution.join('');
  }
};

var CORE = {
  futoshiki: 'FutoshikiCore', kakuro: 'KakuroCore', kenken: 'KenKenCore',
  slitherlink: 'SlitherCore', nurikabe: 'NurikabeCore', hashiwokakero: 'HashiCore'
};

/** Kampanya: dosyadaki hazır tahta. Yoksa null — üreteciye düşülmez, eksiklik görünsün. */
function campaignPuzzle(gameId, level) {
  return win.PazuruLevelData.get(gameId, level);
}

/** Günlük: tohum kurulup o an üretilen tahta. */
function dailyPuzzle(gameId, spec) {
  win.Pazuru.setSeed(spec.seed);
  return win[CORE[gameId]].generate(spec.size, spec.difficulty);
}

/** Kısa, okunabilir özet (FNV-1a 32 bit). */
function digest(str) {
  var h = 0x811c9dc5;
  for (var i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function fingerprint(gameId, puzzle) {
  return puzzle ? digest(SIGN[gameId](puzzle)) : '— YOK —';
}

/* ------------------------------------------------------------------------ rapor */

var args = process.argv.slice(2);
var full = args.indexOf('--full') >= 0;
var dateArg = args.filter(function (a) { return /^\d{4}-\d{2}-\d{2}$/.test(a); })[0];

var all = [];

console.log('KAMPANYA — hazır dosyalardan' + (full ? ' (tüm seviyeler)' : ' (seviye 1, 10, 20, 30)'));
var levels = full
  ? Array.from({ length: Prog.LEVELS }, function (_, i) { return i + 1; })
  : [1, 10, 20, 30];

Catalog.list.forEach(function (game) {
  var parts = levels.map(function (lv) {
    var spec = Prog.levelSpec(game.id, lv);
    var fp = fingerprint(game.id, campaignPuzzle(game.id, lv));
    all.push(game.id + ':c' + lv + ':' + fp);
    return 'L' + lv + ' ' + spec.size + '×' + spec.size + ' ' +
      spec.difficulty.charAt(0).toUpperCase() + ' ' + fp;
  });
  console.log('  ' + game.name.padEnd(14) + parts.join('   '));
});

var day = dateArg || Prog.todayKey();
console.log('\nGÜNLÜK GÖREV — üretilerek · ' + day);
Catalog.list.forEach(function (game) {
  var spec = Prog.dailySpec(game.id, day);
  var fp = fingerprint(game.id, dailyPuzzle(game.id, spec));
  all.push(game.id + ':d' + day + ':' + fp);
  console.log('  ' + game.name.padEnd(14) +
    spec.size + '×' + spec.size + ' ' + Prog.DIFF_LABEL[spec.difficulty].padEnd(6) + ' ' + fp);
});

console.log('\nTOPLAM ÖZET: ' + digest(all.join(';')));
console.log('(Bu satır iki bilgisayarda aynıysa içerik birebir aynıdır.)');
