/* Pazuru — oyun kataloğu ve üst geçiş barı.
 *
 * Yeni bir oyun eklerken: aşağıdaki listeye kaydını gir (ready: true yap),
 * sayfaya <nav class="gamebar" data-root="../../" data-active="<id>"></nav> koy
 * ve bu dosyayı base.css'ten sonra yükle. Bar her sayfada kendiliğinden çizilir.
 */
(function (global) {
  'use strict';

  var GAMES = [
    { id: 'futoshiki',     name: 'Futoshiki',     short: 'Futoshiki', glyph: '3 < 4',   ready: true,
      desc: 'Satır ve sütunlarda 1–N; aradaki < ve > işaretlerine uy.' },
    { id: 'kakuro',        name: 'Kakuro',        short: 'Kakuro',    glyph: '16 ↘',    ready: true,
      desc: 'Sayısal çengel bulmaca: her blok verilen toplamı tutturmalı, rakamlar tekrarsız.' },
    { id: 'kenken',        name: 'KenKen',        short: 'KenKen',    glyph: '6×',      ready: true,
      desc: 'Kafeslerdeki aritmetik hedefleri tutturarak ızgarayı doldur.' },
    { id: 'slitherlink',   name: 'Slitherlink',   short: 'Slither',   glyph: '┐└',      ready: true,
      desc: 'Sayıların çevresindeki çizgi sayısına uyan tek kapalı döngüyü çiz.' },
    { id: 'nurikabe',      name: 'Nurikabe',      short: 'Nurikabe',  glyph: '▨',       ready: true,
      desc: 'Adaları ayıran tek parça denizi boya.' },
    { id: 'hashiwokakero', name: 'Hashiwokakero', short: 'Köprüler',  glyph: '╪',       ready: true,
      desc: 'Adaları köprülerle, sayılarına uygun ve tek parça olacak şekilde bağla.' }
  ];

  function pathTo(game, root) {
    return root + 'games/' + game.id + '/index.html';
  }

  function renderBar() {
    var bars = document.querySelectorAll('.gamebar');
    Array.prototype.forEach.call(bars, function (bar) {
      var root = bar.dataset.root || '';
      var active = bar.dataset.active || '';
      var html = '<a class="gb-item gb-home' + (active === '' ? ' active' : '') +
                 '" href="' + root + 'index.html">◧ Tümü</a>';

      GAMES.forEach(function (g, i) {
        var cls = 'gb-item' + (g.id === active ? ' active' : '') + (g.ready ? '' : ' soon');
        var label = '<span class="gb-no">' + (i + 1) + '</span>' + g.short;
        if (g.ready) {
          html += '<a class="' + cls + '" href="' + pathTo(g, root) + '">' + label + '</a>';
        } else {
          html += '<span class="' + cls + '" title="Yakında">' + label + '</span>';
        }
      });

      bar.innerHTML = html;
    });
  }

  global.PazuruGames = { list: GAMES, pathTo: pathTo, renderBar: renderBar };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderBar);
  } else {
    renderBar();
  }
})(window);
