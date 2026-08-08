/* Pazuru — oyun kataloğu ve üst geçiş barı.
 *
 * Yeni bir oyun eklerken: aşağıdaki listeye kaydını gir (ready: true yap),
 * sayfaya <nav class="gamebar" data-root="../../" data-active="<id>"></nav> koy
 * ve bu dosyayı base.css'ten sonra yükle. Bar her sayfada kendiliğinden çizilir.
 */
(function (global) {
  'use strict';

  var GAMES = [
    { id: 'futoshiki',     name: 'Futoshiki',     short: 'Futoshiki', glyph: '3 < 4',   ready: true, sizes: [4, 5, 6, 7],
      desc: 'Satır ve sütunlarda 1–N; aradaki < ve > işaretlerine uy.' },
    { id: 'kakuro',        name: 'Kakuro',        short: 'Kakuro',    glyph: '16 ↘',    ready: true, sizes: [8, 10, 12],
      desc: 'Sayısal çengel bulmaca: her blok verilen toplamı tutturmalı, rakamlar tekrarsız.' },
    { id: 'kenken',        name: 'KenKen',        short: 'KenKen',    glyph: '6×',      ready: true, sizes: [4, 5, 6, 7],
      desc: 'Kafeslerdeki aritmetik hedefleri tutturarak ızgarayı doldur.' },
    { id: 'slitherlink',   name: 'Slitherlink',   short: 'Slither',   glyph: '┐└',      ready: true, sizes: [5, 7, 10],
      desc: 'Sayıların çevresindeki çizgi sayısına uyan tek kapalı döngüyü çiz.' },
    { id: 'nurikabe',      name: 'Nurikabe',      short: 'Nurikabe',  glyph: '▨',       ready: true, sizes: [5, 7, 9],
      desc: 'Adaları ayıran tek parça denizi boya.' },
    { id: 'hashiwokakero', name: 'Hashiwokakero', short: 'Köprüler',  glyph: '╪',       ready: true, sizes: [7, 9, 11],
      desc: 'Adaları köprülerle, sayılarına uygun ve tek parça olacak şekilde bağla.' }
  ];

  function pathTo(game, root, params) {
    var url = root + 'games/' + game.id + '/index.html';
    if (params) {
      var q = Object.keys(params).map(function (k) {
        return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]);
      });
      if (q.length) url += '?' + q.join('&');
    }
    return url;
  }

  function byId(id) {
    for (var i = 0; i < GAMES.length; i++) if (GAMES[i].id === id) return GAMES[i];
    return null;
  }

  function indexOf(id) {
    for (var i = 0; i < GAMES.length; i++) if (GAMES[i].id === id) return i;
    return -1;
  }

  /**
   * Üst bar yalnızca iki modu taşır: oyunlara doğrudan giriş yok, oyuncu
   * bulmacalara ya kampanyadan ya günlük görevden ulaşır.
   */
  function renderBar() {
    var bars = document.querySelectorAll('.gamebar');
    Array.prototype.forEach.call(bars, function (bar) {
      var root = bar.dataset.root || '';
      var mode = bar.dataset.mode || '';
      bar.innerHTML =
        '<a class="gb-item gb-mode' + (mode === 'campaign' ? ' active' : '') +
        '" href="' + root + 'campaign.html">🗺️ Kampanya</a>' +
        '<a class="gb-item gb-mode' + (mode === 'daily' ? ' active' : '') +
        '" href="' + root + 'daily.html">📅 Günlük Görev</a>';
    });
  }

  global.PazuruGames = { list: GAMES, pathTo: pathTo, byId: byId, indexOf: indexOf, renderBar: renderBar };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderBar);
  } else {
    renderBar();
  }
})(window);
