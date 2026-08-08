/* Pazuru — içerik parmak izi.
 *
 * Bulmacalar dosyada saklanmaz, tohumdan üretilir. Bu araç kampanya seviyelerinin ve
 * günlük görevlerin özetini (parmak izini) yazdırır. İki farklı bilgisayarda çalıştırıp
 * çıktıları karşılaştırırsan içeriğin gerçekten HER CİHAZDA AYNI olduğunu görürsün.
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
  document: { readyState: 'complete', addEventListener: function () {}, querySelectorAll: function () { return []; } }
};
global.document = win.document;

function load(rel) {
  new Function('window', fs.readFileSync(path.join(ROOT, rel), 'utf8'))(win);
}
['assets/js/common.js', 'assets/js/games.js', 'assets/js/rng.js', 'assets/js/progress.js'].forEach(load);
['futoshiki', 'kakuro', 'kenken', 'slitherlink', 'nurikabe', 'hashiwokakero']
  .forEach(function (g) { load('games/' + g + '/generator.js'); });

var P = win.Pazuru, Catalog = win.PazuruGames, Prog = win.PazuruProgress;

/** Bulmacanın oynanışı belirleyen parçalarını tek bir dizeye indirger. */
var SIGN = {
  futoshiki: function (s) {
    var p = win.FutoshikiCore.generate(s.size, s.difficulty);
    return p.givens.join('') + '|' + p.cons.map(function (c) { return c[0] + '<' + c[1]; }).join(',');
  },
  kakuro: function (s) {
    var p = win.KakuroCore.generate(s.size, s.difficulty);
    return Array.prototype.join.call(p.cells, '') + '|' + p.solution.join('');
  },
  kenken: function (s) {
    var p = win.KenKenCore.generate(s.size, s.difficulty);
    return p.solution.join('') + '|' +
      p.cages.map(function (c) { return c.cells.join('.') + c.op + c.target; }).join(',');
  },
  slitherlink: function (s) {
    var p = win.SlitherCore.generate(s.size, s.difficulty);
    return p.clues.join(',') + '|' + Array.prototype.join.call(p.solution, '');
  },
  nurikabe: function (s) {
    var p = win.NurikabeCore.generate(s.size, s.difficulty);
    return p.clues.join(',') + '|' + p.solution.join('');
  },
  hashiwokakero: function (s) {
    var p = win.HashiCore.generate(s.size, s.difficulty);
    return p.islands.map(function (i) { return i.r + '.' + i.c + '.' + i.deg; }).join(',') +
      '|' + p.solution.join('');
  }
};

/** Kısa, okunabilir özet (FNV-1a 32 bit). */
function digest(str) {
  var h = 0x811c9dc5;
  for (var i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function fingerprint(gameId, spec) {
  P.setSeed(spec.seed);
  return digest(SIGN[gameId](spec));
}

/* ------------------------------------------------------------------------ rapor */

var args = process.argv.slice(2);
var full = args.indexOf('--full') >= 0;
var dateArg = args.filter(function (a) { return /^\d{4}-\d{2}-\d{2}$/.test(a); })[0];

var all = [];

console.log('KAMPANYA' + (full ? ' (tüm seviyeler)' : ' (seviye 1, 10, 20, 30)'));
var levels = full
  ? Array.from({ length: Prog.LEVELS }, function (_, i) { return i + 1; })
  : [1, 10, 20, 30];

Catalog.list.forEach(function (game) {
  var parts = levels.map(function (lv) {
    var spec = Prog.levelSpec(game.id, lv);
    var fp = fingerprint(game.id, spec);
    all.push(game.id + ':c' + lv + ':' + fp);
    return 'L' + lv + ' ' + spec.size + '×' + spec.size + ' ' +
      spec.difficulty.charAt(0).toUpperCase() + ' ' + fp;
  });
  console.log('  ' + game.name.padEnd(14) + parts.join('   '));
});

var day = dateArg || Prog.todayKey();
console.log('\nGÜNLÜK GÖREV · ' + day);
Catalog.list.forEach(function (game) {
  var spec = Prog.dailySpec(game.id, day);
  var fp = fingerprint(game.id, spec);
  all.push(game.id + ':d' + day + ':' + fp);
  console.log('  ' + game.name.padEnd(14) +
    spec.size + '×' + spec.size + ' ' + Prog.DIFF_LABEL[spec.difficulty].padEnd(5) + ' ' + fp);
});

console.log('\nTOPLAM ÖZET: ' + digest(all.join(';')));
console.log('(Bu satır iki bilgisayarda aynıysa içerik birebir aynıdır.)');
